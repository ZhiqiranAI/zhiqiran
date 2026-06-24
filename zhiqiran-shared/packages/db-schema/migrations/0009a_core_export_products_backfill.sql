alter table if exists public.export_products
  add column if not exists biz_module text default 'readabook',
  add column if not exists owner_type text default 'project',
  add column if not exists owner_id uuid,
  add column if not exists owner_user_id uuid references auth.users(id) on delete set null,
  add column if not exists metadata jsonb default '{}'::jsonb;

update public.export_products
set
  biz_module = coalesce(biz_module, 'readabook'),
  owner_type = coalesce(owner_type, 'project'),
  owner_id = coalesce(owner_id, project_id),
  metadata = coalesce(metadata, '{}'::jsonb)
where
  biz_module is null
  or owner_type is null
  or owner_id is null
  or metadata is null;

alter table if exists public.export_products
  alter column biz_module set default 'readabook',
  alter column biz_module set not null,
  alter column owner_type set default 'project',
  alter column owner_type set not null,
  alter column metadata set default '{}'::jsonb,
  alter column metadata set not null;
