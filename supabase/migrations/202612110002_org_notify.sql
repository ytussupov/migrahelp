-- MigraHelp for business: HR email notifications about expiring employee documents.
-- The Edge Function `org-reminders` runs daily (pg_cron + pg_net, 03:15 UTC = 08:15 Asia/Almaty) and sends one grouped
-- email per organization per day (threshold alerts + the weekly digest on the chosen weekday).
-- Recipients: owners and admins by default, any member can opt in/out for themselves, admins add up to 5 extra emails.

-- ---------------------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------------------

create or replace function public.org_valid_emails(p_emails text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(p_emails), 0) <= 5
     and coalesce(bool_and(
           char_length(e) between 3 and 254
           and e ~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$'
         ), true)
  from unnest(coalesce(p_emails, '{}'::text[])) as e;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------

create table if not exists public.org_notify_settings (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  enabled boolean not null default true,
  thresholds int[] not null default '{60,30,14,7,1}',
  weekly_digest boolean not null default true,
  digest_weekday int not null default 1 check (digest_weekday between 1 and 7), -- ISO: 1 = Monday … 7 = Sunday
  extra_emails text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint org_notify_settings_thresholds check (
    cardinality(thresholds) between 1 and 8 and 1 <= all(thresholds) and 365 >= all(thresholds)
  ),
  constraint org_notify_settings_emails check (public.org_valid_emails(extra_emails))
);

-- Explicit per-member choice; no row = default (owner/admin: on, viewer: off).
create table if not exists public.org_notify_recipients (
  org_id uuid not null,
  user_id uuid not null,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (org_id, user_id),
  foreign key (org_id, user_id) references public.organization_members(org_id, user_id) on delete cascade
);

-- Idempotency: one alert per document per stage (stage 0 = expired). Cleared when expires_at changes.
create table if not exists public.org_notify_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.org_documents(id) on delete cascade,
  stage int not null check (stage between 0 and 365),
  sent_at timestamptz not null default now(),
  unique (org_id, document_id, stage)
);

create index if not exists org_notify_log_document_idx on public.org_notify_log (document_id);

-- Weekly digests and test emails (idempotency of the digest, rate limit of tests).
create table if not exists public.org_notify_sends (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('digest', 'test')),
  sent_on date not null,
  user_id uuid references auth.users(id) on delete set null,
  sent_at timestamptz not null default now()
);

create unique index if not exists org_notify_sends_digest_uniq on public.org_notify_sends (org_id, sent_on) where kind = 'digest';
create index if not exists org_notify_sends_org_idx on public.org_notify_sends (org_id, kind, sent_at);

-- ---------------------------------------------------------------------------------------------------------
-- RLS: settings/recipients are read by members; all writes go through the RPCs below. Logs are service-only.
-- ---------------------------------------------------------------------------------------------------------

alter table public.org_notify_settings enable row level security;
alter table public.org_notify_recipients enable row level security;
alter table public.org_notify_log enable row level security;
alter table public.org_notify_sends enable row level security;

drop policy if exists "org notify settings select" on public.org_notify_settings;
create policy "org notify settings select" on public.org_notify_settings
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));

drop policy if exists "org notify recipients select" on public.org_notify_recipients;
create policy "org notify recipients select" on public.org_notify_recipients
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));

revoke all on public.org_notify_settings, public.org_notify_recipients, public.org_notify_log, public.org_notify_sends from anon, authenticated;
grant select on public.org_notify_settings, public.org_notify_recipients to authenticated;
grant all on public.org_notify_settings, public.org_notify_recipients, public.org_notify_log, public.org_notify_sends to service_role;

-- A renewed document (new expiry date) starts its reminder stages again.
create or replace function public.org_notify_reset_on_expiry_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.expires_at is distinct from old.expires_at then
    delete from public.org_notify_log l where l.document_id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function public.org_notify_reset_on_expiry_change() from public, anon, authenticated;

drop trigger if exists org_documents_notify_reset on public.org_documents;
create trigger org_documents_notify_reset after update of expires_at on public.org_documents
  for each row execute function public.org_notify_reset_on_expiry_change();

-- ---------------------------------------------------------------------------------------------------------
-- RPCs for the dashboard
-- ---------------------------------------------------------------------------------------------------------

-- Settings (defaults when never saved) + members with their effective subscription. Any member may read.
create or replace function public.get_org_notify_settings(p_org_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings jsonb;
  v_members jsonb;
begin
  if not public.is_org_member(p_org_id, 'viewer') then
    raise exception 'not a member' using errcode = '42501';
  end if;
  select jsonb_build_object(
           'enabled', s.enabled, 'thresholds', to_jsonb(s.thresholds), 'weekly_digest', s.weekly_digest,
           'digest_weekday', s.digest_weekday, 'extra_emails', to_jsonb(s.extra_emails), 'updated_at', s.updated_at)
    into v_settings
  from public.org_notify_settings s where s.org_id = p_org_id;
  v_settings := coalesce(v_settings, jsonb_build_object(
    'enabled', true, 'thresholds', to_jsonb('{60,30,14,7,1}'::int[]), 'weekly_digest', true,
    'digest_weekday', 1, 'extra_emails', '[]'::jsonb, 'updated_at', null));

  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', m.user_id, 'email', m.email, 'role', m.role,
           'subscribed', coalesce(r.enabled, m.role in ('owner', 'admin')),
           'is_me', m.user_id = (select auth.uid()))
           order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end, m.created_at), '[]'::jsonb)
    into v_members
  from public.organization_members m
  left join public.org_notify_recipients r on r.org_id = m.org_id and r.user_id = m.user_id
  where m.org_id = p_org_id;

  return v_settings || jsonb_build_object('members', v_members);
