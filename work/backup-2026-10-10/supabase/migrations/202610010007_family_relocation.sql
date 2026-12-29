-- A user's private family group. Dependants do not need their own accounts.
create table public.family_groups (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  destination_country char(2) not null default 'KZ' check (destination_country ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now()
);
alter table public.family_groups enable row level security;
create policy "owner manages own family group" on public.family_groups
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create table public.family_members (
  id uuid primary key default extensions.gen_random_uuid(),
  group_id uuid not null references public.family_groups(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 80),
  relationship text not null check (relationship in ('partner', 'child', 'parent', 'other')),
  birth_year integer check (birth_year between 1900 and extract(year from now())::integer),
  created_at timestamptz not null default now(),
  unique (group_id, display_name)
);
create index family_members_owner_idx on public.family_members (owner_id, created_at);
alter table public.family_members enable row level security;
create policy "owner manages family members" on public.family_members
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create or replace function public.validate_family_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  expected_owner uuid;
begin
  if tg_table_name = 'family_members' then
    select owner_id into expected_owner from public.family_groups where id = new.group_id;
  else
    select owner_id into expected_owner from public.family_members where id = new.member_id;
  end if;
  if expected_owner is null or expected_owner <> new.owner_id then
    raise exception 'Family record owner does not match its parent';
  end if;
  return new;
end;
$$;
create trigger family_members_validate_owner before insert or update on public.family_members
  for each row execute function public.validate_family_owner();

create table public.family_procedure_items (
  id uuid primary key default extensions.gen_random_uuid(),
  member_id uuid not null references public.family_members(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('residency', 'healthcare', 'education')),
  title text not null,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  updated_at timestamptz not null default now(),
  unique (member_id, category)
);
create index family_procedure_owner_idx on public.family_procedure_items (owner_id, member_id);
alter table public.family_procedure_items enable row level security;
create policy "owner manages family procedures" on public.family_procedure_items
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create trigger family_procedures_validate_owner before insert or update on public.family_procedure_items
  for each row execute function public.validate_family_owner();

create or replace function public.seed_family_procedures()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.family_procedure_items (member_id, owner_id, category, title)
  values
    (new.id, new.owner_id, 'residency', 'Уточнить основание и порядок оформления документов'),
    (new.id, new.owner_id, 'healthcare', 'Уточнить порядок прикрепления к поликлинике');
  if new.relationship = 'child' then
    insert into public.family_procedure_items (member_id, owner_id, category, title)
    values (new.id, new.owner_id, 'education', 'Узнать условия школы или детского сада');
  end if;
  return new;
end;
$$;
create trigger family_member_seed_procedures
  after insert on public.family_members
  for each row execute function public.seed_family_procedures();

create or replace function public.set_family_procedure_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger family_procedure_items_set_updated_at
  before update on public.family_procedure_items
  for each row execute function public.set_family_procedure_updated_at();
