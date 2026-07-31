import type { AppAuthSession } from "@/lib/contracts/auth";
import {
  AUTH_ERROR_CODES,
  buildFrontchannelFanoutRedirectUrl,
  type SharedAuthSession,
} from "@zhiqiranxyz/core";
import { createClearSessionCookieHeader, createSessionCookieHeader } from "@/server/auth/cookies";
import {
  createSessionToken,
  requireSessionSecret,
} from "@/server/auth/session-token";
import { resolveSafeReturnTo } from "@/server/auth/redirect";
import { buildSessionSecurityMetadata } from "@/server/auth/security";
import {
  getAppEnv,
  getFrontchannelFanoutPath,
  getFrontchannelLogoutRelayUrls,
} from "@/server/core/env";
import { AppError } from "@/server/core/errors";
import { buildRequestSecurityContext } from "@/server/core/request-context";

async function loadIdentityService() {
  return import("@/server/auth/identity");
}

async function loadRegisterService() {
  return import("@/server/auth/register-service");
}

async function loadSessionStore() {
  return import("@/server/auth/session-store");
}

async function loadAuditService() {
  return import("@/server/core/audit");
}

function toResponseSession(session: AppAuthSession | SharedAuthSession) {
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

export function isHtmlFormRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  return (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  );
}

export async function loginWithPhonePassword(input: {
  phone: string;
  password: string;
  returnTo?: string;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const { verifyRegisteredPassword } = await loadRegisterService();
  const { createStoredSession } = await loadSessionStore();
  const { recordAuditEvent } = await loadAuditService();
  const requestContext = buildRequestSecurityContext(input.request);
  const user = await verifyRegisteredPassword({
    phone: input.phone,
    password: input.password,
  });

  if (!user) {
    throw new AppError({
      status: 401,
      code: AUTH_ERROR_CODES.invalidCredentials,
      message: "手机号或密码不正确。",
    });
  }

  const storedSession = await createStoredSession({
    userId: user.userId,
    username: user.username,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    authProvider: env.AUTH_PROVIDER,
    metadata: {
      accountId: user.accountId,
      loginMethod: "password",
      ...buildSessionSecurityMetadata(requestContext),
    },
  });

  const token = createSessionToken({
    sessionId: storedSession.sessionId!,
    expiresAt: storedSession.expiresAt!,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: storedSession.userId,
    bizModule: "auth",
    action: "login.password",
    payload: {
      sessionId: storedSession.sessionId,
      originHost: new URL(input.request.url).host,
      requestIp: requestContext.maskedIp,
      deviceId: requestContext.deviceId,
    },
  });

  return {
    session: toResponseSession(storedSession),
    redirectTo: resolveSafeReturnTo(input.request, input.returnTo),
    setCookieHeader: createSessionCookieHeader(
      input.request,
      token,
      storedSession.expiresAt!,
    ),
  };
}

export async function registerWithPhonePassword(input: {
  phone: string;
  password: string;
  smsCode: string;
  displayName?: string;
  returnTo?: string;
  request: Request;
  requestId: string;
}) {
  const { registerManualUser } = await loadRegisterService();
  const result = await registerManualUser(input);

  return {
    session: toResponseSession(result.session),
    redirectTo: result.redirectTo,
    setCookieHeader: result.setCookieHeader,
  };
}

export async function resetPasswordBySmsCode(input: {
  phone: string;
  smsCode: string;
  newPassword: string;
  request: Request;
  requestId: string;
}) {
  const { resetPasswordWithSmsCode } = await loadRegisterService();
  return resetPasswordWithSmsCode(input);
}

export async function refreshCurrentAuthSession(input: {
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const { readCurrentSession } = await loadIdentityService();
  const { refreshStoredSession } = await loadSessionStore();
  const { recordAuditEvent } = await loadAuditService();
  const currentSession = await readCurrentSession(input.request);
  const requestContext = buildRequestSecurityContext(input.request);

  if (!currentSession.authenticated || !currentSession.sessionId || !currentSession.userId) {
    throw new AppError({
      status: 401,
      code: AUTH_ERROR_CODES.sessionMissing,
      message: "当前没有可续期的登录会话。",
    });
  }

  const refreshedSession = await refreshStoredSession(currentSession.sessionId);
  if (!refreshedSession) {
    throw new AppError({
      status: 401,
      code: AUTH_ERROR_CODES.sessionExpired,
      message: "登录会话已过期，请重新登录。",
    });
  }

  const token = createSessionToken({
    sessionId: refreshedSession.sessionId!,
    expiresAt: refreshedSession.expiresAt!,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId: refreshedSession.userId,
    bizModule: "auth",
    action: "session.refresh",
    payload: {
      sessionId: refreshedSession.sessionId,
      originHost: new URL(input.request.url).host,
      requestIp: requestContext.maskedIp,
      deviceId: requestContext.deviceId,
    },
  });

  return {
    session: toResponseSession(refreshedSession),
    setCookieHeader: createSessionCookieHeader(
      input.request,
      token,
      refreshedSession.expiresAt!,
    ),
  };
}

export async function logoutCurrentSession(input: {
  request: Request;
  requestId: string;
  returnTo?: string;
}) {
  const env = getAppEnv();
  const { readCurrentSession } = await loadIdentityService();
  const { revokeStoredSession } = await loadSessionStore();
  const { recordAuditEvent } = await loadAuditService();
  const currentSession = await readCurrentSession(input.request);
  const requestContext = buildRequestSecurityContext(input.request);
  const targetReturnTo = resolveSafeReturnTo(
    input.request,
    input.returnTo,
    "/logged-out",
  );

  if (currentSession.sessionId) {
    await revokeStoredSession(currentSession.sessionId);
  }

  await recordAuditEvent({
    requestId: input.requestId,
    userId: currentSession.userId,
    bizModule: "auth",
    action: "logout",
    payload: {
      sessionId: currentSession.sessionId,
      originHost: new URL(input.request.url).host,
      requestIp: requestContext.maskedIp,
      deviceId: requestContext.deviceId,
    },
  });

  const relayUrls = getFrontchannelLogoutRelayUrls();
  const redirectTo =
    relayUrls.length > 0
      ? buildFrontchannelFanoutRedirectUrl({
          authBaseUrl: env.AUTH_BASE_URL,
          returnTo: targetReturnTo,
          relayUrls,
          fanoutPath: getFrontchannelFanoutPath(),
        })
      : targetReturnTo;

  return {
    session: toResponseSession(currentSession),
    redirectTo,
    clearCookieHeader: createClearSessionCookieHeader(input.request),
    provider: env.AUTH_PROVIDER,
  };
}
