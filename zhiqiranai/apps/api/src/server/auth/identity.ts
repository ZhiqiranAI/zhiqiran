import type {
  AppAuthSession,
  AppRequestIdentity,
  AppUserRole,
} from "#/lib/contracts/auth";
import { readCookie } from "#/server/auth/cookies";
import { readStoredSession } from "#/server/auth/session-store";
import {
  verifySessionToken,
  requireSessionSecret,
} from "#/server/auth/session-token";
import { AppError } from "#/server/core/errors";
import { getAppEnv, getUpstreamAuthSessionEndpoint } from "#/server/core/env";

interface UpstreamSessionPayload {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  role?: string | null;
  displayName?: string | null;
  expiresAt?: string | null;
  authProvider?: string | null;
  isAdmin?: boolean;
}

function normalizeRole(input: string | null | undefined): AppUserRole | null {
  switch (input) {
    case "student":
    case "parent":
    case "teacher":
    case "admin":
      return input;
    default:
      return null;
  }
}

function buildAnonymousSession(): AppAuthSession {
  return {
    sessionId: null,
    authenticated: false,
    userId: null,
    email: null,
    role: null,
    displayName: "访客",
    expiresAt: null,
    authProvider: null,
    isAdmin: false,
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

  const payload = (await response.json()) as UpstreamSessionPayload;
  if (!payload.authenticated || !payload.userId) {
    return buildAnonymousSession();
  }

  const role = normalizeRole(payload.role) ?? "student";

  return {
    sessionId: null,
    authenticated: true,
    userId: payload.userId,
    email: payload.email,
    role,
    displayName: payload.displayName ?? payload.email ?? "已登录用户",
    expiresAt: payload.expiresAt ?? null,
    authProvider: payload.authProvider ?? env.AUTH_PROVIDER,
    isAdmin: Boolean(payload.isAdmin || role === "admin"),
  };
}

export function buildSessionResponse(session: AppAuthSession) {
  return {
    sessionId: session.sessionId,
    authenticated: session.authenticated,
    userId: session.userId,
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

  return {
    sessionId: session.sessionId,
    userId: session.userId,
    email: session.email,
    role: session.role,
    isAuthenticated: session.authenticated,
    isAdmin: session.isAdmin,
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
