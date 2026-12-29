-- Growth: a free 7-day Premium trial without a card (once per account, ever) and the referral program
-- "Invite a friend — a week of Premium" (both the invitee and the referrer get +7 days).
--
-- Entitlements reuse public.subscriptions, so every existing premium check counts them without changes:
-- reserve_ai_request / migra-ai / generate-letter / iOS fetchActivePlan / web fetchHasPremium all read
-- plan_id = 'premium', status in ('active','trialing') and current_period_end null or in the future, with no
-- provider filter. provider = 'trial' (status 'trialing') and provider = 'referral' (status 'active'), one row
-- of each per account; neither has a provider_subscription_id.
--
-- Writes happen only through the security definer RPCs below (subscriptions are read-only for clients).

-- 1. One trial row and one referral row per account.
create unique index if not exists subscriptions_trial_owner_uidx
  on public.subscriptions (owner_id) where provider = 'trial';
create unique index if not exists subscriptions_referral_owner_uidx
  on public.subscriptions (owner_id) where provider = 'referral';

-- 2. Ledger of free Premium given out (kept even if the subscription row changes; makes the trial one-time).
create table if not exists public.premium_grants (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('trial', 'referral_invitee', 'referral_referrer')),
  days integer not null check (days > 0),
  redemption_id bigint,
  created_at timestamptz not null default now()
);
create unique index if not exists premium_grants_trial_owner_uidx on public.premium_grants (owner_id) where kind = 'trial';
create index if not exists premium_grants_owner_idx on public.premium_grants (owner_id, kind);

alter table public.premium_grants enable row level security;
drop policy if exists "premium_grants_select_own" on public.premium_grants;
create policy "premium_grants_select_own" on public.premium_grants for select to authenticated
  using (owner_id = (select auth.uid()));
revoke all on public.premium_grants from anon;
revoke insert, update, delete on public.premium_grants from authenticated;

-- 3. Referral codes (created lazily by my_referral_code()).
create table if not exists public.referral_codes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{4,16}$'),
  created_at timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
drop policy if exists "referral_codes_select_own" on public.referral_codes;
create policy "referral_codes_select_own" on public.referral_codes for select to authenticated
  using (owner_id = (select auth.uid()));
revoke all on public.referral_codes from anon;
revoke insert, update, delete on public.referral_codes from authenticated;

-- 4. Redemptions: one per invitee, ever.
create table if not exists public.referral_redemptions (
  id bigint generated always as identity primary key,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  invitee_id uuid not null unique references auth.users(id) on delete cascade,
  code text not null,
  referrer_rewarded boolean not null default false,
  created_at timestamptz not null default now(),
  check (referrer_id <> invitee_id)
);
create index if not exists referral_redemptions_referrer_idx on public.referral_redemptions (referrer_id);
alter table public.referral_redemptions enable row level security;
drop policy if exists "referral_redemptions_select_own" on public.referral_redemptions;
create policy "referral_redemptions_select_own" on public.referral_redemptions for select to authenticated
  using (referrer_id = (select auth.uid()) or invitee_id = (select auth.uid()));
revoke all on public.referral_redemptions from anon;
revoke insert, update, delete on public.referral_redemptions from authenticated;

-- 5. Helpers (internal).

-- Extends the account's 'referral' Premium row by p_days, starting after any free (trial/referral) time it
-- already has, so stacked rewards are never lost.
create or replace function public.grant_referral_premium_days(p_owner_id uuid, p_days integer)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base timestamptz;
  v_end timestamptz;
begin
  select greatest(now(), coalesce(max(s.current_period_end), now())) into v_base
  from public.subscriptions s
  where s.owner_id = p_owner_id and s.provider in ('trial', 'referral')
    and s.status in ('active', 'trialing') and s.current_period_end is not null;
  v_end := v_base + make_interval(days => p_days);

  insert into public.subscriptions as cur (owner_id, plan_id, provider, status, current_period_end)
  values (p_owner_id, 'premium', 'referral', 'active', v_end)
  on conflict (owner_id) where provider = 'referral' do update set
    plan_id = 'premium',
    status = 'active',
    current_period_end = greatest(v_end, coalesce(cur.current_period_end, v_end)),
    cancel_at_period_end = false,
    updated_at = now();
  return v_end;
end;
$$;
revoke all on function public.grant_referral_premium_days(uuid, integer) from public, anon, authenticated;

