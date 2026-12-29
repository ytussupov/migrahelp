-- Freemium: 5 MigraAI questions per month free; Premium is unlimited for normal use (3,000/month abuse cap).
update public.plans set monthly_request_limit = 5 where id = 'free';
update public.plans set monthly_request_limit = 3000,
  features = features || '{"unlimited_ai": true, "reminders": true, "document_photo_check": true, "employer_check": true, "templates": true}'::jsonb
where id = 'premium';

-- Fraud reports: anyone can report a suspicious employer, agency or scheme. Reviewed by the team with the service role.
create table if not exists public.fraud_reports (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null default auth.uid(),
  category text not null check (category in ('employer', 'agency', 'housing', 'documents', 'money', 'other')),
  company_name text check (char_length(company_name) <= 200),
  bin text check (bin ~ '^[0-9]{12}$'),
  description text not null check (char_length(description) between 10 and 2000),
  contact text check (char_length(contact) <= 200),
  status text not null default 'new' check (status in ('new', 'reviewed', 'closed')),
  created_at timestamptz not null default now()
);
alter table public.fraud_reports enable row level security;
create policy "fraud_reports_insert" on public.fraud_reports for insert to anon, authenticated
  with check (status = 'new' and (owner_id is null or owner_id = auth.uid()));
grant insert on public.fraud_reports to anon, authenticated;

-- Place reviews (user-generated content). Pre-moderated: only approved reviews are public;
-- authors see their own pending reviews. Moderators approve in the dashboard (status = 'approved').
create table if not exists public.place_reviews (
  id uuid primary key default extensions.gen_random_uuid(),
  place_key text not null check (char_length(place_key) <= 200),        -- provider id, e.g. 2GIS id or Apple Maps coordinate key
  place_name text not null check (char_length(place_name) <= 200),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  languages text[] not null default '{}' check (languages <@ array['ru', 'kk', 'en', 'zh', 'tr', 'uz', 'ky', 'tg']),
  body text not null default '' check (char_length(body) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (place_key, owner_id)
);
create index if not exists place_reviews_place_idx on public.place_reviews (place_key, status);
alter table public.place_reviews enable row level security;
create policy "place_reviews_read" on public.place_reviews for select to anon, authenticated
  using (status = 'approved' or owner_id = auth.uid());
create policy "place_reviews_insert_own" on public.place_reviews for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending');
create policy "place_reviews_delete_own" on public.place_reviews for delete to authenticated using (owner_id = auth.uid());
grant select on public.place_reviews to anon, authenticated;
grant insert, delete on public.place_reviews to authenticated;

create table if not exists public.review_reports (
  id uuid primary key default extensions.gen_random_uuid(),
  review_id uuid not null references public.place_reviews(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null check (reason in ('offensive', 'spam', 'false', 'personal_data', 'other')),
  created_at timestamptz not null default now(),
  unique (review_id, reporter_id)
);
alter table public.review_reports enable row level security;
create policy "review_reports_insert_own" on public.review_reports for insert to authenticated with check (reporter_id = auth.uid());
grant insert on public.review_reports to authenticated;
