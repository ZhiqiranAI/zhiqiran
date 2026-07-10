import "server-only";

import { getSql } from "../client";

export type AuthGatewayUserRole = "student" | "parent" | "teacher" | "admin";

export interface AuthGatewaySessionRecord {
  sessionId: string;
  userId: string;
  username: string | null;
  email: string | null;
  role: AuthGatewayUserRole | null;
  displayName: string;
  authProvider: string;
  isAdmin: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  idToken: string | null;
  tokenType: string | null;
  scope: string | null;
  upstreamSubject: string | null;
  upstreamSessionId: string | null;
  expiresAt: string;
  refreshExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  metadata: Record<string, unknown>;
}

interface AuthGatewaySessionRow {
  session_id: string;
  user_id: string;
  username: string | null;
  email: string | null;
  role: AuthGatewayUserRole | null;
  display_name: string;
  auth_provider: string;
  is_admin: boolean;
  access_token: string | null;
  refresh_token: string | null;
  id_token: string | null;
  token_type: string | null;
  scope: string | null;
  upstream_subject: string | null;
  upstream_session_id: string | null;
  expires_at: string;
  refresh_expires_at: string | null;
  created_at: string;
  updated_at: string;
  last_seen_at: string;
  revoked_at: string | null;
  metadata: Record<string, unknown> | null;
}

function toMetadata(value: Record<string, unknown> | null | undefined) {
  return value ?? {};
}

function mapSession(row: AuthGatewaySessionRow): AuthGatewaySessionRecord {
  return {
    sessionId: row.session_id,
    userId: row.user_id,
    username: row.username,
    email: row.email,
    role: row.role,
    displayName: row.display_name,
    authProvider: row.auth_provider,
    isAdmin: row.is_admin,
    accessToken: row.access_token,
    refreshToken: row.refresh_token,
    idToken: row.id_token,
    tokenType: row.token_type,
    scope: row.scope,
    upstreamSubject: row.upstream_subject,
    upstreamSessionId: row.upstream_session_id,
    expiresAt: row.expires_at,
    refreshExpiresAt: row.refresh_expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastSeenAt: row.last_seen_at,
    revokedAt: row.revoked_at,
    metadata: toMetadata(row.metadata),
  };
}

