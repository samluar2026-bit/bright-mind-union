create table if not exists public.test_bot_shared_responses (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  session_id uuid not null references public.test_bot_sessions(session_id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz,
  constraint test_bot_shared_content_length check (char_length(content) between 1 and 50000),
  constraint test_bot_shared_expiration check (expires_at <= created_at + interval '30 days')
);
create index if not exists test_bot_shared_session_idx on public.test_bot_shared_responses(session_id, created_at desc);
create index if not exists test_bot_shared_expiry_idx on public.test_bot_shared_responses(expires_at) where revoked_at is null;
alter table public.test_bot_shared_responses enable row level security;
revoke all on public.test_bot_shared_responses from anon, authenticated;
grant all on public.test_bot_shared_responses to service_role;
