-- Security hardening before the App Store release.
-- Safe to re-run: every policy is dropped before it is recreated and grants/revokes are idempotent.
--
-- Background: Supabase grants ALL privileges on new public tables to anon and authenticated, so RLS
-- policies are the only guard. This migration adds defence in depth (explicit revokes, column-level
-- grants on profiles), closes client write paths that should be server-only, and adds a per-minute
-- AI burst limit on top of the monthly plan quota.

-- 1. Every public table must have RLS enabled (covers tables created by hand in older projects).
do $$
declare
  t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
  loop
    execute format('alter table public.%I enable row level security', t.relname);
    raise notice 'RLS enabled on public.%', t.relname;
  end loop;
end;
$$;

-- TRUNCATE, REFERENCES and TRIGGER bypass or sidestep RLS and are never needed by app clients.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- 2. Reference / catalog data is read-only for clients; writes happen through migrations or the service role.
do $$
declare
  t text;
begin
  foreach t in array array[
    'places', 'procedure_templates', 'procedure_template_steps', 'plans',
    'medicines', 'phrasebook_phrases', 'education_institutions', 'partner_offers',
    'roadmaps', 'roadmap_steps', 'kandas_regions'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke insert, update, delete on public.%I from anon, authenticated', t);
      execute format('grant select on public.%I to anon, authenticated', t);
    end if;
  end loop;
end;
$$;

-- Server-only tables: no client access at all.
revoke all on public.knowledge_chunks, public.document_extractions, public.payment_events,
  public.telegram_identities, public.apple_auth_tokens from anon, authenticated;

-- Entitlement, quota and usage tables: owners may read their own rows, only the service role writes.
revoke insert, update, delete on public.subscriptions, public.ai_usage, public.ai_monthly_usage,
  public.document_notification_jobs, public.generated_documents from anon, authenticated;
revoke insert, update on public.document_shares, public.contract_analyses from anon, authenticated;
revoke all on public.subscriptions, public.ai_usage, public.ai_monthly_usage, public.document_notification_jobs,
  public.generated_documents, public.document_shares, public.contract_analyses from anon;

-- 3. Profiles: owners may edit only descriptive fields. Column-level grants stop a client from writing
-- any plan / premium / role / quota column that exists (or is added later) on this table.
revoke insert, update on public.profiles from anon, authenticated;
revoke all on public.profiles from anon;
grant select, delete on public.profiles to authenticated;
grant insert (id, display_name, origin_country, destination_country, city, migration_status, preferred_language)
  on public.profiles to authenticated;
-- PostgREST upserts (on_conflict=id, merge-duplicates) also SET the id column, so it is granted for update;
-- the RLS with check still pins it to auth.uid().
grant update (id, display_name, origin_country, destination_country, city, migration_status, preferred_language)
  on public.profiles to authenticated;

drop policy if exists "profile owner reads and edits own row" on public.profiles;
create policy "profile owner reads and edits own row" on public.profiles
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_text_lengths' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles add constraint profiles_text_lengths check (
      coalesce(char_length(display_name), 0) <= 120
      and coalesce(char_length(city), 0) <= 120
      and coalesce(char_length(migration_status), 0) <= 80
      and char_length(preferred_language) <= 16
    ) not valid;
  end if;
end;
$$;

-- 4. Chat history is written only by the migra-ai Edge Function. A client insert path let users plant
-- arbitrarily long messages in the history that is replayed to the model.
drop policy if exists "conversation owner submits user messages" on public.chat_messages;
revoke insert, update, delete on public.chat_messages from anon, authenticated;
revoke all on public.chat_messages from anon;

-- 5. Moderation state of user reports can only be set by the team (service role).
drop policy if exists "ai_feedback_insert_own" on public.ai_feedback;
create policy "ai_feedback_insert_own" on public.ai_feedback
  for insert to authenticated with check (owner_id = (select auth.uid()) and status = 'open');
drop policy if exists "ai_feedback_select_own" on public.ai_feedback;
create policy "ai_feedback_select_own" on public.ai_feedback
  for select to authenticated using (owner_id = (select auth.uid()));
revoke update, delete on public.ai_feedback from anon, authenticated;
revoke all on public.ai_feedback from anon;
grant select, insert on public.ai_feedback to authenticated;

revoke select, update, delete on public.fraud_reports from anon, authenticated;
revoke update on public.place_reviews from anon, authenticated;
revoke select, update, delete on public.review_reports from anon, authenticated;
revoke select, update, delete on public.partner_offer_clicks from anon, authenticated;

-- 6. Private document bucket: keep it private and owner-scoped (objects live under <auth.uid()>/...).
update storage.buckets set public = false where id = 'migration-documents' and public;

