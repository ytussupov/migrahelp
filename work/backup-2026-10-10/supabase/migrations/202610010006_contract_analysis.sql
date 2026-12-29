-- Stores only the structured review. The original contract and extracted text
-- remain in private storage / function memory and are never copied into this table.
create table public.contract_analyses (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  jurisdiction char(2) not null check (jurisdiction ~ '^[A-Z]{2}$'),
  contract_type text not null check (contract_type in ('rental', 'employment', 'other')),
  report_language text not null default 'ru' check (report_language in ('ru', 'kk', 'en', 'zh', 'tr')),
  report jsonb not null,
  analyzed_at timestamptz not null default now()
);
create index contract_analyses_owner_document_idx on public.contract_analyses (owner_id, document_id, analyzed_at desc);
alter table public.contract_analyses enable row level security;
create policy "owner reads own contract reviews" on public.contract_analyses
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner deletes own contract reviews" on public.contract_analyses
  for delete to authenticated using (owner_id = (select auth.uid()));
revoke insert, update on public.contract_analyses from anon, authenticated;
grant select, delete on public.contract_analyses to authenticated;
