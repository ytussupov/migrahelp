-- Saved AI-generated drafts are editable text only, never official eGov submissions.
create table public.generated_documents (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  recipient text,
  purpose text not null,
  language text not null check (language in ('ru', 'kk')),
  draft text not null,
  created_at timestamptz not null default now()
);
alter table public.generated_documents enable row level security;
create policy "owner reads generated drafts" on public.generated_documents
  for select to authenticated using (owner_id = (select auth.uid()));
revoke insert, update, delete on public.generated_documents from anon, authenticated;

-- Catalog entries have to be validated and maintained by an operator.
comment on column public.places.source_url is 'Source used to verify the listing; keep this current and authoritative.';
comment on column public.places.is_active is 'Set false when a listing cannot be re-verified.';

