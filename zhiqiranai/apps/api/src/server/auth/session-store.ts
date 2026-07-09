import { randomUUID } from "node:crypto";

import type { AppAuthSession, AppUserRole } from "#/lib/contracts/auth";

export interface StoredAuthSession extends AppAuthSession {
  sessionId: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
}

const sessionStore = new Map<string, StoredAuthSession>();

function isExpired(expiresAt: string | null) {
  return !expiresAt || new Date(expiresAt).getTime() <= Date.now();
}

export function createStoredSession(input: {
  userId: string;
  username: string;
  email?: string | null;
  role: AppUserRole;
  displayName: string;
  authProvider?: string | null;
  isAdmin?: boolean;
  ttlMs?: number;
}) {
  const ttlMs = input.ttlMs ?? 1000 * 60 * 60 * 12;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();

  const session: StoredAuthSession = {
    sessionId: randomUUID(),
    authenticated: true,
    userId: input.userId,
    username: input.username,
    email: input.email ?? null,
    role: input.role,
    displayName: input.displayName,
    expiresAt,
    authProvider: input.authProvider ?? "zhiqiran_auth",
    isAdmin: Boolean(input.isAdmin || input.role === "admin"),
    createdAt: now.toISOString(),
    lastSeenAt: now.toISOString(),
    revokedAt: null,
  };

  sessionStore.set(session.sessionId, session);
  return session;
}

export function readStoredSession(sessionId: string) {
  const session = sessionStore.get(sessionId);
  if (!session) {
    return null;
  }

  if (session.revokedAt || isExpired(session.expiresAt)) {
    sessionStore.delete(sessionId);
    return null;
  }

  return session;
}

export function refreshStoredSession(sessionId: string, ttlMs?: number) {
  const session = readStoredSession(sessionId);
  if (!session) {
    return null;
  }

  const nextExpiresAt = new Date(
    Date.now() + (ttlMs ?? 1000 * 60 * 60 * 12),
  ).toISOString();
  const updatedSession: StoredAuthSession = {
    ...session,
    expiresAt: nextExpiresAt,
    lastSeenAt: new Date().toISOString(),
  };

  sessionStore.set(sessionId, updatedSession);
  return updatedSession;
}

export function revokeStoredSession(sessionId: string) {
  const session = sessionStore.get(sessionId);
  if (!session) {
    return null;
  }

  const revokedSession: StoredAuthSession = {
    ...session,
    revokedAt: new Date().toISOString(),
  };

  sessionStore.set(sessionId, revokedSession);
  return revokedSession;
}
