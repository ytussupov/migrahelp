-- «Кабинет компании» (MVP): an HR manager tracks document deadlines of foreign employees
-- who linked themselves to the company by accepting an invite link with explicit consent.
--
-- Privacy by design:
--   * HR never gets table access to public.documents / storage. The only window is the security definer
--     RPC public.company_deadlines(), which returns document METADATA only (type, title without file
--     extension, expiry date, days left) — never files, storage paths, numbers or OCR output.
--   * Only employees with consent and revoked_at is null are visible; the employee can revoke at any time
--     (public.leave_company) and HR immediately loses visibility.
--   * All tables have RLS enabled with NO client policies and no table grants: every read/write goes
--     through the RPCs below, which check membership themselves.

-- ---------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  plan text not null default 'pilot' check (char_length(plan) between 1 and 40),
  seats integer not null default 10 check (seats between 1 and 100000),
  pilot_until timestamptz default (now() + interval '30 days')
);

create index if not exists companies_created_by_idx on public.companies (created_by);

create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'hr' check (role in ('owner', 'hr')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create index if not exists company_members_user_idx on public.company_members (user_id);

create table if not exists public.company_invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  -- 192 random bits, hex: unguessable.
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex') check (char_length(token) >= 32),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked boolean not null default false
);

create index if not exists company_invites_company_idx on public.company_invites (company_id, created_at desc);

