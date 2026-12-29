-- Per-user sync of on-device app state (guide progress, deadline calendar, document reminders,
-- saved places, stay periods), so signing in restores it on a new iPhone.
-- Values are opaque to the server; only the owner can read or write their rows.

create table if not exists public.user_sync (
  owner_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (char_length(key) <= 100 and key ~ '^migrahelp\.[a-z0-9._-]+$'),
  kind text not null check (kind in ('string', 'data')),
  value text not null check (char_length(value) <= 200000),
  updated_at timestamptz not null default now(),
  primary key (owner_id, key)
);

alter table public.user_sync enable row level security;

drop policy if exists "user_sync owner select" on public.user_sync;
create policy "user_sync owner select" on public.user_sync
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "user_sync owner insert" on public.user_sync;
create policy "user_sync owner insert" on public.user_sync
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "user_sync owner update" on public.user_sync;
create policy "user_sync owner update" on public.user_sync
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "user_sync owner delete" on public.user_sync;
create policy "user_sync owner delete" on public.user_sync
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.user_sync from anon;
grant select, insert, update, delete on public.user_sync to authenticated;

-- The app syncs about ten keys; cap rows per account so the table can't be used as free storage.
create or replace function public.enforce_user_sync_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.user_sync where owner_id = new.owner_id) >= 50 then
    raise exception 'user_sync limit reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_user_sync_limit() from public, anon, authenticated;

drop trigger if exists user_sync_limit on public.user_sync;
create trigger user_sync_limit before insert on public.user_sync
  for each row execute function public.enforce_user_sync_limit();
