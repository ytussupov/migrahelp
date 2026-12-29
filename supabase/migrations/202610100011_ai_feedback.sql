-- Users can flag MigraAI answers as wrong or inappropriate (App Store Review Guideline 1.2 / 5.1.2).
create table if not exists public.ai_feedback (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  reason text not null check (reason in ('inaccurate', 'offensive', 'unsafe', 'other')),
  message_excerpt text not null check (char_length(message_excerpt) <= 4000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists ai_feedback_status_time_idx on public.ai_feedback (status, created_at desc);

alter table public.ai_feedback enable row level security;

-- Users may submit reports for themselves and see their own reports; review happens with the service role.
create policy "ai_feedback_insert_own" on public.ai_feedback
  for insert to authenticated with check (owner_id = auth.uid());
create policy "ai_feedback_select_own" on public.ai_feedback
  for select to authenticated using (owner_id = auth.uid());