create table if not exists public.company_employees (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  consent_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create index if not exists company_employees_user_idx on public.company_employees (user_id);

alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.company_invites enable row level security;
alter table public.company_employees enable row level security;

-- No client policies on purpose; access only through the security definer RPCs below.
revoke all on public.companies, public.company_members, public.company_invites, public.company_employees from anon, authenticated;
grant all on public.companies, public.company_members, public.company_invites, public.company_employees to service_role;

-- ---------------------------------------------------------------------------------------------------------
-- Internal helper: caller's role in a company (null when not a member). Not callable by clients.
-- ---------------------------------------------------------------------------------------------------------

create or replace function public.company_role(p_company_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role from public.company_members m
  where m.company_id = p_company_id and m.user_id = (select auth.uid());
$$;
revoke execute on function public.company_role(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Company management (owner / hr)
-- ---------------------------------------------------------------------------------------------------------

create or replace function public.create_company(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if char_length(v_name) not between 1 and 120 then raise exception 'invalid_name' using errcode = '22023'; end if;
  -- Serialize per user so two parallel calls cannot bypass the limit.
  perform pg_advisory_xact_lock(hashtext('create_company:' || v_uid::text));
  if (select count(*) from public.companies c where c.created_by = v_uid) >= 3 then
    raise exception 'company_limit_reached' using errcode = 'P0001';
  end if;
  insert into public.companies (name, created_by) values (v_name, v_uid) returning id into v_id;
  insert into public.company_members (company_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end;
$$;
revoke execute on function public.create_company(text) from public, anon;
grant execute on function public.create_company(text) to authenticated;

create or replace function public.my_companies()
returns table (
  company_id uuid, name text, role text, plan text, seats integer, pilot_until timestamptz,
  created_at timestamptz, employees_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, m.role, c.plan, c.seats, c.pilot_until, c.created_at,
    (select count(*)::integer from public.company_employees e where e.company_id = c.id and e.revoked_at is null)
  from public.company_members m
  join public.companies c on c.id = m.company_id
  where m.user_id = (select auth.uid())
  order by c.created_at;
$$;
revoke execute on function public.my_companies() from public, anon;
grant execute on function public.my_companies() to authenticated;

create or replace function public.create_company_invite(p_company_id uuid)
returns table (id uuid, token text, created_at timestamptz, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.company_role(p_company_id) is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if (select count(*) from public.company_invites i
      where i.company_id = p_company_id and not i.revoked and i.expires_at > now()) >= 20 then
    raise exception 'invite_limit_reached' using errcode = 'P0001';
  end if;
  return query
    with inserted as (
      insert into public.company_invites as i (company_id, created_by)
      values (p_company_id, auth.uid())
      returning i.id, i.token, i.created_at, i.expires_at
    )
    select n.id, n.token, n.created_at, n.expires_at from inserted n;
end;
$$;
revoke execute on function public.create_company_invite(uuid) from public, anon;
grant execute on function public.create_company_invite(uuid) to authenticated;

create or replace function public.company_invites_list(p_company_id uuid)
returns table (id uuid, token text, created_at timestamptz, expires_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.company_role(p_company_id) is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select i.id, i.token, i.created_at, i.expires_at from public.company_invites i
    where i.company_id = p_company_id and not i.revoked and i.expires_at > now()
    order by i.created_at desc;
end;
$$;
revoke execute on function public.company_invites_list(uuid) from public, anon;
grant execute on function public.company_invites_list(uuid) to authenticated;

create or replace function public.revoke_company_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select i.company_id into v_company from public.company_invites i where i.id = p_invite_id;
  if v_company is null or public.company_role(v_company) is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.company_invites set revoked = true where id = p_invite_id;
end;
$$;
revoke execute on function public.revoke_company_invite(uuid) from public, anon;
grant execute on function public.revoke_company_invite(uuid) to authenticated;

create or replace function public.remove_company_employee(p_company_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.company_role(p_company_id) is null then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.company_employees e where e.company_id = p_company_id and e.user_id = p_user_id;
end;
$$;
revoke execute on function public.remove_company_employee(uuid, uuid) from public, anon;
grant execute on function public.remove_company_employee(uuid, uuid) to authenticated;

-- Deadlines board. One row per (employee, dated document); an employee without dated documents
-- still appears once with null document fields so HR can ask them to upload documents.
-- METADATA ONLY: no storage_path, no files, no document numbers, no OCR data.
create or replace function public.company_deadlines(p_company_id uuid)
returns table (
  user_id uuid, display_name text, consent_at timestamptz,
  document_id uuid, document_type text, document_title text, expires_at date, days_left integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.company_role(p_company_id) is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select e.user_id, e.display_name, e.consent_at,
      d.id, d.document_type,
      null::text, -- file names can contain document numbers; HR sees only the type
      d.expires_at,
      (d.expires_at - current_date)::integer
    from public.company_employees e
    left join public.documents d on d.owner_id = e.user_id and d.expires_at is not null
    where e.company_id = p_company_id and e.revoked_at is null
    order by (d.expires_at - current_date) nulls last, e.display_name;
end;
$$;
revoke execute on function public.company_deadlines(uuid) from public, anon;
grant execute on function public.company_deadlines(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Employee side
-- ---------------------------------------------------------------------------------------------------------

-- Accept screen: company name for a valid (not revoked, not expired) invite. No rows when invalid.
create or replace function public.company_invite_info(p_token text)
returns table (company_id uuid, company_name text, expires_at timestamptz, already_joined boolean, seats_available boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, i.expires_at,
    exists (select 1 from public.company_employees e
            where e.company_id = c.id and e.user_id = (select auth.uid()) and e.revoked_at is null),
    (select count(*) from public.company_employees e where e.company_id = c.id and e.revoked_at is null) < c.seats
  from public.company_invites i
  join public.companies c on c.id = i.company_id
  where i.token = p_token and not i.revoked and i.expires_at > now();
$$;
revoke execute on function public.company_invite_info(text) from public, anon;
grant execute on function public.company_invite_info(text) to authenticated;

create or replace function public.accept_company_invite(p_token text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_company uuid;
  v_seats integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if char_length(v_name) not between 1 and 80 then raise exception 'invalid_name' using errcode = '22023'; end if;
  select i.company_id into v_company from public.company_invites i
  where i.token = p_token and not i.revoked and i.expires_at > now();
  if v_company is null then raise exception 'invite_invalid' using errcode = 'P0002'; end if;

  -- Lock the company row so concurrent accepts cannot exceed the seat limit.
  select c.seats into v_seats from public.companies c where c.id = v_company for update;
  if not exists (select 1 from public.company_employees e
                 where e.company_id = v_company and e.user_id = v_uid and e.revoked_at is null)
     and (select count(*) from public.company_employees e
          where e.company_id = v_company and e.revoked_at is null) >= v_seats then
    raise exception 'seats_exhausted' using errcode = 'P0001';
  end if;

  insert into public.company_employees (company_id, user_id, display_name, consent_at, revoked_at)
  values (v_company, v_uid, v_name, now(), null)
  on conflict (company_id, user_id) do update
    set display_name = excluded.display_name, consent_at = now(), revoked_at = null;
  return v_company;
end;
$$;
revoke execute on function public.accept_company_invite(text, text) from public, anon;
grant execute on function public.accept_company_invite(text, text) to authenticated;

create or replace function public.my_employers()
returns table (company_id uuid, company_name text, display_name text, consent_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, e.display_name, e.consent_at
  from public.company_employees e
  join public.companies c on c.id = e.company_id
  where e.user_id = (select auth.uid()) and e.revoked_at is null
  order by e.consent_at desc;
$$;
revoke execute on function public.my_employers() from public, anon;
grant execute on function public.my_employers() to authenticated;

-- Employee withdraws consent: HR immediately stops seeing them (seat is freed).
create or replace function public.leave_company(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  update public.company_employees e set revoked_at = now()
  where e.company_id = p_company_id and e.user_id = auth.uid() and e.revoked_at is null;
end;
$$;
revoke execute on function public.leave_company(uuid) from public, anon;
grant execute on function public.leave_company(uuid) to authenticated;
