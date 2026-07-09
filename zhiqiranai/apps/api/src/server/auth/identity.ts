import {
  buildAnonymousAuthSession,
  buildRequestIdentity,
  normalizeAuthSessionPayload,
} from "@zhiqiran/auth/session";
import type { NormalizedAuthSession } from "@zhiqiran/auth/types";

import type {
  AppAuthSession,
  AppRequestIdentity,
} from "#/lib/contracts/auth";
import { readCookie } from "#/server/auth/cookies";
import { readStoredSession } from "#/server/auth/session-store";
import {
  verifySessionToken,
  requireSessionSecret,
} from "#/server/auth/session-token";
import { AppError } from "#/server/core/errors";
import { getAppEnv, getUpstreamAuthSessionEndpoint } from "#/server/core/env";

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

function resolveRequestOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    requestUrl.host;
  const protocol =
    request.headers.get("x-forwarded-proto") ??
    requestUrl.protocol.replace(":", "");

  return `${protocol}://${host}`;
}

function resolveRequestUrl(input: string, request: Request) {
  return /^https?:\/\//.test(input)
    ? new URL(input)
    : new URL(input, resolveRequestOrigin(request));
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

  const session = readStoredSession(verifiedToken.sessionId);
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
    authProvider: session.authProvider ?? env.AUTH_PROVIDER,
    isAdmin: session.isAdmin,
  };
}

export async function readAppSession(
  request: Request,
): Promise<AppAuthSession> {
  const env = getAppEnv();
  const localSession = await readLocalAppSession(request);
  if (localSession) {
    return localSession;
  }

  const upstreamSessionEndpoint = getUpstreamAuthSessionEndpoint();
  if (!upstreamSessionEndpoint) {
    return buildAnonymousSession();
  }

  const sessionUrl = resolveRequestUrl(upstreamSessionEndpoint, request);

  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  const authorization = request.headers.get("authorization");

  if (cookie) {
    headers.set("cookie", cookie);
  }

  if (authorization) {
    headers.set("authorization", authorization);
  }

  const response = await fetch(sessionUrl, {
    cache: "no-store",
    headers,
  });

  if (!response.ok) {
    throw new AppError({
      status: 502,
      code: "API_AUTH_UPSTREAM_FAILED",
      message: "统一认证会话接口不可用。",
      details: {
        status: response.status,
      },
    });
  }

  const payload = normalizeAuthSessionPayload(await response.json());
  if (!payload?.authenticated || !payload.userId) {
    return buildAnonymousSession();
  }

  return toAppSession({
    ...payload,
    authProvider: payload.authProvider ?? env.AUTH_PROVIDER,
  });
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
