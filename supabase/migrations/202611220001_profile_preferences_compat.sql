-- Bring older manually-created MigraHelp Supabase projects in line with the app.
-- Safe to run when some or all columns already exist.
alter table public.profiles
  add column if not exists display_name text,
  add column if not exists origin_country char(2),
  add column if not exists destination_country char(2),
  add column if not exists city text,
  add column if not exists migration_status text,
  add column if not exists preferred_language text not null default 'ru';

-- PostgREST caches table columns; refresh its schema immediately after the change.
notify pgrst, 'reload schema';
