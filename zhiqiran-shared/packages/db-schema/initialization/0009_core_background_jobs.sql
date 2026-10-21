create table if not exists public.background_jobs (
  id uuid primary key default gen_random_uuid(),
  biz_module text not null,
  queue_name text not null,
  job_type text not null,
  owner_type text,
  owner_id uuid,
  owner_user_id uuid references public.user_profiles(id) on delete set null,
  status text not null default 'queued',
  priority integer not null default 100,
  payload jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  error_message text,
  scheduled_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_background_jobs_updated_at on public.background_jobs;
create trigger set_background_jobs_updated_at
before update on public.background_jobs
for each row
execute function public.set_updated_at();
