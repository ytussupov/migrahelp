-- MigraHelp for business: a B2B cabinet for employers, universities and relocation agencies that host foreigners.
-- Organizations keep a roster of foreign staff / students and the expiry dates of their documents.
-- Privacy by design: only the last 4 characters of a document number are stored, never the full number.
-- Access: members only, by role (owner > admin > viewer) via public.is_org_member(org_id, min_role).

-- ---------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null default 'employer' check (kind in ('employer', 'university', 'agency')),
  country text not null default 'KZ' check (char_length(country) between 2 and 60),
  city text check (city is null or char_length(city) <= 80),
  contact_email text check (contact_email is null or (char_length(contact_email) <= 254 and contact_email like '%_@_%')),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  seats integer not null default 5 check (seats between 1 and 100000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'admin', 'viewer')),
  -- Copied from auth.users at join time so colleagues can see who is a member (auth.users is not readable).
  email text check (email is null or char_length(email) <= 254),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create index if not exists organization_members_user_idx on public.organization_members (user_id);

create table if not exists public.org_people (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  citizenship text check (citizenship is null or char_length(citizenship) <= 60),
  position_or_program text check (position_or_program is null or char_length(position_or_program) <= 120),
  email text check (email is null or char_length(email) <= 254),
  linked_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (char_length(status) between 1 and 40),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (id, org_id)
);

create index if not exists org_people_org_idx on public.org_people (org_id, full_name);

create table if not exists public.org_documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  person_id uuid not null,
  doc_type text not null check (doc_type in (
    'passport', 'visa', 'work_permit', 'rvp', 'residence_permit', 'registration', 'iin', 'insurance', 'student_visa', 'other'
  )),
  -- Never the full number: at most the last 4 letters/digits, enough to tell documents apart.
  number_last4 text check (number_last4 is null or number_last4 ~ '^[A-Za-z0-9]{1,4}$'),
  issued_at date,
  expires_at date,
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  -- The document must belong to a person of the same organization.
  foreign key (person_id, org_id) references public.org_people(id, org_id) on delete cascade,
  check (issued_at is null or expires_at is null or expires_at >= issued_at)
);

create index if not exists org_documents_org_expiry_idx on public.org_documents (org_id, expires_at);
create index if not exists org_documents_person_idx on public.org_documents (person_id);

create table if not exists public.org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email like '%_@_%'),
  role text not null default 'viewer' check (role in ('admin', 'viewer')),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null
);

create index if not exists org_invites_org_idx on public.org_invites (org_id);

-- ---------------------------------------------------------------------------------------------------------
-- Role helper (security definer so policies don't recurse into organization_members RLS)
-- ---------------------------------------------------------------------------------------------------------

create or replace function public.is_org_member(p_org_id uuid, p_min_role text default 'viewer')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.org_id = p_org_id
      and m.user_id = (select auth.uid())
      and (case m.role when 'owner' then 3 when 'admin' then 2 else 1 end)
          >= (case p_min_role when 'owner' then 3 when 'admin' then 2 else 1 end)
  );
$$;

revoke execute on function public.is_org_member(uuid, text) from public, anon;
grant execute on function public.is_org_member(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.org_people enable row level security;
alter table public.org_documents enable row level security;
alter table public.org_invites enable row level security;

-- organizations: created only through create_organization(); plan/seats are changed by the service (billing), not by users.
drop policy if exists "organizations member select" on public.organizations;
create policy "organizations member select" on public.organizations
  for select to authenticated using (public.is_org_member(id, 'viewer'));

drop policy if exists "organizations admin update" on public.organizations;
create policy "organizations admin update" on public.organizations
  for update to authenticated using (public.is_org_member(id, 'admin')) with check (public.is_org_member(id, 'admin'));

drop policy if exists "organizations owner delete" on public.organizations;
create policy "organizations owner delete" on public.organizations
  for delete to authenticated using (public.is_org_member(id, 'owner'));

-- organization_members: rows are added only by create_organization() / accept_org_invite().
drop policy if exists "org members select" on public.organization_members;
create policy "org members select" on public.organization_members
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));

