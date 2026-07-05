create table if not exists public.platform_cloudbase_pg_sdk_checks (
  id uuid primary key default gen_random_uuid(),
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

drop trigger if exists set_platform_cloudbase_pg_sdk_checks_updated_at
  on public.platform_cloudbase_pg_sdk_checks;

create trigger set_platform_cloudbase_pg_sdk_checks_updated_at
before update on public.platform_cloudbase_pg_sdk_checks
for each row
execute function public.set_updated_at();
