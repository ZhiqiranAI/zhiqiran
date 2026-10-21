create table if not exists public.auth_gateway_sessions (
  session_id uuid primary key,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  username text,
  email text,
  role text,
  display_name text not null default '',
  auth_provider text not null default 'zhiqiran_sso',
  is_admin boolean not null default false,
  access_token text,
  refresh_token text,
  id_token text,
  token_type text,
  scope text,
  upstream_subject text,
  upstream_session_id text,
  expires_at timestamptz not null,
  refresh_expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint auth_gateway_sessions_role_check
    check (
      role is null
      or role in ('student', 'parent', 'teacher', 'admin')
    )
);

create index if not exists idx_auth_gateway_sessions_user_id
  on public.auth_gateway_sessions (user_id, created_at desc);

create index if not exists idx_auth_gateway_sessions_active
  on public.auth_gateway_sessions (revoked_at, expires_at);

create index if not exists idx_auth_gateway_sessions_upstream_session_id
  on public.auth_gateway_sessions (upstream_session_id)
  where upstream_session_id is not null;

drop trigger if exists set_auth_gateway_sessions_updated_at on public.auth_gateway_sessions;
create trigger set_auth_gateway_sessions_updated_at
before update on public.auth_gateway_sessions
for each row
execute function public.set_updated_at();
