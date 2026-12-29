-- Owner alerts: when a payer taps "I paid" for a manual Kaspi transfer (claim_manual_payment sets
-- manual_payments.paid_claimed_at) or a business lead is stored (submit_business_lead), the Edge Function
-- `admin-alerts` pushes a notification to every app admin (public.app_admins) and emails them when Resend is set up.
--
-- The call is asynchronous (pg_net queues the HTTP request and sends it after commit), so the user's RPC never
-- waits for it and never fails because of it: every error inside the trigger is caught and only logged.
-- Same secrets as the reminder crons: Supabase Vault 'reminders_cron_secret' and 'project_url'. Without the secret
-- the triggers do nothing.

create extension if not exists pg_net with schema extensions;

-- Idempotency: one alert per (kind, row). Written only by the Edge Function (service role).
create table if not exists public.admin_alert_log (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('payment_claimed', 'business_lead')),
  ref_id uuid not null,
  sent_at timestamptz not null default now(),
  unique (kind, ref_id)
);
alter table public.admin_alert_log enable row level security;
revoke all on public.admin_alert_log from public, anon, authenticated;
grant all on public.admin_alert_log to service_role;

-- Queues the Edge Function call. Only the row id is sent; the function re-reads the row with the service role.
create or replace function public.invoke_admin_alert(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
  base_url text;
begin
  begin
    select decrypted_secret into secret from vault.decrypted_secrets where name = 'reminders_cron_secret' limit 1;
    select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url' limit 1;
    if secret is null or secret = '' then
      raise notice 'admin-alerts skipped: vault secret reminders_cron_secret is missing';
      return;
    end if;
    perform net.http_post(
      url := coalesce(nullif(base_url, ''), 'https://bkuoztsipjzicrwqszbl.supabase.co') || '/functions/v1/admin-alerts',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-reminders-secret', secret),
      body := jsonb_build_object('kind', p_kind, 'id', p_id),
      timeout_milliseconds := 30000
    );
  exception when others then
    raise warning 'admin-alerts not queued (%): %', p_kind, sqlerrm;
  end;
end;
$$;

revoke execute on function public.invoke_admin_alert(text, uuid) from public, anon, authenticated;

-- 1. Kaspi payment claimed ("I paid"): paid_claimed_at goes from null to a timestamp (once per payment).
create or replace function public.manual_payments_admin_alert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.paid_claimed_at is null and new.paid_claimed_at is not null then
    perform public.invoke_admin_alert('payment_claimed', new.id);
  end if;
  return null;
end;
$$;

revoke execute on function public.manual_payments_admin_alert() from public, anon, authenticated;

drop trigger if exists manual_payments_admin_alert on public.manual_payments;
create trigger manual_payments_admin_alert
  after update of paid_claimed_at on public.manual_payments
  for each row
  when (old.paid_claimed_at is null and new.paid_claimed_at is not null)
  execute function public.manual_payments_admin_alert();

-- 2. New business lead (honeypot submissions are never inserted, so they never alert).
create or replace function public.business_leads_admin_alert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.invoke_admin_alert('business_lead', new.id);
  return null;
end;
$$;

revoke execute on function public.business_leads_admin_alert() from public, anon, authenticated;

drop trigger if exists business_leads_admin_alert on public.business_leads;
create trigger business_leads_admin_alert
  after insert on public.business_leads
  for each row
  execute function public.business_leads_admin_alert();
