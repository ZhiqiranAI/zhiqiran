create table if not exists public.file_assets (
  id uuid primary key default gen_random_uuid(),
  sha256 text not null unique,
  storage_path text not null unique,
  original_filename text not null,
  mime_type text,
  file_ext text,
  file_size bigint not null,
  storage_provider text not null default 'cloudbase',
  parse_status text not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  created_by_user_id uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_file_assets_created_by_user_id
  on public.file_assets (created_by_user_id, created_at desc);
