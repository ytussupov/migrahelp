create table public.ai_monthly_usage (
  owner_id uuid not null references auth.users(id) on delete cascade,
  month_start date not null,
  requests_used integer not null default 0 check (requests_used >= 0),
  primary key (owner_id, month_start)
);
alter table public.ai_monthly_usage enable row level security;
create policy "owner reads own monthly AI usage" on public.ai_monthly_usage
  for select to authenticated using (owner_id = (select auth.uid()));
revoke insert, update, delete on public.ai_monthly_usage from anon, authenticated;

create or replace function public.search_places_nearby(
  p_latitude double precision,
  p_longitude double precision,
  p_radius_meters integer default 10000,
  p_category public.place_category default null,
  p_limit integer default 100
)
returns setof public.places
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select p.* from public.places p
  where p.is_active
    and p_latitude between -90 and 90
    and p_longitude between -180 and 180
    and (p_category is null or p.category = p_category)
    and extensions.st_dwithin(
      p.location,
      extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography,
      least(greatest(p_radius_meters, 250), 50000)
    )
  order by p.location <-> extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
  limit least(greatest(p_limit, 1), 200);
$$;
revoke all on function public.search_places_nearby(double precision, double precision, integer, public.place_category, integer) from public;
grant execute on function public.search_places_nearby(double precision, double precision, integer, public.place_category, integer) to anon, authenticated;

-- Called only from a trusted Edge Function after it verifies the caller's JWT.
-- Atomic upsert prevents concurrent requests from exceeding a user's plan limit.
create or replace function public.reserve_ai_request(p_owner_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_limit integer;
  v_month date := date_trunc('month', now())::date;
  v_count integer;
begin
  select p.monthly_request_limit into v_limit
  from public.subscriptions s
  join public.plans p on p.id = s.plan_id
  where s.owner_id = p_owner_id
    and s.status in ('active', 'trialing')
    and (s.current_period_end is null or s.current_period_end > now())
  order by s.current_period_end desc nulls last
  limit 1;

  if v_limit is null then
    select monthly_request_limit into v_limit from public.plans where id = 'free';
  end if;
  v_limit := coalesce(v_limit, 20);

  insert into public.ai_monthly_usage (owner_id, month_start, requests_used)
  values (p_owner_id, v_month, 1)
  on conflict (owner_id, month_start) do update
    set requests_used = public.ai_monthly_usage.requests_used + 1
    where public.ai_monthly_usage.requests_used < v_limit
  returning requests_used into v_count;

  return v_count is not null;
end;
$$;
revoke all on function public.reserve_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.reserve_ai_request(uuid) to service_role;

create or replace function public.release_ai_request(p_owner_id uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update public.ai_monthly_usage
  set requests_used = greatest(requests_used - 1, 0)
  where owner_id = p_owner_id and month_start = date_trunc('month', now())::date;
$$;
revoke all on function public.release_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.release_ai_request(uuid) to service_role;

create or replace function public.match_knowledge_chunks(
  query_embedding extensions.vector(1536),
  requested_jurisdiction char(2),
  match_count integer default 6
)
returns table (
  id uuid,
  source_title text,
  source_url text,
  content text,
  effective_from date,
  effective_to date,
  similarity real
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select k.id, k.source_title, k.source_url, k.content, k.effective_from, k.effective_to,
    (1 - (k.embedding <=> query_embedding))::real as similarity
  from public.knowledge_chunks k
  where k.jurisdiction = requested_jurisdiction
    and k.embedding is not null
    and k.reviewed_at is not null
    and (k.effective_from is null or k.effective_from <= current_date)
    and (k.effective_to is null or k.effective_to >= current_date)
  order by k.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 10);
$$;
revoke all on function public.match_knowledge_chunks(extensions.vector, char, integer) from public, anon, authenticated;
grant execute on function public.match_knowledge_chunks(extensions.vector, char, integer) to service_role;

create or replace function public.start_user_procedure(p_template_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_instance_id uuid;
  v_title text;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select title into v_title from public.procedure_templates where id = p_template_id and is_published;
  if v_title is null then raise exception 'Procedure template not found' using errcode = 'P0002'; end if;
  insert into public.user_procedures (owner_id, template_id, title)
  values (v_user_id, p_template_id, v_title) returning id into v_instance_id;
  insert into public.user_procedure_steps (user_procedure_id, template_step_id)
  select v_instance_id, s.id from public.procedure_template_steps s where s.template_id = p_template_id;
  return v_instance_id;
end;
$$;
grant execute on function public.start_user_procedure(uuid) to authenticated;
revoke execute on function public.start_user_procedure(uuid) from anon;

create table public.document_notification_jobs (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null check (notification_type in ('expires_30d', 'expires_7d', 'expired')),
  scheduled_for date not null,
  delivered_at timestamptz,
  unique (document_id, notification_type)
);
alter table public.document_notification_jobs enable row level security;
create policy "owner reads own document reminders" on public.document_notification_jobs
  for select to authenticated using (owner_id = (select auth.uid()));
revoke insert, update, delete on public.document_notification_jobs from anon, authenticated;

create or replace function public.sync_document_reminders()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.document_notification_jobs where document_id = new.id;
  if new.expires_at is not null then
    insert into public.document_notification_jobs (document_id, owner_id, notification_type, scheduled_for)
    values
      (new.id, new.owner_id, 'expires_30d', new.expires_at - 30),
      (new.id, new.owner_id, 'expires_7d', new.expires_at - 7),
      (new.id, new.owner_id, 'expired', new.expires_at)
    on conflict (document_id, notification_type) do update set scheduled_for = excluded.scheduled_for, delivered_at = null;
  end if;
  return new;
end;
$$;
create trigger documents_sync_reminders
  after insert or update of expires_at on public.documents
  for each row execute function public.sync_document_reminders();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger documents_set_updated_at before update on public.documents for each row execute function public.set_updated_at();
create trigger conversations_set_updated_at before update on public.conversations for each row execute function public.set_updated_at();
create trigger user_procedure_steps_set_updated_at before update on public.user_procedure_steps for each row execute function public.set_updated_at();
create trigger subscriptions_set_updated_at before update on public.subscriptions for each row execute function public.set_updated_at();

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.profiles (id, display_name, preferred_language)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 'ru')
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();

-- Private map used only by the Telegram login Edge Function. It is not exposed through PostgREST.
create table public.telegram_identities (
  telegram_user_id text primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.telegram_identities enable row level security;
revoke all on public.telegram_identities from anon, authenticated;

create or replace function public.find_telegram_auth_user(p_telegram_id text)
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select id from auth.users where raw_user_meta_data ->> 'telegram_id' = p_telegram_id limit 1;
$$;
revoke all on function public.find_telegram_auth_user(text) from public, anon, authenticated;
grant execute on function public.find_telegram_auth_user(text) to service_role;
