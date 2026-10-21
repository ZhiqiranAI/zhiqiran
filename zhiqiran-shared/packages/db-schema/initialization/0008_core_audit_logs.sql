create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  biz_module text not null,
  actor_user_id uuid references public.user_profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  severity text not null default 'info',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
