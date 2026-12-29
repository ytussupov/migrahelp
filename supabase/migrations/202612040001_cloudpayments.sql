-- CloudPayments (Kazakhstan) web subscriptions use the same entitlement table as Stripe and Apple.
-- provider = 'cloudpayments', provider_subscription_id = CloudPayments subscription Id (sc_...).
--
-- A cancelled subscription keeps access until the paid period ends. Every premium check (reserve_ai_request,
-- migra-ai, generate-letter, iOS fetchActivePlan, the website) reads status in ('active','trialing') plus
-- current_period_end > now(), so a cancelled row stays status 'active' with cancel_at_period_end = true and
-- simply expires at current_period_end. Rows whose period already ended get status 'canceled'.

alter table public.subscriptions add column if not exists cancel_at_period_end boolean not null default false;
alter table public.subscriptions add column if not exists canceled_at timestamptz;

comment on column public.subscriptions.cancel_at_period_end is
  'Renewal was cancelled; access continues until current_period_end (CloudPayments web subscriptions).';

-- One CloudPayments row per account: the first Pay notification may arrive before the subscription Id is known,
-- and a later re-subscription reuses the same row.
create unique index if not exists subscriptions_cloudpayments_owner_uidx
  on public.subscriptions (owner_id) where provider = 'cloudpayments';

-- Atomic upsert for the cloudpayments-webhook / cloudpayments-cancel Edge Functions (service role only).
-- NULL arguments keep the stored value; the period end never moves backwards.
create or replace function public.upsert_cloudpayments_subscription(
  p_owner_id uuid,
  p_subscription_id text,
  p_customer_id text,
  p_status text,
  p_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_canceled_at timestamptz
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.subscriptions as current_subscription
    (owner_id, plan_id, provider, provider_customer_id, provider_subscription_id, status, current_period_end,
     cancel_at_period_end, canceled_at)
  values (p_owner_id, 'premium', 'cloudpayments', p_customer_id, p_subscription_id, coalesce(p_status, 'active'),
     p_period_end, coalesce(p_cancel_at_period_end, false), p_canceled_at)
  on conflict (owner_id) where provider = 'cloudpayments' do update set
    plan_id = 'premium',
    provider_customer_id = coalesce(excluded.provider_customer_id, current_subscription.provider_customer_id),
    provider_subscription_id = coalesce(p_subscription_id, current_subscription.provider_subscription_id),
    status = coalesce(p_status, current_subscription.status),
    current_period_end = case
      when p_period_end is null then current_subscription.current_period_end
      when current_subscription.current_period_end is null then p_period_end
      else greatest(current_subscription.current_period_end, p_period_end)
    end,
    cancel_at_period_end = coalesce(p_cancel_at_period_end, current_subscription.cancel_at_period_end),
    canceled_at = case when p_cancel_at_period_end = false then null
                       else coalesce(p_canceled_at, current_subscription.canceled_at) end,
    updated_at = now();
$$;

revoke all on function public.upsert_cloudpayments_subscription(uuid, text, text, text, timestamptz, boolean, timestamptz)
  from public, anon, authenticated;
grant execute on function public.upsert_cloudpayments_subscription(uuid, text, text, text, timestamptz, boolean, timestamptz)
  to service_role;

-- Clients keep read-only access to their own rows (policy "subscription owner reads own plan"); re-assert that
-- no client role can write entitlements or payment events, including the new columns.
revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke all on public.payment_events from anon, authenticated;
