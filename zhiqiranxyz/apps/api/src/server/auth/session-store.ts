import { randomUUID } from "node:crypto";

import type { AppAuthSession, AppUserRole } from "@/lib/contracts/auth";
import { getAppEnv } from "@/server/core/env";

async function loadRelationalServer() {
  return import("@zhiqiran/platform/relational-server");
}

interface AuthGatewaySessionRow {
  session_id: string;
  user_id: string;
  username: string | null;
  email: string | null;
  role: AppUserRole | null;
  display_name: string;
  auth_provider: string;
  is_admin: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
  last_seen_at: string;
  revoked_at: string | null;
  metadata: Record<string, unknown> | null;
}

interface SessionListFilter {
  readonly userId?: string | null;
  readonly includeRevoked?: boolean;
  readonly limit?: number;
}

export interface StoredAuthSession extends AppAuthSession {
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  metadata: Record<string, unknown>;
}

function mapStoredSession(row: AuthGatewaySessionRow): StoredAuthSession {
  return {
    sessionId: row.session_id,
    authenticated: !row.revoked_at && new Date(row.expires_at).getTime() > Date.now(),
    userId: row.user_id,
    username: row.username,
    phone: null,
    email: row.email,
    role: row.role,
    displayName: row.display_name,
    expiresAt: row.expires_at,
    authProvider: row.auth_provider,
    isAdmin: row.is_admin,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastSeenAt: row.last_seen_at,
    revokedAt: row.revoked_at,
    metadata: row.metadata ?? {},
  };
}

function isExpired(expiresAt: string) {
  return new Date(expiresAt).getTime() <= Date.now();
}

export async function createStoredSession(input: {
  userId: string;
  username: string;
  email?: string | null;
  role: AppUserRole;
  displayName: string;
  authProvider?: string | null;
  isAdmin?: boolean;
  ttlSeconds?: number;
  metadata?: Record<string, unknown>;
}) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const env = getAppEnv();
  const expiresAt = new Date(
    Date.now() + (input.ttlSeconds ?? env.AUTH_SESSION_TTL_SECONDS) * 1000,
  ).toISOString();

  const result = await client
    .from<AuthGatewaySessionRow>("auth_gateway_sessions")
    .insert({
      session_id: randomUUID(),
      user_id: input.userId,
      username: input.username,
      email: input.email ?? null,
      role: input.role,
      display_name: input.displayName,
      auth_provider: input.authProvider ?? env.AUTH_PROVIDER,
      is_admin: Boolean(input.isAdmin || input.role === "admin"),
      expires_at: expiresAt,
      metadata: input.metadata ?? {},
    })
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "insert",
    table: "auth_gateway_sessions",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  if (!row) {
    throw new Error("创建统一认证会话失败。");
  }

  return mapStoredSession(row);
}

export async function readStoredSession(sessionId: string) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const result = await client
    .from<AuthGatewaySessionRow>("auth_gateway_sessions")
    .select("*")
    .eq("session_id", sessionId)
    .limit(1);
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_gateway_sessions",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  if (!row) {
    return null;
  }

  if (row.revoked_at || isExpired(row.expires_at)) {
    return null;
  }

  return mapStoredSession(row);
}

export async function refreshStoredSession(sessionId: string, ttlSeconds?: number) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const current = await readStoredSession(sessionId);
  if (!current) {
    return null;
  }

  const client = getPlatformRelationalServerClient();
  const env = getAppEnv();
  const expiresAt = new Date(
    Date.now() + (ttlSeconds ?? env.AUTH_SESSION_TTL_SECONDS) * 1000,
  ).toISOString();

  const result = await client
    .from<AuthGatewaySessionRow>("auth_gateway_sessions")
    .update({
      expires_at: expiresAt,
      last_seen_at: new Date().toISOString(),
      revoked_at: null,
    })
    .eq("session_id", sessionId)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "auth_gateway_sessions",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapStoredSession(row) : null;
}

export async function revokeStoredSession(sessionId: string) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const result = await client
    .from<AuthGatewaySessionRow>("auth_gateway_sessions")
    .update({
      revoked_at: new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
    })
    .eq("session_id", sessionId)
    .select("*");
  assertRelationalOperationResult(result, {
    operation: "update",
    table: "auth_gateway_sessions",
  });

  const row = Array.isArray(result.data) ? result.data[0] : null;
  return row ? mapStoredSession(row) : null;
}

export async function revokeStoredSessionsByUserId(userId: string) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  const activeResult = await client
    .from<AuthGatewaySessionRow>("auth_gateway_sessions")
    .select("*")
    .eq("user_id", userId);
  assertRelationalOperationResult(activeResult, {
    operation: "select",
    table: "auth_gateway_sessions",
  });

  const rows = Array.isArray(activeResult.data) ? activeResult.data : [];
  await Promise.all(
    rows
      .filter((row) => !row.revoked_at)
      .map((row) => revokeStoredSession(row.session_id)),
  );
}

export async function listStoredSessions(filter: SessionListFilter = {}) {
  const {
    assertRelationalOperationResult,
    getPlatformRelationalServerClient,
  } = await loadRelationalServer();
  const client = getPlatformRelationalServerClient();
  let query = client
    .from<AuthGatewaySessionRow>("auth_gateway_sessions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(filter.limit ?? 50);

  if (filter.userId) {
    query = query.eq("user_id", filter.userId);
  }

  const result = await query;
  assertRelationalOperationResult(result, {
    operation: "select",
    table: "auth_gateway_sessions",
  });

  const rows = (Array.isArray(result.data) ? result.data : []).filter((row) =>
    filter.includeRevoked ? true : !row.revoked_at,
  );
  return rows.map(mapStoredSession);
}
