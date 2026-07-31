import type { AppAuthSession, AppRequestIdentity } from "@/lib/contracts/auth";
import { AUTH_ERROR_CODES } from "@zhiqiranxyz/core";
import { readCookie } from "@/server/auth/cookies";
import { getSessionAnomalyDetails } from "@/server/auth/security";
import {
  requireSessionSecret,
  verifySessionToken,
} from "@/server/auth/session-token";
import { getAppEnv } from "@/server/core/env";
import { AppError } from "@/server/core/errors";
import { buildRequestSecurityContext } from "@/server/core/request-context";
import { getRequestId } from "@/server/core/request-id";

async function loadSessionStore() {
  return import("@/server/auth/session-store");
}

async function loadAuditService() {
  return import("@/server/core/audit");
}

function buildAnonymousSession(): AppAuthSession {
  return {
    sessionId: null,
    authenticated: false,
    userId: null,
    username: null,
    phone: null,
    email: null,
    role: null,
    displayName: "访客",
    expiresAt: null,
    authProvider: null,
    isAdmin: false,
  };
}

export function buildSessionResponse(session: AppAuthSession) {
  return {
    sessionId: session.sessionId,
    authenticated: session.authenticated,
    userId: session.userId,
    username: session.username,
    phone: session.phone,
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    authProvider: session.authProvider,
    isAdmin: session.isAdmin,
  };
}

export async function readCurrentSession(request: Request): Promise<AppAuthSession> {
  const env = getAppEnv();
  const { readStoredSession, revokeStoredSession } = await loadSessionStore();
  const { recordAuditEvent } = await loadAuditService();
  const token = readCookie(request, env.AUTH_COOKIE_NAME);

  if (!token) {
    return buildAnonymousSession();
  }

  const verifiedToken = verifySessionToken(
    token,
    requireSessionSecret(env.AUTH_SESSION_SECRET),
  );
  if (!verifiedToken) {
    return buildAnonymousSession();
  }

  const session = await readStoredSession(verifiedToken.sessionId);
  if (!session) {
    return buildAnonymousSession();
  }

  const requestContext = buildRequestSecurityContext(request);
  const anomaly = getSessionAnomalyDetails(session, requestContext);

  if (anomaly.anomalous) {
    await revokeStoredSession(session.sessionId!);
    await recordAuditEvent({
      requestId: getRequestId(request),
      userId: session.userId,
      bizModule: "auth",
      action: "session.anomaly.blocked",
      payload: {
        sessionId: session.sessionId,
        deviceMismatch: anomaly.deviceMismatch,
        userAgentMismatch: anomaly.userAgentMismatch,
        requestIp: anomaly.maskedIp,
      },
    });
    return buildAnonymousSession();
  }

  if (anomaly.ipPrefixChanged) {
    await recordAuditEvent({
      requestId: getRequestId(request),
      userId: session.userId,
      bizModule: "auth",
      action: "session.ip_prefix_changed",
      payload: {
        sessionId: session.sessionId,
        previousIpPrefix: anomaly.expectedIpPrefix,
        currentIpPrefix: anomaly.currentIpPrefix,
        requestIp: anomaly.maskedIp,
      },
    });
  }

  return {
    sessionId: session.sessionId,
    authenticated: true,
    userId: session.userId,
    username: session.username,
    phone: session.phone,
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
  const session = await readCurrentSession(request);

  return {
    sessionId: session.sessionId,
    userId: session.userId,
    username: session.username,
    phone: session.phone,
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
      code: AUTH_ERROR_CODES.required,
      message: "请先完成登录后再访问当前接口。",
    });
  }

  return identity;
}
