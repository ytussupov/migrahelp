-- MigraHelp for business — HR toolkit on top of 202612070005_organizations.sql:
--   * extra employee fields (department, hire date, phone);
--   * org_tasks — HR to-dos (renew a document, collect a copy …), optionally linked to an employee / document;
--   * org_audit — append-only change log filled by triggers (field NAMES only, never document numbers);
--   * org_import_people() — bulk import (≤ 1000 rows, seat limit respected, dry run);
--   * org_create_expiry_tasks() — one open task per document that expires soon.
-- Access follows the existing rule: viewer+ reads, admin+ writes (public.is_org_member).

-- ---------------------------------------------------------------------------------------------------------
-- Employees: new columns
-- ---------------------------------------------------------------------------------------------------------

alter table public.org_people add column if not exists department text;
alter table public.org_people add column if not exists hire_date date;
alter table public.org_people add column if not exists phone text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'org_people_department_len') then
    alter table public.org_people add constraint org_people_department_len
      check (department is null or char_length(department) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'org_people_phone_len') then
    alter table public.org_people add constraint org_people_phone_len
      check (phone is null or char_length(phone) <= 30);
  end if;
end;
$$;

create index if not exists org_people_org_department_idx on public.org_people (org_id, department);

-- ---------------------------------------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------------------------------------

create table if not exists public.org_tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  person_id uuid references public.org_people(id) on delete set null,
  document_id uuid references public.org_documents(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_date date,
  assignee_id uuid references auth.users(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'done')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists org_tasks_org_idx on public.org_tasks (org_id, status, due_date);
create index if not exists org_tasks_person_idx on public.org_tasks (person_id);
create index if not exists org_tasks_document_idx on public.org_tasks (document_id);

-- Keeps tasks consistent: linked employee / document / assignee belong to the same organization,
-- created_by is the caller, done_at follows the status, org_id is immutable.
create or replace function public.org_tasks_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc_person uuid;
begin
  if tg_op = 'UPDATE' and new.org_id <> old.org_id then
    raise exception 'org_id cannot be changed' using errcode = 'check_violation';
  end if;
  -- The organization is being deleted (cascades): nothing to validate.
  if not exists (select 1 from public.organizations o where o.id = new.org_id) then
    return new;
  end if;
  if new.person_id is not null and (tg_op = 'INSERT' or new.person_id is distinct from old.person_id) and not exists (
    select 1 from public.org_people p where p.id = new.person_id and p.org_id = new.org_id
  ) then
    raise exception 'task person belongs to another organization' using errcode = 'check_violation';
  end if;
  if new.document_id is not null and (tg_op = 'INSERT' or new.document_id is distinct from old.document_id) then
    select d.person_id into v_doc_person from public.org_documents d where d.id = new.document_id and d.org_id = new.org_id;
    if not found then
      raise exception 'task document belongs to another organization' using errcode = 'check_violation';
    end if;
    new.person_id := coalesce(new.person_id, v_doc_person);
  end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) and not exists (
    select 1 from public.organization_members m where m.org_id = new.org_id and m.user_id = new.assignee_id
  ) then
    raise exception 'task assignee is not a member' using errcode = 'check_violation', hint = 'assignee_not_member';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  if new.status = 'done' then
    new.done_at := case when tg_op = 'UPDATE' and old.status = 'done' then old.done_at else now() end;
  else
    new.done_at := null;
  end if;
  new.title := btrim(new.title);
  return new;
end;
$$;

revoke execute on function public.org_tasks_guard() from public, anon, authenticated;

drop trigger if exists org_tasks_guard on public.org_tasks;
create trigger org_tasks_guard before insert or update on public.org_tasks
  for each row execute function public.org_tasks_guard();

alter table public.org_tasks enable row level security;

drop policy if exists "org tasks select" on public.org_tasks;
create policy "org tasks select" on public.org_tasks
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));
drop policy if exists "org tasks insert" on public.org_tasks;
create policy "org tasks insert" on public.org_tasks
  for insert to authenticated with check (public.is_org_member(org_id, 'admin'));
drop policy if exists "org tasks update" on public.org_tasks;
create policy "org tasks update" on public.org_tasks
  for update to authenticated using (public.is_org_member(org_id, 'admin')) with check (public.is_org_member(org_id, 'admin'));
drop policy if exists "org tasks delete" on public.org_tasks;
create policy "org tasks delete" on public.org_tasks
  for delete to authenticated using (public.is_org_member(org_id, 'admin'));

