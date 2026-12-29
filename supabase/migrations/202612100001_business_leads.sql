-- B2B leads from the "MigraHelp для бизнеса" page (/[lang]/business). Visitors (anonymous or signed in) submit
-- the form through public.submit_business_lead(); the owner works the leads on /[lang]/admin/leads through the
-- admin_* RPCs (public.is_admin() / public.app_admins from 202612090001_manual_payments.sql).
-- The table has RLS on and NO client policies: every read/write goes through the security definer RPCs below.

create table if not exists public.business_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  company text not null check (char_length(company) between 1 and 160),
  contact_name text not null check (char_length(contact_name) between 1 and 120),
  phone text check (phone is null or char_length(phone) between 5 and 32),
  email text check (email is null or char_length(email) between 3 and 254),
  city text check (city is null or char_length(city) <= 80),
  segment text not null check (segment in ('employer', 'university', 'agency', 'other')),
  size_bucket text not null check (size_bucket in ('1-10', '11-50', '51-200', '200+')),
  comment text check (comment is null or char_length(comment) <= 1000),
  status text not null default 'new' check (status in ('new', 'contacted', 'pilot', 'won', 'lost')),
  notes text check (notes is null or char_length(notes) <= 4000),
  source text check (source is null or char_length(source) <= 200),
  user_id uuid references auth.users(id) on delete set null,
  constraint business_leads_contact_check check (phone is not null or email is not null)
);
create index if not exists business_leads_status_idx on public.business_leads (status, created_at desc);
create index if not exists business_leads_created_idx on public.business_leads (created_at desc);
create index if not exists business_leads_phone_idx on public.business_leads (phone, created_at desc) where phone is not null;
create index if not exists business_leads_email_idx on public.business_leads (lower(email), created_at desc) where email is not null;

alter table public.business_leads enable row level security;
revoke all on public.business_leads from public, anon, authenticated;

-- Public form. Returns {"ok": true} or {"ok": false, "reason": "invalid_company"|"invalid_contact_name"|
-- "contact_required"|"invalid_phone"|"invalid_email"|"invalid_segment"|"invalid_size"|"comment_too_long"|"rate_limited"}.
-- p_hp is the honeypot field: when a bot fills it we answer ok without storing anything.
-- Abuse limits (SQL cannot see the IP): max 3 leads per hour from the same phone or email, max 30 per hour overall.
create or replace function public.submit_business_lead(
  p_company text,
  p_contact_name text,
  p_phone text default null,
  p_email text default null,
  p_city text default null,
  p_segment text default 'other',
  p_size_bucket text default '1-10',
  p_comment text default null,
  p_source text default null,
  p_hp text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company text := btrim(regexp_replace(coalesce(p_company, ''), '\s+', ' ', 'g'));
  v_name text := btrim(regexp_replace(coalesce(p_contact_name, ''), '\s+', ' ', 'g'));
  v_phone_raw text := btrim(coalesce(p_phone, ''));
  v_phone text;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_city text := nullif(btrim(regexp_replace(coalesce(p_city, ''), '\s+', ' ', 'g')), '');
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_source text := nullif(left(btrim(coalesce(p_source, '')), 200), '');
begin
  if nullif(btrim(coalesce(p_hp, '')), '') is not null then
    return jsonb_build_object('ok', true);
  end if;

  if char_length(v_company) < 2 or char_length(v_company) > 160 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_company');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_contact_name');
  end if;

  -- Phone: keep a leading "+" and digits only; 7..15 digits (E.164 length).
  if v_phone_raw <> '' then
    if v_phone_raw !~ '^\+?[0-9 ().-]{5,32}$' then
      return jsonb_build_object('ok', false, 'reason', 'invalid_phone');
    end if;
    v_phone := case when left(v_phone_raw, 1) = '+' then '+' else '' end || regexp_replace(v_phone_raw, '[^0-9]', '', 'g');
    if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 7 and 15 then
      return jsonb_build_object('ok', false, 'reason', 'invalid_phone');
    end if;
  end if;
  if v_email is not null and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_email');
  end if;
  if v_phone is null and v_email is null then
    return jsonb_build_object('ok', false, 'reason', 'contact_required');
  end if;

  if v_city is not null and char_length(v_city) > 80 then v_city := left(v_city, 80); end if;
  if coalesce(p_segment, '') not in ('employer', 'university', 'agency', 'other') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_segment');
  end if;
  if coalesce(p_size_bucket, '') not in ('1-10', '11-50', '51-200', '200+') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_size');
  end if;
  if v_comment is not null and char_length(v_comment) > 1000 then
    return jsonb_build_object('ok', false, 'reason', 'comment_too_long');
  end if;

  -- Serialize submissions so the limits below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended('business_leads:submit', 0));
  if (select count(*) from public.business_leads l
      where l.created_at > now() - interval '1 hour'
        and ((v_phone is not null and l.phone = v_phone) or (v_email is not null and lower(l.email) = v_email))) >= 3
  then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;
  if (select count(*) from public.business_leads l where l.created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  insert into public.business_leads (company, contact_name, phone, email, city, segment, size_bucket, comment, source, user_id)
  values (v_company, v_name, v_phone, v_email, v_city, p_segment, p_size_bucket, v_comment, v_source, auth.uid());
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.submit_business_lead(text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_business_lead(text, text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- Admin: p_status null or 'all' = every lead; otherwise one status. Newest first, max 500 rows.
create or replace function public.admin_list_business_leads(p_status text default null)
returns table (
  id uuid, created_at timestamptz, updated_at timestamptz, company text, contact_name text, phone text, email text,
  city text, segment text, size_bucket text, comment text, status text, notes text, source text, user_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status is not null and p_status not in ('all', 'new', 'contacted', 'pilot', 'won', 'lost') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  return query
  select l.id, l.created_at, l.updated_at, l.company, l.contact_name, l.phone, l.email, l.city, l.segment,
         l.size_bucket, l.comment, l.status, l.notes, l.source, l.user_id
  from public.business_leads l
  where p_status is null or p_status = 'all' or l.status = p_status
  order by l.created_at desc
  limit 500;
end;
$$;
revoke all on function public.admin_list_business_leads(text) from public, anon;
grant execute on function public.admin_list_business_leads(text) to authenticated;

-- Admin: change status and/or notes. p_status null keeps the status; p_notes null keeps the notes, '' clears them.
-- {"ok": true, "status": ..., "notes": ...} or {"ok": false, "reason": "not_found"|"invalid_status"|"notes_too_long"}
create or replace function public.admin_update_business_lead(p_id uuid, p_status text default null, p_notes text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.business_leads;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status is not null and p_status not in ('new', 'contacted', 'pilot', 'won', 'lost') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_status');
  end if;
  if p_notes is not null and char_length(p_notes) > 4000 then
    return jsonb_build_object('ok', false, 'reason', 'notes_too_long');
  end if;

  update public.business_leads l set
    status = coalesce(p_status, l.status),
    notes = case when p_notes is null then l.notes else nullif(btrim(p_notes), '') end,
    updated_at = now()
  where l.id = p_id
  returning * into v_row;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'status', v_row.status, 'notes', v_row.notes);
end;
$$;
revoke all on function public.admin_update_business_lead(uuid, text, text) from public, anon;
grant execute on function public.admin_update_business_lead(uuid, text, text) to authenticated;
