-- Apple auto-renewable subscriptions use the same entitlement table as Stripe.
-- The original transaction ID is stored as apple:<id> for idempotent upserts.
create index if not exists subscriptions_provider_owner_idx
  on public.subscriptions (provider, owner_id, status, current_period_end desc);

comment on column public.subscriptions.provider_subscription_id is
  'Provider subscription ID; App Store original transaction IDs use the apple: prefix.';

create or replace function public.upsert_apple_subscription(
  p_owner_id uuid,
  p_plan_id text,
  p_subscription_id text,
  p_status text,
  p_period_end timestamptz
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.subscriptions as current_subscription (owner_id, plan_id, provider, provider_subscription_id, status, current_period_end)
  values (p_owner_id, p_plan_id, 'apple', p_subscription_id, p_status, p_period_end)
  on conflict (provider_subscription_id) do update set
    owner_id = excluded.owner_id,
    plan_id = excluded.plan_id,
    provider = excluded.provider,
    status = excluded.status,
    current_period_end = excluded.current_period_end,
    updated_at = now()
  where current_subscription.current_period_end is null
     or excluded.current_period_end is null
     or excluded.current_period_end >= current_subscription.current_period_end;
$$;

revoke all on function public.upsert_apple_subscription(uuid, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.upsert_apple_subscription(uuid, text, text, text, timestamptz) to service_role;