drop policy if exists "org members owner update" on public.organization_members;
create policy "org members owner update" on public.organization_members
  for update to authenticated
  using (role <> 'owner' and public.is_org_member(org_id, 'owner'))
  with check (role in ('admin', 'viewer') and public.is_org_member(org_id, 'owner'));

-- Owners can't be removed (the organization would be orphaned); admins remove others, anyone can leave.
drop policy if exists "org members delete" on public.organization_members;
create policy "org members delete" on public.organization_members
  for delete to authenticated
  using (role <> 'owner' and (user_id = (select auth.uid()) or public.is_org_member(org_id, 'admin')));

-- org_people / org_documents: viewers read, admins and owners write.
drop policy if exists "org people select" on public.org_people;
create policy "org people select" on public.org_people
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));
drop policy if exists "org people insert" on public.org_people;
create policy "org people insert" on public.org_people
  for insert to authenticated with check (public.is_org_member(org_id, 'admin'));
drop policy if exists "org people update" on public.org_people;
create policy "org people update" on public.org_people
  for update to authenticated using (public.is_org_member(org_id, 'admin')) with check (public.is_org_member(org_id, 'admin'));
drop policy if exists "org people delete" on public.org_people;
create policy "org people delete" on public.org_people
  for delete to authenticated using (public.is_org_member(org_id, 'admin'));

drop policy if exists "org documents select" on public.org_documents;
create policy "org documents select" on public.org_documents
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));
drop policy if exists "org documents insert" on public.org_documents;
create policy "org documents insert" on public.org_documents
  for insert to authenticated with check (public.is_org_member(org_id, 'admin'));
drop policy if exists "org documents update" on public.org_documents;
create policy "org documents update" on public.org_documents
  for update to authenticated using (public.is_org_member(org_id, 'admin')) with check (public.is_org_member(org_id, 'admin'));
drop policy if exists "org documents delete" on public.org_documents;
create policy "org documents delete" on public.org_documents
  for delete to authenticated using (public.is_org_member(org_id, 'admin'));

-- org_invites: admins manage invites (tokens are visible to admins only, so they can copy the link).
drop policy if exists "org invites admin select" on public.org_invites;
create policy "org invites admin select" on public.org_invites
  for select to authenticated using (public.is_org_member(org_id, 'admin'));
drop policy if exists "org invites admin insert" on public.org_invites;
create policy "org invites admin insert" on public.org_invites
  for insert to authenticated
  with check (public.is_org_member(org_id, 'admin') and created_by = (select auth.uid()) and accepted_at is null and accepted_by is null);
drop policy if exists "org invites admin delete" on public.org_invites;
create policy "org invites admin delete" on public.org_invites
  for delete to authenticated using (public.is_org_member(org_id, 'admin'));

revoke all on public.organizations, public.organization_members, public.org_people, public.org_documents, public.org_invites from anon;
revoke all on public.organizations, public.organization_members, public.org_invites from authenticated;
grant select, delete on public.organizations to authenticated;
grant update (name, kind, country, city, contact_email) on public.organizations to authenticated;
grant select, delete on public.organization_members to authenticated;
grant update (role) on public.organization_members to authenticated;
grant select, insert, update, delete on public.org_people, public.org_documents to authenticated;
grant select, delete on public.org_invites to authenticated;
grant insert (org_id, email, role) on public.org_invites to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Seat limit: Free plan — up to 5 people; Pro — `seats` (set by billing / support).
-- ---------------------------------------------------------------------------------------------------------

create or replace function public.enforce_org_people_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_seats integer;
  v_limit integer;
begin
  -- Lock the organization row so concurrent inserts can't overshoot the limit.
  select o.plan, o.seats into v_plan, v_seats from public.organizations o where o.id = new.org_id for update;
  if not found then
    raise exception 'organization not found' using errcode = 'foreign_key_violation';
  end if;
  v_limit := case when v_plan = 'free' then least(v_seats, 5) else v_seats end;
  if (select count(*) from public.org_people p where p.org_id = new.org_id) >= v_limit then
    raise exception 'org seat limit reached' using errcode = 'check_violation', hint = 'seat_limit';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_org_people_seats() from public, anon, authenticated;

