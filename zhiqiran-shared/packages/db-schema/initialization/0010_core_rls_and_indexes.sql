create index if not exists idx_resource_attachments_owner
  on public.resource_attachments (biz_module, owner_type, owner_id, sort_index asc);

create index if not exists idx_export_products_owner
  on public.export_products (biz_module, owner_type, owner_id, created_at desc);

create index if not exists idx_export_products_owner_user
  on public.export_products (owner_user_id, created_at desc);

create index if not exists idx_export_products_legacy_project
  on public.export_products (project_id, type, created_at desc);

create index if not exists idx_credit_transactions_user_created_at
  on public.credit_transactions (user_id, created_at desc);

create index if not exists idx_audit_logs_actor_created_at
  on public.audit_logs (actor_user_id, created_at desc);

create index if not exists idx_background_jobs_status_priority
  on public.background_jobs (status, priority asc, created_at asc);

alter table public.user_profiles enable row level security;
alter table public.file_assets enable row level security;
alter table public.resource_attachments enable row level security;
alter table public.export_products enable row level security;
alter table public.credit_accounts enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.background_jobs enable row level security;

drop policy if exists user_profiles_select_own on public.user_profiles;
create policy user_profiles_select_own on public.user_profiles
  for select using (public.current_actor_id() = id);

drop policy if exists user_profiles_modify_own on public.user_profiles;
create policy user_profiles_modify_own on public.user_profiles
  for all using (public.current_actor_id() = id)
  with check (public.current_actor_id() = id);

drop policy if exists file_assets_select_own on public.file_assets;
create policy file_assets_select_own on public.file_assets
  for select using (public.current_actor_id() = created_by_user_id);

drop policy if exists file_assets_modify_own on public.file_assets;
create policy file_assets_modify_own on public.file_assets
  for all using (public.current_actor_id() = created_by_user_id)
  with check (public.current_actor_id() = created_by_user_id);

drop policy if exists resource_attachments_select_own on public.resource_attachments;
create policy resource_attachments_select_own on public.resource_attachments
  for select using (public.current_actor_id() = created_by_user_id);

drop policy if exists resource_attachments_modify_own on public.resource_attachments;
create policy resource_attachments_modify_own on public.resource_attachments
  for all using (public.current_actor_id() = created_by_user_id)
  with check (public.current_actor_id() = created_by_user_id);

drop policy if exists export_products_select_own on public.export_products;
create policy export_products_select_own on public.export_products
  for select using (public.current_actor_id() = owner_user_id);

drop policy if exists export_products_modify_own on public.export_products;
create policy export_products_modify_own on public.export_products
  for all using (public.current_actor_id() = owner_user_id)
  with check (public.current_actor_id() = owner_user_id);

drop policy if exists credit_accounts_select_own on public.credit_accounts;
create policy credit_accounts_select_own on public.credit_accounts
  for select using (public.current_actor_id() = user_id);

drop policy if exists credit_accounts_modify_own on public.credit_accounts;
create policy credit_accounts_modify_own on public.credit_accounts
  for all using (public.current_actor_id() = user_id)
  with check (public.current_actor_id() = user_id);

drop policy if exists credit_transactions_select_own on public.credit_transactions;
create policy credit_transactions_select_own on public.credit_transactions
  for select using (public.current_actor_id() = user_id);

drop policy if exists background_jobs_select_own on public.background_jobs;
create policy background_jobs_select_own on public.background_jobs
  for select using (public.current_actor_id() = owner_user_id);

drop policy if exists background_jobs_modify_own on public.background_jobs;
create policy background_jobs_modify_own on public.background_jobs
  for all using (public.current_actor_id() = owner_user_id)
  with check (public.current_actor_id() = owner_user_id);
