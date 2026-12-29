-- MigraHelp platform schema (Supabase / PostgreSQL).
-- Apply with Supabase CLI after reviewing extensions and RLS policy requirements.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists vector with schema extensions;

create type public.place_category as enum (
  'government', 'embassy', 'housing', 'hotel', 'bank', 'healthcare',
  'notary', 'school', 'connectivity', 'other'
);
create type public.procedure_status as enum ('not_started', 'in_progress', 'under_review', 'completed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  origin_country char(2),
  destination_country char(2),
  city text,
  migration_status text,
  preferred_language text not null default 'ru',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.places (
  id uuid primary key default extensions.gen_random_uuid(),
  category public.place_category not null,
  name text not null,
  description text,
  address text,
  country_code char(2) not null,
  city text not null,
  location extensions.geography(point, 4326) not null,
  latitude double precision generated always as (extensions.st_y(location::extensions.geometry)) stored,
  longitude double precision generated always as (extensions.st_x(location::extensions.geometry)) stored,
  phone text,
  website_url text,
  booking_url text,
  opening_hours jsonb not null default '{}'::jsonb,
  price_min numeric(12,2),
  price_max numeric(12,2),
  currency char(3),
  rating numeric(2,1) check (rating between 0 and 5),
  registration_available boolean,
  registration_verified_at timestamptz,
  required_documents jsonb not null default '[]'::jsonb,
  source_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index places_location_gix on public.places using gist (location);
create index places_city_category_idx on public.places (country_code, city, category) where is_active;

create table public.documents (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  document_type text not null,
  display_name text not null,
  issued_at date,
  expires_at date,
  issuing_country char(2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_owner_expiry_idx on public.documents (owner_id, expires_at);

-- OCR output is written by a trusted worker; clients never read raw extracted passport fields.
create table public.document_extractions (
  document_id uuid primary key references public.documents(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'processing', 'complete', 'failed')),
  extracted_data jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.procedure_templates (
  id uuid primary key default extensions.gen_random_uuid(),
  country_code char(2) not null,
  city text,
  title text not null,
  description text,
  eligibility jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  is_published boolean not null default false,
  reviewed_at timestamptz,
  source_urls jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (country_code, city, title, version)
);

create table public.procedure_template_steps (
  id uuid primary key default extensions.gen_random_uuid(),
  template_id uuid not null references public.procedure_templates(id) on delete cascade,
  position integer not null,
  title text not null,
  instructions text,
  required_documents jsonb not null default '[]'::jsonb,
  fee_amount numeric(12,2),
  fee_currency char(3),
  estimated_days integer,
  source_urls jsonb not null default '[]'::jsonb,
  unique (template_id, position)
);

insert into public.procedure_templates (id, country_code, city, title, description, is_published, reviewed_at, source_urls)
values ('00000000-0000-4000-8000-000000000001', 'KZ', null, 'Первые шаги после переезда',
  'Общий адаптационный чек-лист. Требования и сроки уточняйте по своему гражданству и основанию пребывания.',
  true, null, '[]'::jsonb);
insert into public.procedure_template_steps (id, template_id, position, title, instructions, required_documents, source_urls)
values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 1, 'Уточнить порядок уведомления о прибытии', 'Проверьте актуальный порядок и срок уведомления для вашего гражданства и адреса.', '["Паспорт", "Сведения о въезде", "Адрес проживания"]'::jsonb, '[]'::jsonb),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 2, 'Проверить регистрацию по адресу', 'Уточните обязанности принимающей стороны и нужные документы в официальном источнике.', '["Паспорт", "Подтверждение адреса"]'::jsonb, '[]'::jsonb),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000001', 3, 'Узнать, как получить ИИН', 'Проверьте порядок подачи документов и необходимость перевода или личного визита.', '["Паспорт", "Перевод при необходимости"]'::jsonb, '[]'::jsonb),
  ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000001', 4, 'Сравнить условия банков', 'До визита уточните в выбранном банке требования к нерезидентам.', '["Паспорт", "ИИН при необходимости", "Подтверждение статуса"]'::jsonb, '[]'::jsonb),
  ('00000000-0000-4000-8000-000000000015', '00000000-0000-4000-8000-000000000001', 5, 'Проверить медицинское страхование', 'Уточните обязательность, сроки и покрытие для вашего основания пребывания.', '["Паспорт", "Сведения о статусе"]'::jsonb, '[]'::jsonb);

create table public.user_procedures (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null references public.procedure_templates(id),
  title text not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create table public.user_procedure_steps (
  id uuid primary key default extensions.gen_random_uuid(),
  user_procedure_id uuid not null references public.user_procedures(id) on delete cascade,
  template_step_id uuid not null references public.procedure_template_steps(id),
  status public.procedure_status not null default 'not_started',
  notes text,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_procedure_id, template_step_id)
);

create table public.conversations (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Новая консультация',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.chat_messages (
  id uuid primary key default extensions.gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  citation_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index chat_messages_conversation_time_idx on public.chat_messages (conversation_id, created_at);

-- Server-only corpus. Keep this table unavailable to anon/authenticated roles;
-- retrieve relevant chunks through a server function that applies country and date filters.
create table public.knowledge_chunks (
  id uuid primary key default extensions.gen_random_uuid(),
  source_key text not null unique,
  chunk_index integer not null default 0,
  jurisdiction char(2) not null,
  topic text not null,
  source_title text not null,
  source_url text not null,
  effective_from date,
  effective_to date,
  content text not null,
  embedding extensions.vector(1536),
  reviewed_at timestamptz,
  content_hash text not null,
  created_at timestamptz not null default now()
);
create index knowledge_chunks_embedding_idx on public.knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index knowledge_chunks_jurisdiction_topic_idx on public.knowledge_chunks (jurisdiction, topic);

create table public.plans (
  id text primary key,
  name text not null,
  monthly_request_limit integer,
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true
);
create table public.subscriptions (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  provider text not null,
  provider_customer_id text,
  provider_subscription_id text unique,
  status text not null,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_owner_status_idx on public.subscriptions (owner_id, status);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  request_kind text not null default 'chat',
  created_at timestamptz not null default now()
);
create index ai_usage_owner_month_idx on public.ai_usage (owner_id, created_at);

create table public.saved_places (
  owner_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, place_id)
);

-- Store only a hash of a share token. A server endpoint must validate expiry,
-- revocation and scope before issuing a short-lived signed Storage URL.
create table public.document_shares (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  token_hash text not null unique,
  recipient_label text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.payment_events (
  provider_event_id text primary key,
  provider text not null,
  event_type text not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.documents enable row level security;
alter table public.document_extractions enable row level security;
alter table public.procedure_templates enable row level security;
alter table public.procedure_template_steps enable row level security;
alter table public.user_procedures enable row level security;
alter table public.user_procedure_steps enable row level security;
alter table public.conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ai_usage enable row level security;
alter table public.saved_places enable row level security;
alter table public.document_shares enable row level security;
alter table public.payment_events enable row level security;

create policy "profile owner reads and edits own row" on public.profiles
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "active places are readable" on public.places
  for select to anon, authenticated using (is_active);
create policy "published procedures are readable" on public.procedure_templates
  for select to anon, authenticated using (is_published);
create policy "published procedure steps are readable" on public.procedure_template_steps
  for select to anon, authenticated using (
    exists (select 1 from public.procedure_templates t where t.id = template_id and t.is_published)
  );
create policy "plans are readable" on public.plans
  for select to anon, authenticated using (is_active);

create policy "document owner manages metadata" on public.documents
  for all to authenticated using (owner_id = (select auth.uid())) with check (
    owner_id = (select auth.uid()) and split_part(storage_path, '/', 1) = (select auth.uid())::text
  );
create policy "procedure owner manages instance" on public.user_procedures
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "procedure owner manages steps" on public.user_procedure_steps
  for all to authenticated using (
    exists (select 1 from public.user_procedures p where p.id = user_procedure_id and p.owner_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.user_procedures p where p.id = user_procedure_id and p.owner_id = (select auth.uid()))
  );
create policy "conversation owner manages conversation" on public.conversations
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "conversation owner reads messages" on public.chat_messages
  for select to authenticated using (
    exists (select 1 from public.conversations c where c.id = conversation_id and c.owner_id = (select auth.uid()))
  );
create policy "conversation owner submits user messages" on public.chat_messages
  for insert to authenticated with check (
    role = 'user' and
    exists (select 1 from public.conversations c where c.id = conversation_id and c.owner_id = (select auth.uid()))
  );
create policy "subscription owner reads own plan" on public.subscriptions
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "usage owner reads own usage" on public.ai_usage
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner manages saved places" on public.saved_places
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner reads document shares" on public.document_shares
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner revokes document shares" on public.document_shares
  for delete to authenticated using (owner_id = (select auth.uid()));

-- knowledge_chunks, payment_events and ai_usage writes are server-only.
revoke all on public.knowledge_chunks from anon, authenticated;
revoke all on public.document_extractions from anon, authenticated;
revoke all on public.payment_events from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke insert, update, delete on public.ai_usage from anon, authenticated;
revoke insert, update on public.document_shares from anon, authenticated;

insert into public.plans (id, name, monthly_request_limit, features) values
  ('free', 'Free', 20, '{"map":true,"procedure_tracker":true,"document_vault":true,"ai_model":"basic"}'::jsonb),
  ('pro', 'Pro', 500, '{"map":true,"procedure_tracker":true,"document_vault":true,"ai_model":"advanced","priority_support":true}'::jsonb),
  ('vip', 'VIP', 2000, '{"map":true,"procedure_tracker":true,"document_vault":true,"ai_model":"advanced","human_consultation":true}'::jsonb)
on conflict (id) do nothing;

-- Private document bucket. Object paths must start with the authenticated user UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('migration-documents', 'migration-documents', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png', 'image/heic'])
on conflict (id) do nothing;

create policy "owner reads own document objects" on storage.objects
  for select to authenticated using (
    bucket_id = 'migration-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "owner uploads own document objects" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'migration-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "owner deletes own document objects" on storage.objects
  for delete to authenticated using (
    bucket_id = 'migration-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
