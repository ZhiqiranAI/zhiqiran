create table if not exists public.zhiqishu_validation_reports (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null default 'response',
  owner_id uuid not null,
  response_id uuid not null references public.zhiqishu_responses(id) on delete cascade,
  session_id uuid not null references public.zhiqishu_sessions(id) on delete cascade,
  score text not null default 'pass',
  summary text not null default '',
  checks jsonb not null default '[]'::jsonb,
  mistakes jsonb not null default '[]'::jsonb,
  quality_rules jsonb not null default '[]'::jsonb,
  degraded_reason text,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_zhiqishu_validation_reports_response
  on public.zhiqishu_validation_reports (response_id);

create index if not exists idx_zhiqishu_validation_reports_owner_created_at
  on public.zhiqishu_validation_reports (owner_type, owner_id, created_at desc);