end;
$$;

revoke execute on function public.get_org_notify_settings(uuid) from public, anon;
grant execute on function public.get_org_notify_settings(uuid) to authenticated;

-- Admin+: update organization-wide settings.
create or replace function public.update_org_notify_settings(
  p_org_id uuid,
  p_enabled boolean,
  p_thresholds int[],
  p_weekly_digest boolean,
  p_digest_weekday int,
  p_extra_emails text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_thresholds int[];
  v_emails text[];
begin
  if not public.is_org_member(p_org_id, 'admin') then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct t order by t desc), '{}') into v_thresholds
  from unnest(coalesce(p_thresholds, '{}'::int[])) t where t is not null;
  if cardinality(v_thresholds) = 0 then
    v_thresholds := '{60,30,14,7,1}';
  end if;
  select coalesce(array_agg(distinct lower(btrim(e))), '{}') into v_emails
  from unnest(coalesce(p_extra_emails, '{}'::text[])) e where btrim(coalesce(e, '')) <> '';
  if not public.org_valid_emails(v_emails) then
    raise exception 'invalid extra emails' using errcode = 'check_violation', hint = 'notify_emails';
  end if;

  insert into public.org_notify_settings as s (org_id, enabled, thresholds, weekly_digest, digest_weekday, extra_emails, updated_at)
  values (p_org_id, coalesce(p_enabled, true), v_thresholds, coalesce(p_weekly_digest, true), coalesce(p_digest_weekday, 1), v_emails, now())
  on conflict (org_id) do update set
    enabled = excluded.enabled, thresholds = excluded.thresholds, weekly_digest = excluded.weekly_digest,
    digest_weekday = excluded.digest_weekday, extra_emails = excluded.extra_emails, updated_at = now();
end;
$$;

revoke execute on function public.update_org_notify_settings(uuid, boolean, int[], boolean, int, text[]) from public, anon;
grant execute on function public.update_org_notify_settings(uuid, boolean, int[], boolean, int, text[]) to authenticated;

-- Any member: turn their own emails on or off.
create or replace function public.set_org_notify_subscription(p_org_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_org_member(p_org_id, 'viewer') then
    raise exception 'not a member' using errcode = '42501';
  end if;
  insert into public.org_notify_recipients (org_id, user_id, enabled, updated_at)
  values (p_org_id, v_user, coalesce(p_enabled, false), now())
  on conflict (org_id, user_id) do update set enabled = excluded.enabled, updated_at = now();
end;
$$;

revoke execute on function public.set_org_notify_subscription(uuid, boolean) from public, anon;
grant execute on function public.set_org_notify_subscription(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- For the Edge Function (service role only): organizations with notifications on and their recipient emails.
-- Member emails come from auth.users (current, confirmed), falling back to the copy in organization_members.
-- ---------------------------------------------------------------------------------------------------------

create or replace function public.org_notify_targets()
returns table (
  org_id uuid,
  org_name text,
  thresholds int[],
  weekly_digest boolean,
  digest_weekday int,
  emails text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.name,
         coalesce(s.thresholds, '{60,30,14,7,1}'::int[]),
         coalesce(s.weekly_digest, true),
         coalesce(s.digest_weekday, 1),
         array(
           select distinct lower(x.email) from (
             select coalesce(case when u.email_confirmed_at is not null then u.email end, m.email) as email
             from public.organization_members m
             left join auth.users u on u.id = m.user_id
             left join public.org_notify_recipients r on r.org_id = m.org_id and r.user_id = m.user_id
             where m.org_id = o.id and coalesce(r.enabled, m.role in ('owner', 'admin'))
             union all
             select e from unnest(coalesce(s.extra_emails, '{}'::text[])) e
           ) x
           where x.email is not null and x.email like '%_@_%' and x.email not like '%.invalid'
         )
  from public.organizations o
  left join public.org_notify_settings s on s.org_id = o.id
  where coalesce(s.enabled, true)
    and exists (select 1 from public.org_documents d where d.org_id = o.id and d.expires_at is not null)
  order by o.id;
$$;

revoke execute on function public.org_notify_targets() from public, anon, authenticated;
grant execute on function public.org_notify_targets() to service_role;

-- ---------------------------------------------------------------------------------------------------------
-- Daily schedule: 03:15 UTC = 08:15 Asia/Almaty. Same pattern as send-reminders: the shared secret lives in
-- Supabase Vault ('reminders_cron_secret', 'project_url') and is read at run time; without it the job does nothing.
-- ---------------------------------------------------------------------------------------------------------

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create or replace function public.invoke_org_reminders()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
  base_url text;
  request_id bigint;
begin
  begin
    select decrypted_secret into secret from vault.decrypted_secrets where name = 'reminders_cron_secret' limit 1;
    select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url' limit 1;
  exception when others then
    secret := null;
  end;
  if secret is null or secret = '' then
    raise notice 'org-reminders skipped: vault secret reminders_cron_secret is missing';
    return null;
  end if;
  select net.http_post(
    url := coalesce(nullif(base_url, ''), 'https://bkuoztsipjzicrwqszbl.supabase.co') || '/functions/v1/org-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-reminders-secret', secret),
    body := jsonb_build_object('source', 'pg_cron', 'at', now()),
    timeout_milliseconds := 120000
  ) into request_id;
  return request_id;
end;
$$;

revoke execute on function public.invoke_org_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'org-reminders-daily';
    perform cron.schedule('org-reminders-daily', '15 3 * * *', 'select public.invoke_org_reminders();');
  end if;
end;
$$;
