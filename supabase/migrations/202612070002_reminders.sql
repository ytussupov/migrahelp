-- Server-side deadline reminders (email + Web Push) for dates the user already keeps in `user_sync`
-- (legal calendar `migrahelp.legalization.deadlines.v1`, document expiries `migrahelp.document.reminders`).
-- The Edge Function `send-reminders` runs daily via pg_cron + pg_net and logs every send in `reminder_log`.

-- 1. Preferences ---------------------------------------------------------------------------------

create table if not exists public.notification_prefs (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled boolean not null default false,
  lead_days int[] not null default '{7,3,1}',
  locale text check (locale is null or locale in ('ru', 'en', 'kk', 'tr', 'zh', 'hi')),
  timezone text check (timezone is null or (char_length(timezone) between 1 and 64 and timezone ~ '^[A-Za-z0-9_+\-/]+$')),
  updated_at timestamptz not null default now(),
  constraint notification_prefs_lead_days check (
    cardinality(lead_days) between 1 and 8
    and 0 <= all(lead_days) and 90 >= all(lead_days)
  )
);

alter table public.notification_prefs enable row level security;

drop policy if exists "notification_prefs owner select" on public.notification_prefs;
create policy "notification_prefs owner select" on public.notification_prefs
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "notification_prefs owner insert" on public.notification_prefs;
create policy "notification_prefs owner insert" on public.notification_prefs
  for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "notification_prefs owner update" on public.notification_prefs;
create policy "notification_prefs owner update" on public.notification_prefs
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "notification_prefs owner delete" on public.notification_prefs;
create policy "notification_prefs owner delete" on public.notification_prefs
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.notification_prefs from anon;
grant select, insert, update, delete on public.notification_prefs to authenticated;

-- 2. Web Push subscriptions ------------------------------------------------------------------------

create table if not exists public.push_subscriptions (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint ~ '^https://'),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_owner_idx on public.push_subscriptions (owner_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions owner select" on public.push_subscriptions;
create policy "push_subscriptions owner select" on public.push_subscriptions
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "push_subscriptions owner insert" on public.push_subscriptions;
create policy "push_subscriptions owner insert" on public.push_subscriptions
  for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "push_subscriptions owner update" on public.push_subscriptions;
create policy "push_subscriptions owner update" on public.push_subscriptions
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "push_subscriptions owner delete" on public.push_subscriptions;
create policy "push_subscriptions owner delete" on public.push_subscriptions
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- A browser has one endpoint; when another account signs in on the same browser the endpoint moves to it
-- (a plain upsert would hit the previous owner's row through RLS). Keys are refreshed on every call.
create or replace function public.register_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if (select count(*) from public.push_subscriptions where owner_id = uid and endpoint <> p_endpoint) >= 10 then
    -- keep the newest devices: drop the oldest subscription of this account
    delete from public.push_subscriptions
    where id = (select id from public.push_subscriptions where owner_id = uid order by created_at limit 1);
  end if;
  insert into public.push_subscriptions (owner_id, endpoint, p256dh, auth, user_agent)
  values (uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set owner_id = excluded.owner_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end;
$$;

revoke execute on function public.register_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;

-- 3. Send log (deduplication) ----------------------------------------------------------------------

create table if not exists public.reminder_log (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null check (char_length(item_key) <= 200),
  due_date date not null,
  lead_days int not null,
  channel text not null check (channel in ('email', 'push')),
  sent_at timestamptz not null default now(),
  constraint reminder_log_once unique (owner_id, item_key, due_date, lead_days, channel)
);

create index if not exists reminder_log_owner_sent_idx on public.reminder_log (owner_id, sent_at desc);

alter table public.reminder_log enable row level security;

drop policy if exists "reminder_log owner select" on public.reminder_log;
create policy "reminder_log owner select" on public.reminder_log
  for select to authenticated using (owner_id = (select auth.uid()));

revoke all on public.reminder_log from anon, authenticated;
grant select on public.reminder_log to authenticated;

-- 4. Recipients for the daily run (service role only): users with synced deadlines + their email.

create or replace function public.reminder_recipients()
returns table (
  owner_id uuid,
  email text,
  email_enabled boolean,
  push_enabled boolean,
  lead_days int[],
  locale text,
  timezone text,
  preferred_language text,
  deadlines_kind text,
  deadlines_value text,
  documents_kind text,
  documents_value text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    u.id,
    case when u.email_confirmed_at is not null and u.email not like '%.invalid' then u.email::text end,
    coalesce(p.email_enabled, true),
    coalesce(p.push_enabled, false) and exists (select 1 from public.push_subscriptions s where s.owner_id = u.id),
    coalesce(p.lead_days, '{7,3,1}'::int[]),
    p.locale,
    p.timezone,
    pr.preferred_language,
    d.kind, d.value,
    r.kind, r.value
  from auth.users u
  left join public.notification_prefs p on p.owner_id = u.id
  left join public.profiles pr on pr.id = u.id
  left join public.user_sync d on d.owner_id = u.id and d.key = 'migrahelp.legalization.deadlines.v1'
  left join public.user_sync r on r.owner_id = u.id and r.key = 'migrahelp.document.reminders'
  where (d.owner_id is not null or r.owner_id is not null)
    and u.deleted_at is null
  order by u.id
$$;

revoke execute on function public.reminder_recipients() from public, anon, authenticated;
grant execute on function public.reminder_recipients() to service_role;

-- 5. Daily schedule: 03:00 UTC = 08:00 Asia/Almaty ---------------------------------------------------
-- The shared secret lives in Supabase Vault (name 'reminders_cron_secret'), read at run time,
-- so nothing secret is stored in this migration. Without the secret the job does nothing.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create or replace function public.invoke_send_reminders()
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
    raise notice 'send-reminders skipped: vault secret reminders_cron_secret is missing';
    return null;
  end if;
  select net.http_post(
    url := coalesce(nullif(base_url, ''), 'https://bkuoztsipjzicrwqszbl.supabase.co') || '/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-reminders-secret', secret),
    body := jsonb_build_object('source', 'pg_cron', 'at', now()),
    timeout_milliseconds := 120000
  ) into request_id;
  return request_id;
end;
$$;

revoke execute on function public.invoke_send_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'send-reminders-daily';
    perform cron.schedule('send-reminders-daily', '0 3 * * *', 'select public.invoke_send_reminders();');
  end if;
end;
$$;
