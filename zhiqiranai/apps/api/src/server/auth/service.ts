import { createHash } from "node:crypto";

import type { AppAuthSession, AppUserRole } from "#/lib/contracts/auth";
import {
  readCookie,
  createClearSessionCookieHeader,
  createSessionCookieHeader,
} from "#/server/auth/cookies";
import { readLocalAppSession, readAppSession } from "#/server/auth/identity";
import { resolveSafeReturnTo } from "#/server/auth/redirect";
import {
  createStoredSession,
  refreshStoredSession,
  revokeStoredSession,
} from "#/server/auth/session-store";
import {
  createSessionToken,
  requireSessionSecret,
} from "#/server/auth/session-token";
import { getAppEnv } from "#/server/core/env";
import { AppError } from "#/server/core/errors";
import { recordAuditEvent } from "#/server/core/audit";

function normalizeRole(input: string | null | undefined): AppUserRole {
  switch (input) {
    case "student":
    case "parent":
    case "teacher":
    case "admin":
      return input;
    default:
      return "student";
  }
}

function buildDemoUserId(username: string) {
  return `demo_${createHash("sha256").update(username).digest("hex").slice(0, 16)}`;
}

function resolveDemoCredentials() {
  const env = getAppEnv();
  const username = process.env.AUTH_DEMO_USER_USERNAME?.trim() || "demo";
  const email = process.env.AUTH_DEMO_USER_EMAIL?.trim() || null;
  const password = process.env.AUTH_DEMO_USER_PASSWORD?.trim() || "zhiqiran123";
  const role = normalizeRole(
    process.env.AUTH_DEMO_USER_ROLE?.trim() ?? "teacher",
  );
  const displayName =
    process.env.AUTH_DEMO_USER_NAME?.trim() || "知其然演示用户";

  if (
    env.NODE_ENV === "production" &&
    !process.env.AUTH_DEMO_USER_PASSWORD?.trim()
  ) {
    throw new AppError({
      status: 503,
      code: "API_AUTH_CONFIG_MISSING",
      message: "生产环境未配置演示登录凭据，请接入真实统一认证服务。",
    });
  }

  return {
    username,
    email,
    password,
    role,
    displayName,
  };
}

function toAppSession(session: AppAuthSession) {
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

export async function loginWithPassword(input: {
  username: string;
  password: string;
  returnTo?: string;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const demo = resolveDemoCredentials();

  if (input.username !== demo.username || input.password !== demo.password) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_INVALID_CREDENTIALS",
      message: "账号或密码不正确。",
    });
  }

  const storedSession = createStoredSession({
    userId: buildDemoUserId(input.username),
    username: input.username,
    email: demo.email,
    role: demo.role,
    displayName: demo.displayName,
    authProvider: env.AUTH_PROVIDER,
    isAdmin: demo.role === "admin",
  });

  const token = createSessionToken({
    sessionId: storedSession.sessionId,
    expiresAt: storedSession.expiresAt!,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: storedSession.userId,
    bizModule: "auth",
    action: "login",
    payload: {
      sessionId: storedSession.sessionId,
      originHost: new URL(input.request.url).host,
    },
  });

  return {
    session: toAppSession(storedSession),
    redirectTo: resolveSafeReturnTo(input.request, input.returnTo),
    setCookieHeader: createSessionCookieHeader(
      input.request,
      token,
      storedSession.expiresAt!,
    ),
  };
}

export async function logoutCurrentSession(input: {
  request: Request;
  requestId: string;
  returnTo?: string;
}) {
  const env = getAppEnv();
  const currentSession = await readLocalAppSession(input.request);

  if (currentSession?.sessionId) {
    revokeStoredSession(currentSession.sessionId);
  }

  await recordAuditEvent({
    requestId: input.requestId,
    userId: currentSession?.userId ?? null,
    bizModule: "auth",
    action: "logout",
    payload: {
      sessionId: currentSession?.sessionId ?? null,
      originHost: new URL(input.request.url).host,
    },
  });

  return {
    session: currentSession,
    redirectTo: resolveSafeReturnTo(
      input.request,
      input.returnTo,
      "/logged-out",
    ),
    clearCookieHeader: createClearSessionCookieHeader(input.request),
    provider: env.AUTH_PROVIDER,
  };
}

export async function refreshCurrentSession(input: {
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const currentSession = await readAppSession(input.request);

  if (
    !currentSession.authenticated ||
    !currentSession.userId ||
    !currentSession.sessionId
  ) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_REQUIRED",
      message: "当前会话不存在或已失效。",
    });
  }

  const refreshed = refreshStoredSession(currentSession.sessionId);
  if (!refreshed) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_SESSION_EXPIRED",
      message: "当前会话已过期，请重新登录。",
    });
  }

  const token = createSessionToken({
    sessionId: refreshed.sessionId,
    expiresAt: refreshed.expiresAt!,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: refreshed.userId,
    bizModule: "auth",
    action: "refresh",
    payload: {
      sessionId: refreshed.sessionId,
      originHost: new URL(input.request.url).host,
    },
  });

  return {
    session: toAppSession(refreshed),
    setCookieHeader: createSessionCookieHeader(
      input.request,
      token,
      refreshed.expiresAt!,
    ),
  };
}

export async function resolveCallbackRedirect(input: {
  request: Request;
  requestId: string;
  returnTo?: string;
}) {
  const session = await readAppSession(input.request);

  await recordAuditEvent({
    requestId: input.requestId,
    userId: session.userId,
    bizModule: "auth",
    action: "callback",
    payload: {
      sessionId: session.sessionId,
      authenticated: session.authenticated,
      originHost: new URL(input.request.url).host,
    },
  });

  return {
    session,
    redirectTo: resolveSafeReturnTo(input.request, input.returnTo),
  };
}

export function isHtmlFormRequest(request: Request) {
  const accept = request.headers.get("accept") ?? "";
  const contentType = request.headers.get("content-type") ?? "";

  return (
    accept.includes("text/html") ||
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  );
}

export function getCookieTokenFromRequest(request: Request) {
  return readCookie(request, getAppEnv().AUTH_COOKIE_NAME);
}
