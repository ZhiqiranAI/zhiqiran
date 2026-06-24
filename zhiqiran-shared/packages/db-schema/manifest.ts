export const SHARED_SCHEMA_NAMESPACE = "@zhiqiran/db-schema";

export const SHARED_SCHEMA_TABLES = [
  "public.user_profiles",
  "public.credit_accounts",
  "public.credit_transactions",
  "public.file_assets",
  "public.resource_attachments",
  "public.audit_logs",
  "public.ai_command_idempotency_keys",
  "public.background_jobs",
  "public.export_products",
] as const;

export const SHARED_SCHEMA_RLS_TARGETS = [
  "user_profiles:self",
  "credit_accounts:self",
  "credit_transactions:self-read",
  "file_assets:creator",
  "resource_attachments:creator",
  "export_products:owner",
  "background_jobs:owner",
] as const;

export const SHARED_DB_ENV_KEYS = [
  "DATABASE_URL",
  "DIRECT_DATABASE_URL",
  "CLOUDBASE_PG_POOL_MAX",
  "CLOUDBASE_PG_IDLE_TIMEOUT_MS",
  "CLOUDBASE_PG_CONNECT_TIMEOUT_MS",
  "CLOUDBASE_PG_QUERY_TIMEOUT_MS",
  "CLOUDBASE_PG_PREPARE",
] as const;
