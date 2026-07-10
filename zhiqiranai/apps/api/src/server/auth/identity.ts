import {
  buildAnonymousAuthSession,
  buildRequestIdentity,
} from "@zhiqiran/auth/session";
import type { NormalizedAuthSession } from "@zhiqiran/auth/types";

import type { AppAuthSession, AppRequestIdentity } from "#/lib/contracts/auth";
import { readCookie } from "#/server/auth/cookies";
import { readStoredSession } from "#/server/auth/session-store";
import {
  verifySessionToken,
  requireSessionSecret,
} from "#/server/auth/session-token";
import { AppError } from "#/server/core/errors";
import { getAppEnv } from "#/server/core/env";

function buildAnonymousSession(): AppAuthSession {
  return toAppSession(buildAnonymousAuthSession());
}

function toAppSession(session: NormalizedAuthSession): AppAuthSession {
  return {
    sessionId: session.sessionId,
    authenticated: session.authenticated,
    userId: session.userId,
    username: session.username,
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    authProvider: session.authProvider,
    isAdmin: session.isAdmin,
  };
}

export async function readLocalAppSession(
  request: Request,
): Promise<AppAuthSession | null> {
  const env = getAppEnv();
  const token = readCookie(request, env.AUTH_COOKIE_NAME);
  if (!token) {
    return null;
  }

  const verifiedToken = verifySessionToken(
    token,
    requireSessionSecret(env.AUTH_SESSION_SECRET),
  );
  if (!verifiedToken) {
    return null;
  }

  const session = await readStoredSession(verifiedToken.sessionId);
  if (!session) {
    return null;
  }

  return {
    sessionId: session.sessionId,
    authenticated: true,
    userId: session.userId,
    username: session.username,
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    authProvider: session.authProvider,
    isAdmin: session.isAdmin,
  };
}

export async function readAppSession(
  request: Request,
): Promise<AppAuthSession> {
  const localSession = await readLocalAppSession(request);
  if (localSession) {
    return localSession;
  }

  return buildAnonymousSession();
}

export function buildSessionResponse(session: AppAuthSession) {
  return {
    sessionId: session.sessionId,
    authenticated: session.authenticated,
    userId: session.userId,
    username: session.username,
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    authProvider: session.authProvider,
    isAdmin: session.isAdmin,
  };
}

export async function getRequestIdentity(
  request: Request,
): Promise<AppRequestIdentity> {
  const session = await readAppSession(request);
  const identity = buildRequestIdentity(session);

  return {
    sessionId: identity.sessionId ?? null,
    userId: identity.userId,
    username: identity.username,
    email: identity.email,
    role: session.role,
    isAuthenticated: identity.isAuthenticated,
    isAdmin: identity.isAdmin ?? false,
  };
}

export async function requireRequestIdentity(request: Request) {
  const identity = await getRequestIdentity(request);

  if (!identity.isAuthenticated || !identity.userId) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_REQUIRED",
      message: "请先登录后再访问该接口。",
    });
  }

  return identity;
}
