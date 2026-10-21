create table if not exists public.resource_attachments (
  id uuid primary key default gen_random_uuid(),
  biz_module text not null,
  owner_type text not null,
  owner_id uuid not null,
  file_asset_id uuid not null references public.file_assets(id) on delete restrict,
  role text not null default 'primary',
  sort_index integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_by_user_id uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (biz_module, owner_type, owner_id, file_asset_id, role, sort_index)
);
