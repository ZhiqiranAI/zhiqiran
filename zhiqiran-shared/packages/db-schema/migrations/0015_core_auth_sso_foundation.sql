create table if not exists public.auth_accounts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid,
  username text not null,
  phone text,
  email text,
  display_name text not null default '',
  register_source text not null default 'manual',
  status text not null default 'pending_register',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint auth_accounts_username_unique unique (username),
  constraint auth_accounts_phone_unique unique (phone),
  constraint auth_accounts_register_source_check
    check (register_source in ('manual', 'wechat')),
  constraint auth_accounts_status_check
    check (status in ('active', 'locked', 'disabled', 'pending_register')),
  constraint auth_accounts_profile_fk
    foreign key (profile_id) references public.user_profiles(id) on delete set null
);

drop trigger if exists set_auth_accounts_updated_at on public.auth_accounts;
create trigger set_auth_accounts_updated_at
before update on public.auth_accounts
for each row
execute function public.set_updated_at();

create table if not exists public.auth_password_credentials (
  account_id uuid primary key references public.auth_accounts(id) on delete cascade,
  password_hash text not null,
  password_algo text not null,
  password_set_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_auth_password_credentials_updated_at on public.auth_password_credentials;
create trigger set_auth_password_credentials_updated_at
before update on public.auth_password_credentials
for each row
execute function public.set_updated_at();

create table if not exists public.auth_wechat_identities (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.auth_accounts(id) on delete cascade,
  union_id text not null,
  open_id text,
  nickname text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint auth_wechat_identities_union_id_unique unique (union_id)
);

drop trigger if exists set_auth_wechat_identities_updated_at on public.auth_wechat_identities;
create trigger set_auth_wechat_identities_updated_at
before update on public.auth_wechat_identities
for each row
execute function public.set_updated_at();

create table if not exists public.auth_verification_challenges (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  target text not null,
  purpose text not null,
  code_hash text not null,
  status text not null default 'pending',
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  expires_at timestamptz not null,
  verified_at timestamptz,
  consumed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint auth_verification_challenges_channel_check
    check (channel in ('sms')),
  constraint auth_verification_challenges_purpose_check
    check (purpose in ('register', 'login', 'bind_phone', 'reset_password')),
  constraint auth_verification_challenges_status_check
    check (status in ('pending', 'verified', 'expired', 'consumed', 'revoked'))
);

create index if not exists idx_auth_verification_challenges_target_status
  on public.auth_verification_challenges (target, purpose, status, created_at desc);

drop trigger if exists set_auth_verification_challenges_updated_at on public.auth_verification_challenges;
create trigger set_auth_verification_challenges_updated_at
before update on public.auth_verification_challenges
for each row
execute function public.set_updated_at();

create table if not exists public.sso_oauth_clients (
  client_id text primary key,
  client_secret_hash text,
  display_name text not null,
  redirect_uris text[] not null default '{}'::text[],
  allowed_scopes text[] not null default '{openid,profile,email,offline_access}'::text[],
  first_party boolean not null default true,
  access_token_ttl_seconds integer not null default 900,
  refresh_token_ttl_seconds integer not null default 2592000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_sso_oauth_clients_updated_at on public.sso_oauth_clients;
create trigger set_sso_oauth_clients_updated_at
before update on public.sso_oauth_clients
for each row
execute function public.set_updated_at();

create table if not exists public.sso_authorization_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  client_id text not null references public.sso_oauth_clients(client_id) on delete cascade,
  account_id uuid not null references public.auth_accounts(id) on delete cascade,
  redirect_uri text not null,
  scope text not null default 'openid profile',
  nonce text,
  code_challenge text,
  code_challenge_method text,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint sso_authorization_codes_code_challenge_method_check
    check (code_challenge_method in ('S256') or code_challenge_method is null)
);

create index if not exists idx_sso_authorization_codes_client_expires
  on public.sso_authorization_codes (client_id, expires_at desc);

create table if not exists public.sso_refresh_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  client_id text not null references public.sso_oauth_clients(client_id) on delete cascade,
  account_id uuid not null references public.auth_accounts(id) on delete cascade,
  session_id text,
  scope text not null default 'openid profile',
  expires_at timestamptz not null,
  rotated_from_token_id uuid references public.sso_refresh_tokens(id) on delete set null,
  revoked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sso_refresh_tokens_client_expires
  on public.sso_refresh_tokens (client_id, expires_at desc);

drop trigger if exists set_sso_refresh_tokens_updated_at on public.sso_refresh_tokens;
create trigger set_sso_refresh_tokens_updated_at
before update on public.sso_refresh_tokens
for each row
execute function public.set_updated_at();