export async function createAuthGatewaySession(input: {
  sessionId: string;
  userId: string;
  username?: string | null;
  email?: string | null;
  role?: AuthGatewayUserRole | null;
  displayName: string;
  authProvider: string;
  isAdmin?: boolean;
  accessToken?: string | null;
  refreshToken?: string | null;
  idToken?: string | null;
  tokenType?: string | null;
  scope?: string | null;
  upstreamSubject?: string | null;
  upstreamSessionId?: string | null;
  expiresAt: string;
  refreshExpiresAt?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<AuthGatewaySessionRow[]>`
    insert into public.auth_gateway_sessions (
      session_id,
      user_id,
      username,
      email,
      role,
      display_name,
      auth_provider,
      is_admin,
      access_token,
      refresh_token,
      id_token,
      token_type,
      scope,
      upstream_subject,
      upstream_session_id,
      expires_at,
      refresh_expires_at,
      metadata
    )
    values (
      ${input.sessionId}::uuid,
      ${input.userId}::uuid,
      ${input.username ?? null},
      ${input.email ?? null},
      ${input.role ?? null},
      ${input.displayName},
      ${input.authProvider},
      ${Boolean(input.isAdmin || input.role === "admin")},
      ${input.accessToken ?? null},
      ${input.refreshToken ?? null},
      ${input.idToken ?? null},
      ${input.tokenType ?? null},
      ${input.scope ?? null},
      ${input.upstreamSubject ?? null},
      ${input.upstreamSessionId ?? null},
      ${input.expiresAt}::timestamptz,
      ${input.refreshExpiresAt ?? null}::timestamptz,
      ${JSON.stringify(input.metadata ?? {})}::jsonb
    )
    returning
      session_id,
      user_id,
      username,
      email,
      role,
      display_name,
      auth_provider,
      is_admin,
      access_token,
      refresh_token,
      id_token,
      token_type,
      scope,
      upstream_subject,
      upstream_session_id,
      expires_at,
      refresh_expires_at,
      created_at,
      updated_at,
      last_seen_at,
      revoked_at,
      metadata
  `;

  return mapSession(row);
}

export async function getAuthGatewaySessionById(sessionId: string) {
  const sql = getSql();
  const [row] = await sql<AuthGatewaySessionRow[]>`
    select
      session_id,
      user_id,
      username,
      email,
      role,
      display_name,
      auth_provider,
      is_admin,
      access_token,
      refresh_token,
      id_token,
      token_type,
      scope,
      upstream_subject,
      upstream_session_id,
      expires_at,
      refresh_expires_at,
      created_at,
      updated_at,
      last_seen_at,
      revoked_at,
      metadata
    from public.auth_gateway_sessions
    where session_id = ${sessionId}::uuid
    limit 1
  `;

  return row ? mapSession(row) : null;
}

export async function updateAuthGatewaySession(input: {
  sessionId: string;
  username?: string | null;
  email?: string | null;
  role?: AuthGatewayUserRole | null;
  displayName?: string | null;
  authProvider?: string | null;
  isAdmin?: boolean;
  accessToken?: string | null;
  refreshToken?: string | null;
  idToken?: string | null;
  tokenType?: string | null;
  scope?: string | null;
  upstreamSubject?: string | null;
  upstreamSessionId?: string | null;
  expiresAt: string;
  refreshExpiresAt?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const sql = getSql();
  const [row] = await sql<AuthGatewaySessionRow[]>`
    update public.auth_gateway_sessions
    set
      username = coalesce(${input.username ?? null}, username),
      email = coalesce(${input.email ?? null}, email),
      role = coalesce(${input.role ?? null}, role),
      display_name = coalesce(${input.displayName ?? null}, display_name),
      auth_provider = coalesce(${input.authProvider ?? null}, auth_provider),
      is_admin = ${Boolean(input.isAdmin)},
      access_token = coalesce(${input.accessToken ?? null}, access_token),
      refresh_token = coalesce(${input.refreshToken ?? null}, refresh_token),
      id_token = coalesce(${input.idToken ?? null}, id_token),
      token_type = coalesce(${input.tokenType ?? null}, token_type),
      scope = coalesce(${input.scope ?? null}, scope),
      upstream_subject = coalesce(${input.upstreamSubject ?? null}, upstream_subject),
      upstream_session_id = coalesce(${input.upstreamSessionId ?? null}, upstream_session_id),
      expires_at = ${input.expiresAt}::timestamptz,
      refresh_expires_at = coalesce(${input.refreshExpiresAt ?? null}::timestamptz, refresh_expires_at),
      last_seen_at = now(),
      revoked_at = null,
      metadata = ${JSON.stringify(input.metadata ?? {})}::jsonb
    where session_id = ${input.sessionId}::uuid
    returning
      session_id,
      user_id,
      username,
      email,
      role,
      display_name,
      auth_provider,
      is_admin,
      access_token,
      refresh_token,
      id_token,
      token_type,
      scope,
      upstream_subject,
      upstream_session_id,
      expires_at,
      refresh_expires_at,
      created_at,
      updated_at,
      last_seen_at,
      revoked_at,
      metadata
  `;

  return row ? mapSession(row) : null;
}

export async function touchAuthGatewaySession(sessionId: string) {
  const sql = getSql();
  const [row] = await sql<AuthGatewaySessionRow[]>`
    update public.auth_gateway_sessions
    set
      last_seen_at = now()
    where session_id = ${sessionId}::uuid
      and revoked_at is null
    returning
      session_id,
      user_id,
      username,
      email,
      role,
      display_name,
      auth_provider,
      is_admin,
      access_token,
      refresh_token,
      id_token,
      token_type,
      scope,
      upstream_subject,
      upstream_session_id,
      expires_at,
      refresh_expires_at,
      created_at,
      updated_at,
      last_seen_at,
      revoked_at,
      metadata
  `;

  return row ? mapSession(row) : null;
}

export async function revokeAuthGatewaySession(sessionId: string) {
  const sql = getSql();
  const [row] = await sql<AuthGatewaySessionRow[]>`
    update public.auth_gateway_sessions
    set
      revoked_at = now(),
      last_seen_at = now()
    where session_id = ${sessionId}::uuid
    returning
      session_id,
      user_id,
      username,
      email,
      role,
      display_name,
      auth_provider,
      is_admin,
      access_token,
      refresh_token,
      id_token,
      token_type,
      scope,
      upstream_subject,
      upstream_session_id,
      expires_at,
      refresh_expires_at,
      created_at,
      updated_at,
      last_seen_at,
      revoked_at,
      metadata
  `;

  return row ? mapSession(row) : null;
}