revoke all on public.org_tasks from anon, authenticated;
grant select, delete on public.org_tasks to authenticated;
grant insert (org_id, person_id, document_id, title, due_date, assignee_id, status) on public.org_tasks to authenticated;
grant update (person_id, document_id, title, due_date, assignee_id, status) on public.org_tasks to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Audit log (append-only; written by triggers only)
-- ---------------------------------------------------------------------------------------------------------

-- No foreign key to organizations: rows written while an organization is being deleted would fail the FK;
-- the cleanup trigger below removes the log together with the organization instead.
create table if not exists public.org_audit (
  id bigserial primary key,
  org_id uuid not null,
  actor_id uuid,
  actor_email text,
  action text not null check (action in ('insert', 'update', 'delete')),
  entity text not null check (entity in ('person', 'document', 'task', 'member')),
  entity_id text,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists org_audit_org_idx on public.org_audit (org_id, created_at desc);
create index if not exists org_audit_entity_idx on public.org_audit (org_id, entity_id);
create index if not exists org_audit_person_idx on public.org_audit (org_id, (summary ->> 'person_id'));

alter table public.org_audit enable row level security;

drop policy if exists "org audit select" on public.org_audit;
create policy "org audit select" on public.org_audit
  for select to authenticated using (public.is_org_member(org_id, 'viewer'));

revoke all on public.org_audit from public, anon, authenticated;
grant select on public.org_audit to authenticated;
revoke all on sequence public.org_audit_id_seq from public, anon, authenticated;

create or replace function public.org_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_org uuid := (v_row ->> 'org_id')::uuid;
  v_actor uuid := (select auth.uid());
  v_entity text;
  v_entity_id text;
  v_fields text[];
  v_summary jsonb;
begin
  -- The organization itself is being deleted (cascade): nothing to log.
  if not exists (select 1 from public.organizations o where o.id = v_org) then
    return null;
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}')
      into v_fields
      from jsonb_each(v_new) n
     where n.value is distinct from (v_old -> n.key)
       and n.key not in ('created_at', 'done_at');
    if cardinality(v_fields) = 0 then
      return null;
    end if;
  end if;

  case tg_table_name
    when 'org_people' then
      v_entity := 'person';
      v_entity_id := v_row ->> 'id';
      v_summary := jsonb_build_object('person_id', v_row ->> 'id', 'name', v_row ->> 'full_name');
    when 'org_documents' then
      v_entity := 'document';
      v_entity_id := v_row ->> 'id';
      -- Never the number itself: only the type, the expiry date and the employee.
      v_summary := jsonb_build_object(
        'person_id', v_row ->> 'person_id',
        'name', (select p.full_name from public.org_people p where p.id = (v_row ->> 'person_id')::uuid),
        'doc_type', v_row ->> 'doc_type',
        'expires_at', v_row ->> 'expires_at');
    when 'org_tasks' then
      v_entity := 'task';
      v_entity_id := v_row ->> 'id';
      v_summary := jsonb_build_object('person_id', v_row ->> 'person_id', 'title', v_row ->> 'title', 'status', v_row ->> 'status');
    when 'organization_members' then
      v_entity := 'member';
      v_entity_id := v_row ->> 'user_id';
      v_summary := jsonb_build_object('email', v_row ->> 'email', 'role', v_row ->> 'role');
    else
      return null;
  end case;

  if v_fields is not null then
    v_summary := v_summary || jsonb_build_object('fields', to_jsonb(v_fields));
  end if;

  insert into public.org_audit (org_id, actor_id, actor_email, action, entity, entity_id, summary)
  values (
    v_org,
    v_actor,
    (select m.email from public.organization_members m where m.org_id = v_org and m.user_id = v_actor),
    lower(tg_op),
    v_entity,
    v_entity_id,
    jsonb_strip_nulls(v_summary)
  );
  return null;
end;
$$;

revoke execute on function public.org_audit_log() from public, anon, authenticated;

drop trigger if exists org_people_audit on public.org_people;
create trigger org_people_audit after insert or update or delete on public.org_people
  for each row execute function public.org_audit_log();
drop trigger if exists org_documents_audit on public.org_documents;
create trigger org_documents_audit after insert or update or delete on public.org_documents
  for each row execute function public.org_audit_log();
drop trigger if exists org_tasks_audit on public.org_tasks;
create trigger org_tasks_audit after insert or update or delete on public.org_tasks
  for each row execute function public.org_audit_log();
drop trigger if exists organization_members_audit on public.organization_members;
create trigger organization_members_audit after insert or update or delete on public.organization_members
  for each row execute function public.org_audit_log();

create or replace function public.org_audit_cleanup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.org_audit a where a.org_id = old.id;
  return null;
