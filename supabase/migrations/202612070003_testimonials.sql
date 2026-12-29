-- Real user reviews (testimonials). One review per account; owners can write and edit their own,
-- everyone can read only reviews a moderator approved. Users can never approve themselves:
-- `approved` is not in the column grants, and editing the content of an approved review sends it back to moderation.
--
-- Moderation (SQL editor / service role):
--   select id, rating, display_name, country, lang, text, created_at from public.testimonials where not approved order by created_at;
--   update public.testimonials set approved = true where id = '<uuid>';
--   update public.testimonials set approved = false where id = '<uuid>';   -- hide again

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  text text not null check (char_length(btrim(text)) between 10 and 600),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  country text check (country is null or char_length(country) <= 60),
  lang text not null default 'ru' check (lang in ('ru', 'en', 'kk', 'tr', 'zh', 'hi')),
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists testimonials_approved_created_idx on public.testimonials (created_at desc) where approved;

alter table public.testimonials enable row level security;

drop policy if exists "testimonials public select approved" on public.testimonials;
create policy "testimonials public select approved" on public.testimonials
  for select to anon, authenticated using (approved);

drop policy if exists "testimonials owner select" on public.testimonials;
create policy "testimonials owner select" on public.testimonials
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "testimonials owner insert" on public.testimonials;
create policy "testimonials owner insert" on public.testimonials
  for insert to authenticated with check (owner_id = (select auth.uid()) and not approved);

drop policy if exists "testimonials owner update" on public.testimonials;
create policy "testimonials owner update" on public.testimonials
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "testimonials owner delete" on public.testimonials;
create policy "testimonials owner delete" on public.testimonials
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Column-level privileges: the public never sees owner_id; nobody but the service role / SQL editor sets `approved`.
revoke all on public.testimonials from anon, authenticated;
grant select (id, rating, text, display_name, country, lang, created_at) on public.testimonials to anon;
grant select (id, owner_id, rating, text, display_name, country, lang, approved, created_at, updated_at) on public.testimonials to authenticated;
grant insert (owner_id, rating, text, display_name, country, lang) on public.testimonials to authenticated;
grant update (rating, text, display_name, country, lang) on public.testimonials to authenticated;
grant delete on public.testimonials to authenticated;

-- Edited content must be moderated again (an update that changes `approved` itself is a moderator action).
create or replace function public.testimonials_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.approved = old.approved and old.approved
     and (new.text, new.rating, new.display_name, coalesce(new.country, ''))
         is distinct from (old.text, old.rating, old.display_name, coalesce(old.country, '')) then
    new.approved := false;
  end if;
  return new;
end;
$$;

revoke execute on function public.testimonials_before_update() from public, anon, authenticated;

drop trigger if exists testimonials_before_update on public.testimonials;
create trigger testimonials_before_update before update on public.testimonials
  for each row execute function public.testimonials_before_update();
