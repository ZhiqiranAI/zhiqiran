export const SHARED_SCHEMA_NAMESPACE = "@zhiqiran/db-schema";

export const SHARED_SCHEMA_TABLES = [
  "public.user_profiles",
  "public.auth_accounts",
  "public.auth_password_credentials",
  "public.auth_wechat_identities",
  "public.auth_verification_challenges",
  "public.sso_oauth_clients",
  "public.sso_authorization_codes",
  "public.sso_refresh_tokens",
  "public.auth_gateway_sessions",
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
  "DB_PROVIDER",
  "DATABASE_URL",
  "DIRECT_DATABASE_URL",
  "DB_SSL_MODE",
  "DB_SSL_CA_FILE",
  "DB_POOL_MAX",
  "DB_IDLE_TIMEOUT_MS",
  "DB_CONNECT_TIMEOUT_MS",
  "DB_QUERY_TIMEOUT_MS",
  "DB_PREPARE",
] as const;