create or replace function public.has_active_premium(p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.owner_id = p_owner_id and s.plan_id = 'premium' and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;
revoke all on function public.has_active_premium(uuid) from public, anon, authenticated;

-- 6. Trial.

-- {"eligible": bool, "used": bool, "trial_end": timestamptz|null, "premium": bool}
create or replace function public.premium_trial_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_used boolean;
  v_premium boolean;
  v_end timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('eligible', false, 'used', false, 'trial_end', null, 'premium', false);
  end if;
  select exists (select 1 from public.premium_grants g where g.owner_id = v_uid and g.kind = 'trial') into v_used;
  v_premium := public.has_active_premium(v_uid);
  select s.current_period_end into v_end from public.subscriptions s
  where s.owner_id = v_uid and s.provider = 'trial' and s.status = 'trialing' and s.current_period_end > now();
  return jsonb_build_object('eligible', not v_used and not v_premium, 'used', v_used, 'trial_end', v_end, 'premium', v_premium);
end;
$$;
revoke all on function public.premium_trial_status() from public, anon;
grant execute on function public.premium_trial_status() to authenticated;

-- {"ok": true, "trial_end": ...} or {"ok": false, "reason": "not_signed_in"|"already_used"|"already_premium"}
create or replace function public.start_premium_trial()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_end timestamptz := now() + interval '7 days';
  v_grant bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_signed_in');
  end if;
  if public.has_active_premium(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'already_premium');
  end if;
  -- The partial unique index makes this race-free: a second call inserts nothing.
  insert into public.premium_grants (owner_id, kind, days) values (v_uid, 'trial', 7)
  on conflict (owner_id) where kind = 'trial' do nothing
  returning id into v_grant;
  if v_grant is null then
    return jsonb_build_object('ok', false, 'reason', 'already_used');
  end if;

  insert into public.subscriptions as cur (owner_id, plan_id, provider, status, current_period_end)
  values (v_uid, 'premium', 'trial', 'trialing', v_end)
  on conflict (owner_id) where provider = 'trial' do update set
    plan_id = 'premium', status = 'trialing', current_period_end = v_end, cancel_at_period_end = false, updated_at = now();
  return jsonb_build_object('ok', true, 'trial_end', v_end);
end;
$$;
revoke all on function public.start_premium_trial() from public, anon;
grant execute on function public.start_premium_trial() to authenticated;

-- 7. Referrals.

-- The caller's referral code; created on first call (7 characters, no look-alike letters/digits).
create or replace function public.my_referral_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_attempt integer := 0;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select rc.code into v_code from public.referral_codes rc where rc.owner_id = v_uid;
  if v_code is not null then return v_code; end if;
  loop
    v_attempt := v_attempt + 1;
    select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1), '')
      into v_code from generate_series(1, case when v_attempt > 5 then 9 else 7 end);
    begin
      insert into public.referral_codes (owner_id, code) values (v_uid, v_code);
      return v_code;
    exception when unique_violation then
      -- Either the code is taken (retry) or a parallel call already created this account's code.
      select rc.code into v_code from public.referral_codes rc where rc.owner_id = v_uid;
      if v_code is not null then return v_code; end if;
      if v_attempt >= 10 then raise; end if;
    end;
  end loop;
end;
$$;
revoke all on function public.my_referral_code() from public, anon;
grant execute on function public.my_referral_code() to authenticated;

-- {"invited": n, "days_earned": n, "max_days": 364}
create or replace function public.my_referral_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'invited', (select count(*) from public.referral_redemptions r where r.referrer_id = auth.uid()),
    'days_earned', (select coalesce(sum(g.days), 0) from public.premium_grants g
                    where g.owner_id = auth.uid() and g.kind = 'referral_referrer'),
    'max_days', 364
  );
$$;
revoke all on function public.my_referral_stats() from public, anon;
grant execute on function public.my_referral_stats() to authenticated;

-- Redeems an invite code for the caller. Rules: the caller's account was created less than 3 days ago, it is
-- not the referrer's own code, the caller never redeemed a code before, and the two accounts did not invite
-- each other. Both get +7 days of Premium; the referrer's rewards are capped at 364 days (52 weeks) in total.
-- {"ok": true, "days": 7, "premium_until": ...} or {"ok": false, "reason": "..."}
create or replace function public.redeem_referral(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_referrer uuid;
  v_created timestamptz;
  v_redemption bigint;
  v_referrer_days integer;
  v_rewarded boolean := false;
  v_end timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;
  if v_code !~ '^[A-Z0-9]{4,16}$' then return jsonb_build_object('ok', false, 'reason', 'invalid_code'); end if;

  select rc.owner_id into v_referrer from public.referral_codes rc where rc.code = v_code;
  if v_referrer is null then return jsonb_build_object('ok', false, 'reason', 'invalid_code'); end if;
  if v_referrer = v_uid then return jsonb_build_object('ok', false, 'reason', 'own_code'); end if;

  select u.created_at into v_created from auth.users u where u.id = v_uid;
  if v_created is null or v_created < now() - interval '3 days' then
    return jsonb_build_object('ok', false, 'reason', 'not_new_account');
  end if;
  if exists (select 1 from public.referral_redemptions r where r.referrer_id = v_uid and r.invitee_id = v_referrer) then
    return jsonb_build_object('ok', false, 'reason', 'mutual');
  end if;

  insert into public.referral_redemptions (referrer_id, invitee_id, code) values (v_referrer, v_uid, v_code)
  on conflict (invitee_id) do nothing
  returning id into v_redemption;
  if v_redemption is null then return jsonb_build_object('ok', false, 'reason', 'already_redeemed'); end if;

  v_end := public.grant_referral_premium_days(v_uid, 7);
  insert into public.premium_grants (owner_id, kind, days, redemption_id) values (v_uid, 'referral_invitee', 7, v_redemption);

  -- Serialize rewards of one referrer so the cap holds under parallel redemptions.
  perform pg_advisory_xact_lock(hashtextextended('referral_referrer:' || v_referrer::text, 0));
  select coalesce(sum(g.days), 0) into v_referrer_days from public.premium_grants g
  where g.owner_id = v_referrer and g.kind = 'referral_referrer';
  if v_referrer_days + 7 <= 364 then
    perform public.grant_referral_premium_days(v_referrer, 7);
    insert into public.premium_grants (owner_id, kind, days, redemption_id) values (v_referrer, 'referral_referrer', 7, v_redemption);
    update public.referral_redemptions set referrer_rewarded = true where id = v_redemption;
    v_rewarded := true;
  end if;

  return jsonb_build_object('ok', true, 'days', 7, 'premium_until', v_end, 'referrer_rewarded', v_rewarded);
end;
$$;
revoke all on function public.redeem_referral(text) from public, anon;
grant execute on function public.redeem_referral(text) to authenticated;
