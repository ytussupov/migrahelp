-- Website Premium WITHOUT a payment processor: the visitor transfers the price to the owner's Kaspi with a
-- short code in the transfer comment, taps "I paid", and the owner confirms the transfer on /admin/payments.
--
-- Entitlement reuses public.subscriptions (like 'trial' / 'referral' in 202612070001_trial_referrals.sql):
-- one row per account with provider = 'manual', plan_id 'premium', status 'active', cancel_at_period_end true
-- (no auto-renew; every confirmed transfer adds months * 30 days). Every existing premium check
-- (reserve_ai_request, migra-ai, generate-letter, iOS fetchActivePlan, web fetchHasPremium) already counts it,
-- because none of them filters by provider. subscriptions has no check constraint on provider (verified on the
-- linked database), so only a partial unique index is needed. App Store purchases are not affected.
--
-- All writes go through the security definer RPCs below; clients can only read their own rows.
--
-- Making the owner an admin (run once in the SQL editor; app_admins is seeded EMPTY on purpose):
--   insert into public.app_admins (user_id)
--   select id from auth.users where lower(email) = lower('owner@example.com')
--   on conflict do nothing;
-- The price lives in public.app_settings ('premium_price_kzt'); keep it equal to the PREMIUM_PRICE_KZT secret:
--   update public.app_settings set value = '3990', updated_at = now() where key = 'premium_price_kzt';

-- 1. One manual Premium row per account.
create unique index if not exists subscriptions_manual_owner_uidx
  on public.subscriptions (owner_id) where provider = 'manual';

-- 2. Server-side settings readable only by security definer functions (SQL cannot read Edge secrets).
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;
insert into public.app_settings (key, value) values ('premium_price_kzt', '3990') on conflict (key) do nothing;

-- 3. Admins (the owner is added by SQL, see the header). Clients may only see whether they are listed.
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
drop policy if exists "app_admins_select_own" on public.app_admins;
create policy "app_admins_select_own" on public.app_admins for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.app_admins from public, anon;
revoke insert, update, delete, truncate on public.app_admins from authenticated;

-- 4. Manual (bank transfer) payments.
-- status: pending (waiting for the transfer / for the owner; paid_claimed_at is set once the payer taps
-- "I paid"), confirmed, rejected, expired (never claimed within 24 h of creation — the owner can still confirm).
create table if not exists public.manual_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  amount_kzt integer not null check (amount_kzt > 0),
  months integer not null default 1 check (months between 1 and 12),
  code text not null unique check (code ~ '^MH-[A-Z0-9]{4,8}$'),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'expired')),
  payer_name text check (payer_name is null or char_length(payer_name) <= 80),
  created_at timestamptz not null default now(),
  paid_claimed_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null
);
create index if not exists manual_payments_owner_idx on public.manual_payments (owner_id, created_at desc);
create index if not exists manual_payments_status_idx on public.manual_payments (status, created_at desc);

alter table public.manual_payments enable row level security;
drop policy if exists "manual_payments_select_own" on public.manual_payments;
create policy "manual_payments_select_own" on public.manual_payments for select to authenticated
  using (owner_id = (select auth.uid()));
revoke all on public.manual_payments from public, anon;
revoke insert, update, delete, truncate on public.manual_payments from authenticated;

-- 5. Helpers.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (select 1 from public.app_admins a where a.user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Unclaimed pending payments older than 24 h become 'expired' (lazy; called from the RPCs below).
create or replace function public.expire_manual_payments(p_owner_id uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.manual_payments m set status = 'expired'
  where m.status = 'pending' and m.paid_claimed_at is null and m.created_at < now() - interval '24 hours'
    and (p_owner_id is null or m.owner_id = p_owner_id);
$$;
revoke all on function public.expire_manual_payments(uuid) from public, anon, authenticated;

create or replace function public.manual_payment_json(p public.manual_payments)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'code', p.code, 'amount_kzt', p.amount_kzt, 'months', p.months, 'status', p.status,
    'payer_name', p.payer_name, 'created_at', p.created_at, 'paid_claimed_at', p.paid_claimed_at,
    'decided_at', p.decided_at
  );
$$;
revoke all on function public.manual_payment_json(public.manual_payments) from public, anon, authenticated;

-- 6. Payer RPCs.

-- Returns the caller's open payment (pending, unclaimed, younger than 24 h) or creates a new one.
-- {"ok": true, "payment": {...}} or {"ok": false, "reason": "not_signed_in"|"not_configured"|"too_many_pending"|"daily_limit"}
create or replace function public.create_manual_payment()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_price integer;
  v_row public.manual_payments;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_attempt integer := 0;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;

  -- Serialize one account's calls so double taps reuse the same payment.
  perform pg_advisory_xact_lock(hashtextextended('manual_payment:' || v_uid::text, 0));
  perform public.expire_manual_payments(v_uid);

  select * into v_row from public.manual_payments m
  where m.owner_id = v_uid and m.status = 'pending' and m.paid_claimed_at is null
    and m.created_at > now() - interval '24 hours'
  order by m.created_at desc limit 1;
  if found then return jsonb_build_object('ok', true, 'payment', public.manual_payment_json(v_row)); end if;

  select case when s.value ~ '^[0-9]{1,7}$' then s.value::integer end into v_price
  from public.app_settings s where s.key = 'premium_price_kzt';
  if v_price is null or v_price <= 0 then return jsonb_build_object('ok', false, 'reason', 'not_configured'); end if;

  if (select count(*) from public.manual_payments m where m.owner_id = v_uid and m.status = 'pending') >= 3 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_pending');
  end if;
  if (select count(*) from public.manual_payments m where m.owner_id = v_uid and m.created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'daily_limit');
  end if;

  loop
    v_attempt := v_attempt + 1;
    select 'MH-' || string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1), '')
      into v_code from generate_series(1, case when v_attempt > 6 then 6 when v_attempt > 3 then 5 else 4 end);
    begin
      insert into public.manual_payments (owner_id, amount_kzt, months, code)
      values (v_uid, v_price, 1, v_code)
      returning * into v_row;
      return jsonb_build_object('ok', true, 'payment', public.manual_payment_json(v_row));
    exception when unique_violation then
      if v_attempt >= 12 then raise; end if;
    end;
  end loop;
