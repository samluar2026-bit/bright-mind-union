-- Storage for per-user Bright memory settings and saved memories.
create table if not exists public.user_memory_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists user_memories_user_created_idx
  on public.user_memories (user_id, created_at desc);

alter table public.user_memory_settings enable row level security;
alter table public.user_memories enable row level security;

drop policy if exists "Users can read their own memory settings" on public.user_memory_settings;
create policy "Users can read their own memory settings"
  on public.user_memory_settings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own memory settings" on public.user_memory_settings;
create policy "Users can insert their own memory settings"
  on public.user_memory_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own memory settings" on public.user_memory_settings;
create policy "Users can update their own memory settings"
  on public.user_memory_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can read their own memories" on public.user_memories;
create policy "Users can read their own memories"
  on public.user_memories for select
  using (auth.uid() = user_id);

drop policy if exists "Users can delete their own memories" on public.user_memories;
create policy "Users can delete their own memories"
  on public.user_memories for delete
  using (auth.uid() = user_id);
