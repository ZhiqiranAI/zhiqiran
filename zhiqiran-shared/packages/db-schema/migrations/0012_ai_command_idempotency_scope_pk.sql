alter table public.ai_command_idempotency_keys
  drop constraint if exists ai_command_idempotency_keys_pkey;

alter table public.ai_command_idempotency_keys
  add constraint ai_command_idempotency_keys_pkey
    primary key (scope, idempotency_key);

create index if not exists idx_ai_command_idempotency_keys_scope_expires_at
  on public.ai_command_idempotency_keys (scope, expires_at);
