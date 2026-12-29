-- Single paid plan for the iOS app: Premium (App Store product com.migrahelp.ios.premium.monthly).
insert into public.plans (id, name, monthly_request_limit, features, is_active)
values ('premium', 'Premium', 500, '{"map":true,"procedure_tracker":true,"document_vault":true,"ai_model":"advanced","priority_support":true}'::jsonb, true)
on conflict (id) do update set name = excluded.name, monthly_request_limit = excluded.monthly_request_limit, is_active = true;

-- Pro and VIP are no longer sold; rows stay so any existing subscription history remains valid.
update public.plans set is_active = false where id in ('pro', 'vip');
