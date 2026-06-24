create table if not exists public.ai_command_idempotency_keys (
  idempotency_key text primary key,
  scope text not null default 'default',
  expires_at timestamptz not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_command_idempotency_keys_expires_at
  on public.ai_command_idempotency_keys (expires_at);
