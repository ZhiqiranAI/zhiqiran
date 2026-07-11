import "server-only";

import {
  assertRelationalOperationResult,
  getPlatformRelationalServerClient,
} from "@zhiqiran/platform/relational-server";
import type { PlatformRelationalClient } from "@zhiqiran/platform/relational-types";
import type {
  AuthAccount,
  AuthPasswordCredential,
  AuthVerificationChallenge,
  AuthWechatIdentity,
  SsoAuthorizationCodeRecord,
  SsoOAuthClient,
  SsoRefreshTokenRecord,
} from "@zhiqiran/types/auth-sso";

interface AuthAccountRow {
  id: string;
  profile_id: string | null;
  username: string;
  phone: string | null;
  email: string | null;
  display_name: string;
  register_source: "manual" | "wechat";
  status: "active" | "locked" | "disabled" | "pending_register";
  created_at: string;
  updated_at: string;
}

interface AuthPasswordCredentialRow {
  account_id: string;
  password_hash: string;
  password_algo: string;
  password_set_at: string;
  created_at: string;
  updated_at: string;
}

interface AuthWechatIdentityRow {
  id: string;
  account_id: string;
  union_id: string;
  open_id: string | null;
  nickname: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

interface AuthVerificationChallengeRow {
  id: string;
  channel: "sms";
  target: string;
  purpose: "register" | "login" | "bind_phone" | "reset_password";
  code_hash: string;
  status: "pending" | "verified" | "expired" | "consumed" | "revoked";
  attempts: number;
  max_attempts: number;
  expires_at: string;
  verified_at: string | null;
  consumed_at: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

interface SsoOAuthClientRow {
  client_id: string;
  client_secret_hash: string | null;
  display_name: string;
  redirect_uris: string[];
  allowed_scopes: string[];
  first_party: boolean;
  access_token_ttl_seconds: number;
  refresh_token_ttl_seconds: number;
  created_at: string;
  updated_at: string;
}

interface SsoAuthorizationCodeRow {
  id: string;
  code_hash: string;
  client_id: string;
  account_id: string;
  redirect_uri: string;
  scope: string;
  nonce: string | null;
  code_challenge: string | null;
  code_challenge_method: string | null;
  expires_at: string;
  consumed_at: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface SsoRefreshTokenRow {
  id: string;
  token_hash: string;
  client_id: string;
  account_id: string;
  session_id: string | null;
  scope: string;
  expires_at: string;
  rotated_from_token_id: string | null;
  revoked_at: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

function toMetadata(value: Record<string, unknown> | null | undefined) {
  return value ?? {};
}

function getClient(client?: PlatformRelationalClient) {
  return client ?? getPlatformRelationalServerClient();
}

function takeSingleRow<T>(rows: T[] | null | undefined, message: string) {
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) {
    throw new Error(message);
  }

  return row;
}

function mapAuthAccount(row: AuthAccountRow): AuthAccount {
  return {
    id: row.id,
    profileId: row.profile_id,
    username: row.username,
    phone: row.phone,
    email: row.email,
    displayName: row.display_name,
    registerSource: row.register_source,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPasswordCredential(
  row: AuthPasswordCredentialRow,
): AuthPasswordCredential {
  return {
    accountId: row.account_id,
    passwordHash: row.password_hash,
    passwordAlgo: row.password_algo,
    passwordSetAt: row.password_set_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapWechatIdentity(row: AuthWechatIdentityRow): AuthWechatIdentity {
  return {
    id: row.id,
    accountId: row.account_id,
    unionId: row.union_id,
    openId: row.open_id,
    nickname: row.nickname,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapVerificationChallenge(
  row: AuthVerificationChallengeRow,
): AuthVerificationChallenge {
  return {
    id: row.id,
    channel: row.channel,
    target: row.target,
    purpose: row.purpose,
    codeHash: row.code_hash,
    status: row.status,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    expiresAt: row.expires_at,
    verifiedAt: row.verified_at,
    consumedAt: row.consumed_at,
    metadata: toMetadata(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOAuthClient(row: SsoOAuthClientRow): SsoOAuthClient {
  return {
    clientId: row.client_id,
    clientSecretHash: row.client_secret_hash,
    displayName: row.display_name,
    redirectUris: row.redirect_uris,
    allowedScopes: row.allowed_scopes,
    firstParty: row.first_party,
    accessTokenTtlSeconds: row.access_token_ttl_seconds,
    refreshTokenTtlSeconds: row.refresh_token_ttl_seconds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAuthorizationCode(
  row: SsoAuthorizationCodeRow,
): SsoAuthorizationCodeRecord {
  return {
    id: row.id,
    codeHash: row.code_hash,
    clientId: row.client_id,
    accountId: row.account_id,
    redirectUri: row.redirect_uri,
    scope: row.scope,
    nonce: row.nonce,
    codeChallenge: row.code_challenge,
    codeChallengeMethod: row.code_challenge_method,
    expiresAt: row.expires_at,
    consumedAt: row.consumed_at,
    metadata: toMetadata(row.metadata),
    createdAt: row.created_at,
  };
}

function mapRefreshToken(row: SsoRefreshTokenRow): SsoRefreshTokenRecord {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    clientId: row.client_id,
    accountId: row.account_id,
    sessionId: row.session_id,
    scope: row.scope,
    expiresAt: row.expires_at,
    rotatedFromTokenId: row.rotated_from_token_id,
    revokedAt: row.revoked_at,
    metadata: toMetadata(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getAuthAccountByUsernameOrPhone(input: {
  username?: string | null;
  phone?: string | null;
}) {
  if (!input.username && !input.phone) {
    return null;
  }

  const client = getClient();

  if (input.username) {
    const result = await client
      .from<AuthAccountRow>("auth_accounts")
      .select("*")
      .eq("username", input.username)
      .limit(1);
    assertRelationalOperationResult(result, {
      operation: "select",
      table: "auth_accounts",
    });

    const row = Array.isArray(result.data) ? result.data[0] : null;
    if (row) {
      return mapAuthAccount(row);
    }
  }

  if (input.phone) {
    const result = await client
      .from<AuthAccountRow>("auth_accounts")
      .select("*")
      .eq("phone", input.phone)
      .limit(1);
    assertRelationalOperationResult(result, {
      operation: "select",
      table: "auth_accounts",
    });

    const row = Array.isArray(result.data) ? result.data[0] : null;
    if (row) {
      return mapAuthAccount(row);
    }
  }

  return null;
}

export async function getAuthAccountById(accountId: string) {
  const client = getClient();
  const result = await client
    .from<AuthAccountRow>("auth_accounts")
    .select("*")
    .eq("id", accountId)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_accounts",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapAuthAccount(row) : null;
}

export async function createAuthAccount(input: {
  username: string;
  phone?: string | null;
  email?: string | null;
  displayName: string;
  registerSource: AuthAccount["registerSource"];
  status?: AuthAccount["status"];
  profileId?: string | null;
}) {
  const client = getClient();
  const result = await client
    .from<AuthAccountRow>("auth_accounts")
    .insert({
      profile_id: input.profileId ?? null,
      username: input.username,
      phone: input.phone ?? null,
      email: input.email ?? null,
      display_name: input.displayName,
      register_source: input.registerSource,
      status: input.status ?? "active",
    })
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "auth_accounts",
  });
  const row = takeSingleRow(result.data, "创建统一认证账号失败。");
  return mapAuthAccount(row);
}

export async function upsertAuthPasswordCredential(input: {
  accountId: string;
  passwordHash: string;
  passwordAlgo: string;
}) {
  const client = getClient();
  const existing = await getAuthPasswordCredentialByAccountId(input.accountId);
  const now = new Date().toISOString();
  const result = existing
    ? await client
        .from<AuthPasswordCredentialRow>("auth_password_credentials")
        .update({
          password_hash: input.passwordHash,
          password_algo: input.passwordAlgo,
          password_set_at: now,
          updated_at: now,
        })
        .eq("account_id", input.accountId)
        .select("*")
    : await client
        .from<AuthPasswordCredentialRow>("auth_password_credentials")
        .insert({
          account_id: input.accountId,
          password_hash: input.passwordHash,
          password_algo: input.passwordAlgo,
          password_set_at: now,
        })
        .select("*");
  assertRelationalOperationResult(result, {
    operation: existing ? "update" : "insert",
    table: "auth_password_credentials",
  });
  const row = takeSingleRow(result.data, "写入密码凭据失败。");
  return mapPasswordCredential(row);
}

export async function getAuthPasswordCredentialByAccountId(accountId: string) {
  const client = getClient();
  const result = await client
    .from<AuthPasswordCredentialRow>("auth_password_credentials")
    .select("*")
    .eq("account_id", accountId)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_password_credentials",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapPasswordCredential(row) : null;
}

export async function upsertAuthWechatIdentity(input: {
  accountId: string;
  unionId: string;
  openId?: string | null;
  nickname?: string | null;
  avatarUrl?: string | null;
}) {
  const client = getClient();
  const existingResult = await client
    .from<AuthWechatIdentityRow>("auth_wechat_identities")
    .select("*")
    .eq("union_id", input.unionId)
    .limit(1);
  assertRelationalOperationResult(existingResult, {
    operation: "select",
    table: "auth_wechat_identities",
  });
  const existing = Array.isArray(existingResult.data)
    ? existingResult.data[0]
    : null;
  const now = new Date().toISOString();
  const result = existing
    ? await client
        .from<AuthWechatIdentityRow>("auth_wechat_identities")
        .update({
          account_id: input.accountId,
          open_id: input.openId ?? null,
          nickname: input.nickname ?? null,
          avatar_url: input.avatarUrl ?? null,
          updated_at: now,
        })
        .eq("id", existing.id)
        .select("*")
    : await client
        .from<AuthWechatIdentityRow>("auth_wechat_identities")
        .insert({
          account_id: input.accountId,
          union_id: input.unionId,
          open_id: input.openId ?? null,
          nickname: input.nickname ?? null,
          avatar_url: input.avatarUrl ?? null,
        })
        .select("*");
  assertRelationalOperationResult(result, {
    operation: existing ? "update" : "insert",
    table: "auth_wechat_identities",
  });
  const row = takeSingleRow(result.data, "写入微信身份失败。");
  return mapWechatIdentity(row);
}

export async function createVerificationChallenge(input: {
  channel: AuthVerificationChallenge["channel"];
  target: string;
  purpose: AuthVerificationChallenge["purpose"];
  codeHash: string;
  expiresAt: string;
  maxAttempts?: number;
  metadata?: Record<string, unknown>;
}) {
  const client = getClient();
  const result = await client
    .from<AuthVerificationChallengeRow>("auth_verification_challenges")
    .insert({
      channel: input.channel,
      target: input.target,
      purpose: input.purpose,
      code_hash: input.codeHash,
      status: "pending",
      attempts: 0,
      max_attempts: input.maxAttempts ?? 5,
      expires_at: input.expiresAt,
      metadata: input.metadata ?? {},
    })
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "auth_verification_challenges",
  });
  const row = takeSingleRow(result.data, "创建验证码事务失败。");
  return mapVerificationChallenge(row);
}

export async function getLatestPendingVerificationChallenge(input: {
  channel: AuthVerificationChallenge["channel"];
  target: string;
  purpose: AuthVerificationChallenge["purpose"];
}) {
  const client = getClient();
  const result = await client
    .from<AuthVerificationChallengeRow>("auth_verification_challenges")
    .select("*")
    .eq("channel", input.channel)
    .eq("target", input.target)
    .eq("purpose", input.purpose)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_verification_challenges",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapVerificationChallenge(row) : null;
}

export async function getVerificationChallengeById(id: string) {
  const client = getClient();
  const result = await client
    .from<AuthVerificationChallengeRow>("auth_verification_challenges")
    .select("*")
    .eq("id", id)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_verification_challenges",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapVerificationChallenge(row) : null;
}

export async function incrementVerificationChallengeAttempt(id: string) {
  const current = await getVerificationChallengeById(id);
  if (!current) {
    return null;
  }

  const attempts = current.attempts + 1;
  const status =
    attempts >= current.maxAttempts ? "revoked" : current.status;
  const client = getClient();
  const result = await client
    .from<AuthVerificationChallengeRow>("auth_verification_challenges")
    .update({
      attempts,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "auth_verification_challenges",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapVerificationChallenge(row) : null;
}

export async function markVerificationChallengeVerified(id: string) {
  const client = getClient();
  const now = new Date().toISOString();
  const result = await client
    .from<AuthVerificationChallengeRow>("auth_verification_challenges")
    .update({
      status: "verified",
      verified_at: now,
      updated_at: now,
    })
    .eq("id", id)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "auth_verification_challenges",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapVerificationChallenge(row) : null;
}

export async function markVerificationChallengeConsumed(id: string) {
  const client = getClient();
  const now = new Date().toISOString();
  const result = await client
    .from<AuthVerificationChallengeRow>("auth_verification_challenges")
    .update({
      status: "consumed",
      consumed_at: now,
      updated_at: now,
    })
    .eq("id", id)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "auth_verification_challenges",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapVerificationChallenge(row) : null;
}

export async function upsertSsoOAuthClient(input: {
  clientId: string;
  clientSecretHash?: string | null;
  displayName: string;
  redirectUris: string[];
  allowedScopes: string[];
  firstParty?: boolean;
  accessTokenTtlSeconds?: number;
  refreshTokenTtlSeconds?: number;
}) {
  const client = getClient();
  const existing = await getSsoOAuthClientByClientId(input.clientId);
  const result = existing
    ? await client
        .from<SsoOAuthClientRow>("sso_oauth_clients")
        .update({
          client_secret_hash: input.clientSecretHash ?? null,
          display_name: input.displayName,
          redirect_uris: input.redirectUris,
          allowed_scopes: input.allowedScopes,
          first_party: Boolean(input.firstParty ?? true),
          access_token_ttl_seconds: input.accessTokenTtlSeconds ?? 900,
          refresh_token_ttl_seconds: input.refreshTokenTtlSeconds ?? 2592000,
          updated_at: new Date().toISOString(),
        })
        .eq("client_id", input.clientId)
        .select("*")
    : await client
        .from<SsoOAuthClientRow>("sso_oauth_clients")
        .insert({
          client_id: input.clientId,
          client_secret_hash: input.clientSecretHash ?? null,
          display_name: input.displayName,
          redirect_uris: input.redirectUris,
          allowed_scopes: input.allowedScopes,
          first_party: Boolean(input.firstParty ?? true),
          access_token_ttl_seconds: input.accessTokenTtlSeconds ?? 900,
          refresh_token_ttl_seconds: input.refreshTokenTtlSeconds ?? 2592000,
        })
        .select("*");
  assertRelationalOperationResult(result, {
    operation: existing ? "update" : "insert",
    table: "sso_oauth_clients",
  });
  const row = takeSingleRow(result.data, "写入 OAuth 客户端失败。");
  return mapOAuthClient(row);
}

export async function getSsoOAuthClientByClientId(clientId: string) {
  const client = getClient();
  const result = await client
    .from<SsoOAuthClientRow>("sso_oauth_clients")
    .select("*")
    .eq("client_id", clientId)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "sso_oauth_clients",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapOAuthClient(row) : null;
}

export async function getSsoAuthorizationCodeByCodeHash(codeHash: string) {
  const client = getClient();
  const result = await client
    .from<SsoAuthorizationCodeRow>("sso_authorization_codes")
    .select("*")
    .eq("code_hash", codeHash)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "sso_authorization_codes",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapAuthorizationCode(row) : null;
}

export async function createSsoAuthorizationCode(input: {
  codeHash: string;
  clientId: string;
  accountId: string;
  redirectUri: string;
  scope: string;
  nonce?: string | null;
  codeChallenge?: string | null;
  codeChallengeMethod?: string | null;
  expiresAt: string;
  metadata?: Record<string, unknown>;
}) {
  const client = getClient();
  const result = await client
    .from<SsoAuthorizationCodeRow>("sso_authorization_codes")
    .insert({
      code_hash: input.codeHash,
      client_id: input.clientId,
      account_id: input.accountId,
      redirect_uri: input.redirectUri,
      scope: input.scope,
      nonce: input.nonce ?? null,
      code_challenge: input.codeChallenge ?? null,
      code_challenge_method: input.codeChallengeMethod ?? null,
      expires_at: input.expiresAt,
      metadata: input.metadata ?? {},
    })
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "sso_authorization_codes",
  });
  const row = takeSingleRow(result.data, "创建授权码记录失败。");
  return mapAuthorizationCode(row);
}

export async function consumeSsoAuthorizationCode(codeHash: string) {
  const existing = await getSsoAuthorizationCodeByCodeHash(codeHash);
  if (
    !existing ||
    existing.consumedAt ||
    new Date(existing.expiresAt).getTime() <= Date.now()
  ) {
    return null;
  }

  const client = getClient();
  const result = await client
    .from<SsoAuthorizationCodeRow>("sso_authorization_codes")
    .update({
      consumed_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "sso_authorization_codes",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapAuthorizationCode(row) : null;
}

export async function createSsoRefreshToken(input: {
  tokenHash: string;
  clientId: string;
  accountId: string;
  scope: string;
  expiresAt: string;
  sessionId?: string | null;
  rotatedFromTokenId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const client = getClient();
  const result = await client
    .from<SsoRefreshTokenRow>("sso_refresh_tokens")
    .insert({
      token_hash: input.tokenHash,
      client_id: input.clientId,
      account_id: input.accountId,
      session_id: input.sessionId ?? null,
      scope: input.scope,
      expires_at: input.expiresAt,
      rotated_from_token_id: input.rotatedFromTokenId ?? null,
      metadata: input.metadata ?? {},
    })
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "sso_refresh_tokens",
  });
  const row = takeSingleRow(result.data, "创建刷新令牌失败。");
  return mapRefreshToken(row);
}

export async function getSsoRefreshTokenByTokenHash(tokenHash: string) {
  const client = getClient();
  const result = await client
    .from<SsoRefreshTokenRow>("sso_refresh_tokens")
    .select("*")
    .eq("token_hash", tokenHash)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "sso_refresh_tokens",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapRefreshToken(row) : null;
}

export async function revokeSsoRefreshToken(tokenId: string) {
  const client = getClient();
  const now = new Date().toISOString();
  const result = await client
    .from<SsoRefreshTokenRow>("sso_refresh_tokens")
    .update({
      revoked_at: now,
      updated_at: now,
    })
    .eq("id", tokenId)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "sso_refresh_tokens",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapRefreshToken(row) : null;
}

export async function revokeSsoRefreshTokenByTokenHash(tokenHash: string) {
  const client = getClient();
  const now = new Date().toISOString();
  const result = await client
    .from<SsoRefreshTokenRow>("sso_refresh_tokens")
    .update({
      revoked_at: now,
      updated_at: now,
    })
    .eq("token_hash", tokenHash)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "sso_refresh_tokens",
  });
  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapRefreshToken(row) : null;
}