drop trigger if exists org_people_seats on public.org_people;
create trigger org_people_seats before insert on public.org_people
  for each row execute function public.enforce_org_people_seats();

-- Keep org_id immutable on people/documents (moving rows between organizations would bypass the seat limit).
create or replace function public.org_rows_keep_org()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.org_id <> old.org_id then
    raise exception 'org_id cannot be changed' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.org_rows_keep_org() from public, anon, authenticated;

drop trigger if exists org_people_keep_org on public.org_people;
create trigger org_people_keep_org before update on public.org_people
  for each row execute function public.org_rows_keep_org();
drop trigger if exists org_documents_keep_org on public.org_documents;
create trigger org_documents_keep_org before update on public.org_documents
  for each row execute function public.org_rows_keep_org();

-- ---------------------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------------------

-- Creates an organization; the caller becomes its owner. At most 5 organizations per creator (abuse guard).
create or replace function public.create_organization(
  p_name text,
  p_kind text default 'employer',
  p_country text default 'KZ',
  p_city text default null,
  p_contact_email text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if (select count(*) from public.organizations o where o.created_by = v_user) >= 5 then
    raise exception 'organization limit reached' using errcode = 'check_violation';
  end if;
  insert into public.organizations (name, kind, country, city, contact_email, created_by)
  values (
    btrim(p_name),
    coalesce(nullif(p_kind, ''), 'employer'),
    coalesce(nullif(btrim(p_country), ''), 'KZ'),
    nullif(btrim(coalesce(p_city, '')), ''),
    nullif(btrim(coalesce(p_contact_email, '')), ''),
    v_user
  )
  returning id into v_id;
  insert into public.organization_members (org_id, user_id, role, email)
  values (v_id, v_user, 'owner', (select u.email from auth.users u where u.id = v_user));
  return v_id;
end;
$$;

revoke execute on function public.create_organization(text, text, text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text, text, text) to authenticated;

-- Accepts an invite link: the signed-in account's email must match the invited email.
create or replace function public.accept_org_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_invite public.org_invites%rowtype;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_invite from public.org_invites i where i.token = p_token for update;
  if not found or v_invite.accepted_at is not null or v_invite.expires_at < now() then
    raise exception 'invite invalid or expired' using errcode = 'check_violation', hint = 'invite_invalid';
  end if;
  select u.email into v_email from auth.users u where u.id = v_user;
  if v_email is null or lower(v_email) <> lower(btrim(v_invite.email)) then
    raise exception 'invite email mismatch' using errcode = 'check_violation', hint = 'invite_email_mismatch';
  end if;
  insert into public.organization_members (org_id, user_id, role, email)
  values (v_invite.org_id, v_user, v_invite.role, v_email)
  on conflict (org_id, user_id) do nothing; -- already a member: keep the existing role
  update public.org_invites set accepted_at = now(), accepted_by = v_user where id = v_invite.id;
  return v_invite.org_id;
end;
$$;

revoke execute on function public.accept_org_invite(text) from public, anon;
grant execute on function public.accept_org_invite(text) to authenticated;

-- Documents that expire within p_days (already expired ones included), for the dashboard and for reminders.
-- Security invoker: members see their organizations' rows through RLS; the service role (send-reminders) sees all.
create or replace function public.org_expiring(p_org_id uuid, p_days integer default 30)
returns table (
  document_id uuid,
  person_id uuid,
  full_name text,
  person_email text,
  linked_user_id uuid,
  doc_type text,
  number_last4 text,
  expires_at date,
  days_left integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.id, p.id, p.full_name, p.email, p.linked_user_id, d.doc_type, d.number_last4, d.expires_at,
         (d.expires_at - current_date)::integer
  from public.org_documents d
  join public.org_people p on p.id = d.person_id
  where d.org_id = p_org_id
    and d.expires_at is not null
    and d.expires_at <= current_date + greatest(0, least(coalesce(p_days, 30), 3650))
  order by d.expires_at asc;
$$;

revoke execute on function public.org_expiring(uuid, integer) from public, anon;
grant execute on function public.org_expiring(uuid, integer) to authenticated, service_role;
