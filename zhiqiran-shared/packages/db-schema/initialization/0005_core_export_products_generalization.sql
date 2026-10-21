create table if not exists public.export_products (
  id uuid primary key default gen_random_uuid(),
  biz_module text not null default 'readabook',
  owner_type text not null default 'project',
  owner_id uuid,
  owner_user_id uuid references public.user_profiles(id) on delete set null,
  project_id uuid,
  type text not null,
  subtype text,
  title text not null,
  content text,
  options jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  format text,
  file_url text,
  created_at timestamptz not null default now()
);
