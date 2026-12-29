create table public.apple_auth_tokens (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_refresh_token text not null,
  initialization_vector text not null,
  revoked_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.apple_auth_tokens enable row level security;
revoke all on public.apple_auth_tokens from public, anon, authenticated;