drop policy if exists "owner reads own document objects" on storage.objects;
create policy "owner reads own document objects" on storage.objects
  for select to authenticated using (
    bucket_id = 'migration-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "owner uploads own document objects" on storage.objects;
create policy "owner uploads own document objects" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'migration-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "owner deletes own document objects" on storage.objects;
create policy "owner deletes own document objects" on storage.objects
  for delete to authenticated using (
    bucket_id = 'migration-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- A manually created "documents" bucket (older projects) gets the same owner-only rules.
update storage.buckets set public = false where id = 'documents' and public;
drop policy if exists "owner reads own documents bucket objects" on storage.objects;
create policy "owner reads own documents bucket objects" on storage.objects
  for select to authenticated using (
    bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "owner uploads own documents bucket objects" on storage.objects;
create policy "owner uploads own documents bucket objects" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "owner deletes own documents bucket objects" on storage.objects;
create policy "owner deletes own documents bucket objects" on storage.objects
  for delete to authenticated using (
    bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 7. Functions. SECURITY DEFINER helpers are service-role only; trigger functions are never callable over RPC.
revoke all on function public.reserve_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.reserve_ai_request(uuid) to service_role;
revoke all on function public.release_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.release_ai_request(uuid) to service_role;
revoke all on function public.match_knowledge_chunks(extensions.vector, char, integer) from public, anon, authenticated;
grant execute on function public.match_knowledge_chunks(extensions.vector, char, integer) to service_role;
revoke all on function public.search_knowledge_chunks(text, char, integer) from public, anon, authenticated;
grant execute on function public.search_knowledge_chunks(text, char, integer) to service_role;
revoke all on function public.upsert_apple_subscription(uuid, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.upsert_apple_subscription(uuid, text, text, text, timestamptz) to service_role;
revoke all on function public.sync_document_reminders() from public, anon, authenticated;
revoke all on function public.create_profile_for_auth_user() from public, anon, authenticated;
revoke all on function public.validate_family_owner() from public, anon, authenticated;
revoke all on function public.seed_family_procedures() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.set_family_procedure_updated_at() from public, anon, authenticated;
-- start_user_procedure needs a signed-in user; the earlier revoke from anon left the PUBLIC grant in place.
revoke all on function public.start_user_procedure(uuid) from public, anon;
grant execute on function public.start_user_procedure(uuid) to authenticated;

-- Telegram accounts are resolved by server-set app_metadata only. raw_user_meta_data is writable by the
-- user (sign-up "data" / PUT /auth/v1/user), so matching on it let anyone claim a Telegram id.
create or replace function public.find_telegram_auth_user(p_telegram_id text)
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select id from auth.users
  where p_telegram_id ~ '^[0-9]{1,20}$'
    and raw_app_meta_data ->> 'telegram_id' = p_telegram_id
  limit 1;
$$;
revoke all on function public.find_telegram_auth_user(text) from public, anon, authenticated;
grant execute on function public.find_telegram_auth_user(text) to service_role;

-- Carry the trusted mapping into app_metadata for existing Telegram accounts.
do $$
begin
  update auth.users u
  set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('telegram_id', t.telegram_user_id)
  from public.telegram_identities t
  where t.user_id = u.id and (u.raw_app_meta_data ->> 'telegram_id') is distinct from t.telegram_user_id;
exception when others then
  raise notice 'Telegram app_metadata backfill skipped: %', sqlerrm;
end;
$$;

-- 8. Short-window AI burst limit (in addition to the monthly plan quota), enforced atomically server-side.
create table if not exists public.ai_request_bursts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  requests integer not null default 0 check (requests >= 0),
  primary key (owner_id, window_start)
);
alter table public.ai_request_bursts enable row level security;
revoke all on public.ai_request_bursts from anon, authenticated;

create or replace function public.reserve_ai_burst(p_owner_id uuid, p_limit integer default 6)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_window timestamptz := date_trunc('minute', now());
  v_count integer;
begin
  if p_owner_id is null then return false; end if;
  insert into public.ai_request_bursts (owner_id, window_start, requests)
  values (p_owner_id, v_window, 1)
  on conflict (owner_id, window_start) do update
    set requests = public.ai_request_bursts.requests + 1
    where public.ai_request_bursts.requests < least(greatest(p_limit, 1), 60)
  returning requests into v_count;
  delete from public.ai_request_bursts where owner_id = p_owner_id and window_start < v_window - interval '1 hour';
  return v_count is not null;
end;
$$;
revoke all on function public.reserve_ai_burst(uuid, integer) from public, anon, authenticated;
grant execute on function public.reserve_ai_burst(uuid, integer) to service_role;

notify pgrst, 'reload schema';
