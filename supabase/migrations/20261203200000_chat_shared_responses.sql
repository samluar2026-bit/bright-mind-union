create table if not exists public.chat_shared_responses (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz,
  constraint chat_shared_content_length check (char_length(content) between 1 and 50000),
  constraint chat_shared_expiration check (expires_at <= created_at + interval '30 days')
);

create index if not exists chat_shared_created_by_idx
  on public.chat_shared_responses(created_by, created_at desc);
create index if not exists chat_shared_expiry_idx
  on public.chat_shared_responses(expires_at)
  where revoked_at is null;

alter table public.chat_shared_responses enable row level security;
revoke all on public.chat_shared_responses from anon, authenticated;
grant all on public.chat_shared_responses to service_role;
