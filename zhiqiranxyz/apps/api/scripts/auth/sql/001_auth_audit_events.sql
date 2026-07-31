create table if not exists public.auth_audit_events (
  id uuid primary key default gen_random_uuid(),
  request_id text not null,
  user_id uuid references public.user_profiles(id) on delete set null,
  biz_module text not null,
  action text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_audit_events_request_id
  on public.auth_audit_events (request_id);

create index if not exists idx_auth_audit_events_user_id_created_at
  on public.auth_audit_events (user_id, created_at desc);

create index if not exists idx_auth_audit_events_biz_module_action
  on public.auth_audit_events (biz_module, action, created_at desc);
