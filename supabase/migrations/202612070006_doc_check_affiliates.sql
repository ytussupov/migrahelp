-- AI document check quota (check-document Edge Function) and anonymous affiliate click counters (/api/go).

-- ---------------------------------------------------------------------------------------------------------------
-- 1. doc_check_usage: one row per AI document check. No document content, file names or numbers are stored.
--    Free accounts: 1 check per account lifetime. Premium (active/trialing, period not ended): 30 per rolling 24 h.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.doc_check_usage (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  used_at timestamptz not null default now(),
  premium boolean not null default false
);
create index if not exists doc_check_usage_owner_time_idx on public.doc_check_usage (owner_id, used_at desc);

alter table public.doc_check_usage enable row level security;
drop policy if exists "doc_check_usage_owner_read" on public.doc_check_usage;
create policy "doc_check_usage_owner_read" on public.doc_check_usage for select to authenticated
  using (owner_id = (select auth.uid()));
revoke all on public.doc_check_usage from anon;
revoke insert, update, delete on public.doc_check_usage from authenticated;
grant select on public.doc_check_usage to authenticated;

-- Same premium rule as reserve_ai_request / generate-letter / the website.
create or replace function public.doc_check_is_premium(p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.owner_id = p_owner_id
      and s.plan_id = 'premium'
      and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;
revoke all on function public.doc_check_is_premium(uuid) from public, anon, authenticated;
grant execute on function public.doc_check_is_premium(uuid) to service_role;

-- Atomic reservation, called only by the check-document Edge Function (service role) after it verified the JWT.
-- Returns {allowed, usage_id, premium, reason} where reason is 'free_used' | 'daily_limit' when not allowed.
create or replace function public.reserve_doc_check(p_owner_id uuid, p_daily_limit integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_premium boolean;
  v_count integer;
  v_id bigint;
  v_limit integer := least(greatest(coalesce(p_daily_limit, 30), 1), 200);
begin
  if p_owner_id is null then
    return jsonb_build_object('allowed', false, 'reason', 'auth');
  end if;
  -- Serializes concurrent requests of one account so two parallel calls cannot both use the free check.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('doc_check:' || p_owner_id::text, 0));
  v_premium := public.doc_check_is_premium(p_owner_id);

  if v_premium then
    select count(*) into v_count from public.doc_check_usage
      where owner_id = p_owner_id and used_at > now() - interval '24 hours';
    if v_count >= v_limit then
      return jsonb_build_object('allowed', false, 'premium', true, 'reason', 'daily_limit');
    end if;
  else
    select count(*) into v_count from public.doc_check_usage where owner_id = p_owner_id;
    if v_count >= 1 then
      return jsonb_build_object('allowed', false, 'premium', false, 'reason', 'free_used');
    end if;
  end if;

  insert into public.doc_check_usage (owner_id, premium) values (p_owner_id, v_premium) returning id into v_id;
  return jsonb_build_object('allowed', true, 'premium', v_premium, 'usage_id', v_id);
end;
$$;
revoke all on function public.reserve_doc_check(uuid, integer) from public, anon, authenticated;
grant execute on function public.reserve_doc_check(uuid, integer) to service_role;

-- Gives the check back when the provider failed or the document could not be read.
create or replace function public.release_doc_check(p_owner_id uuid, p_usage_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.doc_check_usage where id = p_usage_id and owner_id = p_owner_id;
$$;
revoke all on function public.release_doc_check(uuid, bigint) from public, anon, authenticated;
grant execute on function public.release_doc_check(uuid, bigint) to service_role;

-- Quota state for the signed-in user (website paywall). Informational only: the Edge Function enforces the limit.
create or replace function public.doc_check_status(p_daily_limit integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_premium boolean;
  v_total integer;
  v_day integer;
begin
  if v_uid is null then
    return jsonb_build_object('signed_in', false);
  end if;
  v_premium := public.doc_check_is_premium(v_uid);
  select count(*) into v_total from public.doc_check_usage where owner_id = v_uid;
  select count(*) into v_day from public.doc_check_usage where owner_id = v_uid and used_at > now() - interval '24 hours';
  return jsonb_build_object(
    'signed_in', true,
    'premium', v_premium,
    'free_used', v_total >= 1,
    'used_today', v_day,
    'daily_limit', least(greatest(coalesce(p_daily_limit, 30), 1), 200),
    'can_check', case when v_premium then v_day < least(greatest(coalesce(p_daily_limit, 30), 1), 200) else v_total < 1 end
  );
end;
$$;
revoke all on function public.doc_check_status(integer) from public, anon;
grant execute on function public.doc_check_status(integer) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. affiliate_clicks: anonymous daily click counters for outbound partner links (web /api/go route).
--    No user id, IP, user agent or referrer is stored. One row per (affiliate id, day), so a flood of requests can
--    only increase a counter, never grow the table. anon may only call record_affiliate_click (no direct DML/select).
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.affiliate_clicks (
  affiliate_id text not null check (affiliate_id ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  click_day date not null default (now() at time zone 'utc')::date,
  clicks bigint not null default 0 check (clicks >= 0),
  primary key (affiliate_id, click_day)
);
alter table public.affiliate_clicks enable row level security;
-- No policies: anon/authenticated cannot read or write the table directly.
revoke all on public.affiliate_clicks from anon, authenticated;

create or replace function public.record_affiliate_click(p_affiliate_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_affiliate_id is null or p_affiliate_id !~ '^[a-z0-9][a-z0-9._-]{0,63}$' then
    return;
  end if;
  -- Bounded cardinality: at most 500 distinct ids per day (the website whitelist is far smaller).
  if not exists (select 1 from public.affiliate_clicks where affiliate_id = p_affiliate_id and click_day = (now() at time zone 'utc')::date)
     and (select count(*) from public.affiliate_clicks where click_day = (now() at time zone 'utc')::date) >= 500 then
    return;
  end if;
  insert into public.affiliate_clicks (affiliate_id, click_day, clicks)
  values (p_affiliate_id, (now() at time zone 'utc')::date, 1)
  on conflict (affiliate_id, click_day) do update set clicks = public.affiliate_clicks.clicks + 1;
end;
$$;
revoke all on function public.record_affiliate_click(text) from public;
grant execute on function public.record_affiliate_click(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
