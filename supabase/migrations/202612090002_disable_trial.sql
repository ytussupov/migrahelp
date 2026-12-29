-- The free 7-day trial is switched off: nobody is eligible and starting one is refused.
-- Existing trial rows (if any) simply run out; referral weeks are unaffected.

create or replace function public.premium_trial_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_end timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('eligible', false, 'used', false, 'trial_end', null, 'premium', false);
  end if;
  select s.current_period_end into v_end from public.subscriptions s
  where s.owner_id = v_uid and s.provider = 'trial' and s.status = 'trialing' and s.current_period_end > now();
  return jsonb_build_object('eligible', false, 'used', true, 'trial_end', v_end, 'premium', public.has_active_premium(v_uid));
end;
$$;
revoke all on function public.premium_trial_status() from public, anon;
grant execute on function public.premium_trial_status() to authenticated;

create or replace function public.start_premium_trial()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return jsonb_build_object('ok', false, 'reason', 'disabled');
end;
$$;
revoke all on function public.start_premium_trial() from public, anon;
grant execute on function public.start_premium_trial() to authenticated;
