create table if not exists public.platform_cloudbase_pg_sdk_checks (
  id uuid primary key,
  label text not null,
  status text not null check (status in ('pending', 'verified', 'failed', 'archived')),
  payload jsonb not null default '{}'::jsonb,
  source text not null default 'cloudbase_js_sdk',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists platform_cloudbase_pg_sdk_checks_status_idx
  on public.platform_cloudbase_pg_sdk_checks (status);

create index if not exists platform_cloudbase_pg_sdk_checks_created_at_idx
  on public.platform_cloudbase_pg_sdk_checks (created_at desc);