end;
$$;

revoke execute on function public.org_audit_cleanup() from public, anon, authenticated;

drop trigger if exists organizations_audit_cleanup on public.organizations;
create trigger organizations_audit_cleanup after delete on public.organizations
  for each row execute function public.org_audit_cleanup();

-- ---------------------------------------------------------------------------------------------------------
-- Bulk import
-- ---------------------------------------------------------------------------------------------------------

-- p_rows: [{full_name, citizenship, position_or_program, department, email, phone, hire_date, status,
--           doc_type, number_last4, issued_at, expires_at, notes}, …] (strings; dates YYYY-MM-DD).
-- An employee with the same name + citizenship is reused (one row per document is fine).
-- Document numbers are cut to their last 4 letters/digits here as well.
-- Returns {created_people, created_documents, skipped, errors: [{row, error}], dry_run}.
create or replace function public.org_import_people(p_org_id uuid, p_rows jsonb, p_dry_run boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_index integer := 0;
  v_people integer := 0;
  v_docs integer := 0;
  v_skipped integer := 0;
  v_errors jsonb := '[]'::jsonb;
  v_person uuid;
  v_name text;
  v_citizenship text;
  v_doc_type text;
  v_number text;
  v_issued date;
  v_expires date;
  v_status text;
  v_hire date;
  v_new_person boolean;
  v_hint text;
  v_add_people integer;
  v_add_docs integer;
  v_add_skipped integer;
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.is_org_member(p_org_id, 'admin') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be an array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 1000 then
    raise exception 'too many rows' using errcode = '22023', hint = 'import_too_many_rows';
  end if;

  begin
    for v_row in select value from jsonb_array_elements(p_rows) loop
      v_index := v_index + 1;
      v_add_people := 0;
      v_add_docs := 0;
      v_add_skipped := 0;
      begin
        if jsonb_typeof(v_row) <> 'object' then
          raise exception 'row is not an object' using hint = 'row_invalid';
        end if;
        v_name := btrim(coalesce(v_row ->> 'full_name', ''));
        if v_name = '' then
          raise exception 'full_name is required' using hint = 'name_required';
        end if;
        if char_length(v_name) > 120 then
          raise exception 'full_name too long' using hint = 'name_too_long';
        end if;
        v_citizenship := nullif(left(btrim(coalesce(v_row ->> 'citizenship', '')), 60), '');
        v_status := coalesce(nullif(btrim(coalesce(v_row ->> 'status', '')), ''), 'active');
        if v_status not in ('active', 'onboarding', 'left') then
          v_status := 'active';
        end if;
        v_hire := nullif(btrim(coalesce(v_row ->> 'hire_date', '')), '')::date;

        v_doc_type := nullif(btrim(coalesce(v_row ->> 'doc_type', '')), '');
        if v_doc_type is not null and v_doc_type not in (
          'passport', 'visa', 'work_permit', 'rvp', 'residence_permit', 'registration', 'iin', 'insurance', 'student_visa', 'other'
        ) then
          v_doc_type := 'other';
        end if;
        v_number := nullif(right(regexp_replace(coalesce(v_row ->> 'number_last4', ''), '[^A-Za-z0-9]', '', 'g'), 4), '');
        v_issued := nullif(btrim(coalesce(v_row ->> 'issued_at', '')), '')::date;
        v_expires := nullif(btrim(coalesce(v_row ->> 'expires_at', '')), '')::date;
        if v_issued is not null and v_expires is not null and v_expires < v_issued then
          raise exception 'expires before issued' using hint = 'dates_order';
        end if;

        select p.id into v_person
          from public.org_people p
         where p.org_id = p_org_id
           and lower(btrim(p.full_name)) = lower(v_name)
           and lower(coalesce(p.citizenship, '')) = lower(coalesce(v_citizenship, ''))
         order by p.created_at
         limit 1;
        v_new_person := not found;

        if v_new_person then
          insert into public.org_people (org_id, full_name, citizenship, position_or_program, department, email, phone, hire_date, status, notes)
          values (
            p_org_id, v_name, v_citizenship,
            nullif(left(btrim(coalesce(v_row ->> 'position_or_program', '')), 120), ''),
            nullif(left(btrim(coalesce(v_row ->> 'department', '')), 80), ''),
            nullif(left(btrim(coalesce(v_row ->> 'email', '')), 254), ''),
            nullif(left(btrim(coalesce(v_row ->> 'phone', '')), 30), ''),
            v_hire, v_status,
            case when v_doc_type is null then nullif(left(btrim(coalesce(v_row ->> 'notes', '')), 1000), '') end
          )
          returning id into v_person;
          v_add_people := 1;
        end if;

        if v_doc_type is not null then
          if exists (
            select 1 from public.org_documents d
             where d.person_id = v_person and d.doc_type = v_doc_type
               and d.expires_at is not distinct from v_expires
               and coalesce(d.number_last4, '') = coalesce(v_number, '')
          ) then
            v_add_skipped := 1;
          else
            insert into public.org_documents (org_id, person_id, doc_type, number_last4, issued_at, expires_at, notes)
            values (p_org_id, v_person, v_doc_type, v_number, v_issued, v_expires,
                    nullif(left(btrim(coalesce(v_row ->> 'notes', '')), 500), ''));
            v_add_docs := 1;
          end if;
        elsif not v_new_person then
          v_add_skipped := 1;
        end if;
        -- Counted only when the whole row succeeded (a failing row is rolled back to its savepoint).
        v_people := v_people + v_add_people;
        v_docs := v_docs + v_add_docs;
        v_skipped := v_skipped + v_add_skipped;
      exception
        when others then
          get stacked diagnostics v_hint = pg_exception_hint;
          v_errors := v_errors || jsonb_build_array(jsonb_build_object(
            'row', v_index,
            'error', case
              when sqlerrm like '%seat limit%' then 'seat_limit'
              when sqlstate in ('22007', '22008') then 'date_invalid'
              when v_hint in ('row_invalid', 'name_required', 'name_too_long', 'dates_order') then v_hint
              else 'row_invalid'
            end));
      end;
    end loop;

    if p_dry_run then
      -- Undo everything above (the counters survive): a faithful simulation incl. the seat limit.
      raise exception 'dry run' using errcode = 'P0001', hint = 'org_import_dry_run';
    end if;
  exception
    when raise_exception then
      if sqlerrm <> 'dry run' then
        raise;
      end if;
  end;

  v_result := jsonb_build_object(
    'created_people', v_people,
    'created_documents', v_docs,
    'skipped', v_skipped,
    'errors', v_errors,
    'dry_run', coalesce(p_dry_run, false));
  return v_result;
end;
$$;

revoke execute on function public.org_import_people(uuid, jsonb, boolean) from public, anon;
grant execute on function public.org_import_people(uuid, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Tasks for documents that expire soon
-- ---------------------------------------------------------------------------------------------------------

-- Creates one task per document expiring within p_days (already expired included) that has no open task yet.
-- Title: "<prefix>: <document type> — <Surname I.>"; due date = expiry − 7 days, never in the past.
-- p_type_labels lets the client pass localized document type names ({"visa": "Виза", …}).
create or replace function public.org_create_expiry_tasks(
  p_org_id uuid,
  p_days integer default 30,
  p_prefix text default 'Продлить',
  p_type_labels jsonb default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_prefix text := left(coalesce(nullif(btrim(p_prefix), ''), 'Продлить'), 40);
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.is_org_member(p_org_id, 'admin') then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  insert into public.org_tasks (org_id, person_id, document_id, title, due_date, status)
  select d.org_id, d.person_id, d.id,
         left(v_prefix || ': ' ||
           coalesce(nullif(left(p_type_labels ->> d.doc_type, 60), ''), case d.doc_type
             when 'passport' then 'Паспорт'
             when 'visa' then 'Виза'
             when 'student_visa' then 'Студенческая виза'
             when 'work_permit' then 'Разрешение на работу'
             when 'rvp' then 'РВП'
             when 'residence_permit' then 'Вид на жительство'
             when 'registration' then 'Регистрация'
             when 'iin' then 'ИИН'
             when 'insurance' then 'Медицинская страховка'
             else 'Документ' end)
           || ' — ' ||
           (select case
              when array_length(w, 1) >= 2 then w[1] || ' ' || left(w[2], 1) || '.'
              else coalesce(w[1], p.full_name) end
            from (select regexp_split_to_array(btrim(p.full_name), '\s+') as w) words),
         200),
         greatest(d.expires_at - 7, current_date),
         'open'
    from public.org_documents d
    join public.org_people p on p.id = d.person_id
   where d.org_id = p_org_id
     and d.expires_at is not null
     and d.expires_at <= current_date + greatest(0, least(coalesce(p_days, 30), 365))
     and p.status <> 'left'
     and not exists (
       select 1 from public.org_tasks t
        where t.document_id = d.id and t.status in ('open', 'in_progress')
     );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.org_create_expiry_tasks(uuid, integer, text, jsonb) from public, anon;
grant execute on function public.org_create_expiry_tasks(uuid, integer, text, jsonb) to authenticated;
