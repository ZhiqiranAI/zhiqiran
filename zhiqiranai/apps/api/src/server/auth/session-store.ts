import type { AppAuthSession, AppUserRole } from "#/lib/contracts/auth";
import {
  createAuthGatewaySession,
  getAuthGatewaySessionById,
  revokeAuthGatewaySession,
  touchAuthGatewaySession,
  updateAuthGatewaySession,
} from "@zhiqiran/db/repositories/auth-gateway-sessions-repository";
import { hasDatabaseConfig } from "#/server/core/env";
import { AppError } from "#/server/core/errors";

export interface StoredAuthSession extends AppAuthSession {
  sessionId: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  refreshExpiresAt: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  idToken: string | null;
  tokenType: string | null;
  scope: string | null;
  upstreamSubject: string | null;
  upstreamSessionId: string | null;
  metadata: Record<string, unknown>;
}

function isExpired(expiresAt: string | null) {
  return !expiresAt || new Date(expiresAt).getTime() <= Date.now();
}

function ensurePersistentSessionStore() {
  if (!hasDatabaseConfig()) {
    throw new AppError({
      status: 503,
      code: "API_AUTH_SESSION_STORE_UNAVAILABLE",
      message: "统一认证会话存储未配置数据库连接。",
    });
  }
}

function mapStoredSession(
  row: Awaited<ReturnType<typeof getAuthGatewaySessionById>>,
) {
  if (!row) {
    return null;
  }

  return {
    sessionId: row.sessionId,
    authenticated: true,
    userId: row.userId,
    username: row.username,
    email: row.email,
    role: row.role,
    displayName: row.displayName,
    expiresAt: row.expiresAt,
    authProvider: row.authProvider,
    isAdmin: row.isAdmin,
    createdAt: row.createdAt,
    lastSeenAt: row.lastSeenAt,
    revokedAt: row.revokedAt,
    refreshExpiresAt: row.refreshExpiresAt,
    accessToken: row.accessToken,
    refreshToken: row.refreshToken,
    idToken: row.idToken,
    tokenType: row.tokenType,
    scope: row.scope,
    upstreamSubject: row.upstreamSubject,
    upstreamSessionId: row.upstreamSessionId,
    metadata: row.metadata,
  } satisfies StoredAuthSession;
}

export async function createStoredSession(input: {
  sessionId: string;
  userId: string;
  username: string;
  email?: string | null;
  role: AppUserRole;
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
  ensurePersistentSessionStore();

  const row = await createAuthGatewaySession({
    sessionId: input.sessionId,
    userId: input.userId,
    username: input.username,
    email: input.email ?? null,
    role: input.role,
    displayName: input.displayName,
    authProvider: input.authProvider,
    isAdmin: Boolean(input.isAdmin || input.role === "admin"),
    accessToken: input.accessToken ?? null,
    refreshToken: input.refreshToken ?? null,
    idToken: input.idToken ?? null,
    tokenType: input.tokenType ?? null,
    scope: input.scope ?? null,
    upstreamSubject: input.upstreamSubject ?? null,
    upstreamSessionId: input.upstreamSessionId ?? null,
    expiresAt: input.expiresAt,
    refreshExpiresAt: input.refreshExpiresAt ?? null,
    metadata: input.metadata ?? {},
  });

  return mapStoredSession(row)!;
}

export async function readStoredSession(sessionId: string) {
  if (!hasDatabaseConfig()) {
    return null;
  }

  const session = mapStoredSession(await getAuthGatewaySessionById(sessionId));
  if (!session) {
    return null;
  }

  if (session.revokedAt || isExpired(session.expiresAt)) {
    return null;
  }

  await touchAuthGatewaySession(sessionId);
  return session;
}

export async function updateStoredSession(input: {
  sessionId: string;
  username?: string | null;
  email?: string | null;
  role?: AppUserRole | null;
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
  ensurePersistentSessionStore();

  const row = await updateAuthGatewaySession({
    sessionId: input.sessionId,
    username: input.username ?? null,
    email: input.email ?? null,
    role: input.role ?? null,
    displayName: input.displayName ?? null,
    authProvider: input.authProvider ?? null,
    isAdmin: input.isAdmin,
    accessToken: input.accessToken ?? null,
    refreshToken: input.refreshToken ?? null,
    idToken: input.idToken ?? null,
    tokenType: input.tokenType ?? null,
    scope: input.scope ?? null,
    upstreamSubject: input.upstreamSubject ?? null,
    upstreamSessionId: input.upstreamSessionId ?? null,
    expiresAt: input.expiresAt,
    refreshExpiresAt: input.refreshExpiresAt ?? null,
    metadata: input.metadata ?? {},
  });

  return mapStoredSession(row);
}

export async function revokeStoredSession(sessionId: string) {
  if (!hasDatabaseConfig()) {
    return null;
  }

  const session = await revokeAuthGatewaySession(sessionId);
  return mapStoredSession(session);
}