end;
$$;
revoke all on function public.create_manual_payment() from public, anon;
grant execute on function public.create_manual_payment() to authenticated;

-- The payer says "I paid" (optionally with the sender name shown in Kaspi). Allowed for the caller's own
-- pending/expired payment created within the last 14 days.
-- {"ok": true, "payment": {...}} or {"ok": false, "reason": "not_signed_in"|"not_found"|"already_decided"|"too_old"}
create or replace function public.claim_manual_payment(p_id uuid, p_payer_name text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := nullif(left(btrim(regexp_replace(coalesce(p_payer_name, ''), '\s+', ' ', 'g')), 80), '');
  v_row public.manual_payments;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;
  select * into v_row from public.manual_payments m where m.id = p_id and m.owner_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_row.status in ('confirmed', 'rejected') then return jsonb_build_object('ok', false, 'reason', 'already_decided'); end if;
  if v_row.created_at < now() - interval '14 days' then return jsonb_build_object('ok', false, 'reason', 'too_old'); end if;

  update public.manual_payments m set
    status = 'pending',
    paid_claimed_at = coalesce(m.paid_claimed_at, now()),
    payer_name = coalesce(v_name, m.payer_name)
  where m.id = p_id
  returning * into v_row;
  return jsonb_build_object('ok', true, 'payment', public.manual_payment_json(v_row));
end;
$$;
revoke all on function public.claim_manual_payment(uuid, text) from public, anon;
grant execute on function public.claim_manual_payment(uuid, text) to authenticated;

-- 7. Admin RPCs.

-- p_status: 'pending' (claimed first, newest claim first), 'confirmed', 'rejected', 'expired'. Max 200 rows.
create or replace function public.admin_list_manual_payments(p_status text default 'pending')
returns table (
  id uuid, code text, owner_id uuid, email text, phone text, payer_name text, amount_kzt integer, months integer,
  status text, created_at timestamptz, paid_claimed_at timestamptz, decided_at timestamptz, premium_until timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('pending', 'confirmed', 'rejected', 'expired') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  perform public.expire_manual_payments(null);

  return query
  select m.id, m.code, m.owner_id, u.email::text, u.phone::text, m.payer_name, m.amount_kzt, m.months,
         m.status, m.created_at, m.paid_claimed_at, m.decided_at,
         (select s.current_period_end from public.subscriptions s
          where s.owner_id = m.owner_id and s.provider = 'manual' and s.status = 'active')
  from public.manual_payments m
  left join auth.users u on u.id = m.owner_id
  where m.status = p_status
  order by
    case when p_status = 'pending' then (m.paid_claimed_at is null)::integer else 0 end,
    case when p_status = 'pending' then coalesce(m.paid_claimed_at, m.created_at) else coalesce(m.decided_at, m.created_at) end desc
  limit 200;
end;
$$;
revoke all on function public.admin_list_manual_payments(text) from public, anon;
grant execute on function public.admin_list_manual_payments(text) to authenticated;

-- Approve: extends the account's 'manual' Premium row by months * 30 days from max(now, current end).
-- Reject: only pending/expired payments. {"ok": true, "status": ..., "premium_until": ...} or {"ok": false, "reason": ...}
create or replace function public.admin_decide_manual_payment(p_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.manual_payments;
  v_base timestamptz;
  v_end timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v_row from public.manual_payments m where m.id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_row.status = 'confirmed' then return jsonb_build_object('ok', false, 'reason', 'already_confirmed'); end if;

  if not coalesce(p_approve, false) then
    if v_row.status = 'rejected' then return jsonb_build_object('ok', false, 'reason', 'already_rejected'); end if;
    update public.manual_payments m set status = 'rejected', decided_at = now(), decided_by = v_uid where m.id = p_id;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  -- An admin may also confirm an expired or previously rejected payment once the transfer is found.
  select greatest(now(), coalesce(s.current_period_end, now())) into v_base
  from public.subscriptions s
  where s.owner_id = v_row.owner_id and s.provider = 'manual' and s.status = 'active';
  v_end := coalesce(v_base, now()) + make_interval(days => 30 * v_row.months);

  insert into public.subscriptions as cur (owner_id, plan_id, provider, status, current_period_end, cancel_at_period_end)
  values (v_row.owner_id, 'premium', 'manual', 'active', v_end, true)
  on conflict (owner_id) where provider = 'manual' do update set
    plan_id = 'premium', status = 'active', current_period_end = v_end, cancel_at_period_end = true,
    canceled_at = null, updated_at = now();

  update public.manual_payments m set status = 'confirmed', decided_at = now(), decided_by = v_uid where m.id = p_id;
  return jsonb_build_object('ok', true, 'status', 'confirmed', 'premium_until', v_end);
end;
$$;
revoke all on function public.admin_decide_manual_payment(uuid, boolean) from public, anon;
grant execute on function public.admin_decide_manual_payment(uuid, boolean) to authenticated;
