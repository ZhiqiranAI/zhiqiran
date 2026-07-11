import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import { upsertUserProfile } from "@zhiqiran/db/repositories/user-profiles-repository";

import type { AppAuthSession } from "#/lib/contracts/auth";
import {
  createClearSessionCookieHeader,
  createSessionCookieHeader,
  readCookie,
  serializeCookie,
  shouldUseSecureCookie,
} from "#/server/auth/cookies";
import { readLocalAppSession } from "#/server/auth/identity";
import { resolveSafeReturnTo } from "#/server/auth/redirect";
import {
  createStoredSession,
  readStoredSession,
  revokeStoredSession,
  updateStoredSession,
} from "#/server/auth/session-store";
import {
  createSessionToken,
  requireSessionSecret,
  verifySessionToken,
} from "#/server/auth/session-token";
import {
  getAppEnv,
  getGatewayCallbackUrl,
  getOAuthAuthorizeEndpoint,
  getOAuthRevokeEndpoint,
  getOAuthTokenEndpoint,
  getOAuthUserInfoEndpoint,
} from "#/server/core/env";
import { AppError } from "#/server/core/errors";
import { recordAuditEvent } from "#/server/core/audit";

interface OAuthTransactionPayload {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  expiresAt: string;
}

interface OAuthTokenResponse {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  refresh_expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

type OAuthTokenSuccessResponse = OAuthTokenResponse & {
  access_token: string;
};

interface OAuthUserInfo {
  sub?: string;
  sid?: string;
  preferred_username?: string;
  email?: string;
  name?: string;
  nickname?: string;
  role?: string;
  roles?: string[];
  phone_number?: string;
}

function mapUpstreamCallbackErrorCode(error: string | undefined) {
  switch (error) {
    case "access_denied":
      return "API_AUTH_UPSTREAM_ACCESS_DENIED";
    case "temporarily_unavailable":
      return "API_AUTH_UPSTREAM_TEMPORARILY_UNAVAILABLE";
    default:
      return "API_AUTH_UPSTREAM_AUTHORIZATION_FAILED";
  }
}

function mapUpstreamCallbackErrorMessage(
  error: string | undefined,
  errorDescription: string | undefined,
) {
  switch (error) {
    case "access_denied":
      return errorDescription?.trim() || "统一认证中心未完成授权，请重新登录。";
    case "temporarily_unavailable":
      return (
        errorDescription?.trim() || "统一认证中心当前暂不可用，请稍后重试。"
      );
    default:
      return (
        errorDescription?.trim() || "统一认证中心返回了授权错误，请重新登录。"
      );
  }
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

function base64urlEncode(input: string) {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64urlDecode(input: string) {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(encodedPayload: string, secret: string) {
  return createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

function createOAuthTransactionCookieValue(
  payload: OAuthTransactionPayload,
  secret: string,
) {
  const encodedPayload = base64urlEncode(JSON.stringify(payload));
  return `${encodedPayload}.${signPayload(encodedPayload, secret)}`;
}

function parseOAuthTransactionCookieValue(
  value: string | null,
  secret: string,
): OAuthTransactionPayload | null {
  if (!value) {
    return null;
  }

  const [encodedPayload, signature] = value.split(".");
  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = signPayload(encodedPayload, secret);
  const expectedBuffer = Buffer.from(expectedSignature);
  const providedBuffer = Buffer.from(signature);
  if (
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      base64urlDecode(encodedPayload),
    ) as OAuthTransactionPayload;
    if (
      !payload.state ||
      !payload.nonce ||
      !payload.codeVerifier ||
      !payload.returnTo ||
      !payload.expiresAt
    ) {
      return null;
    }

    if (new Date(payload.expiresAt).getTime() <= Date.now()) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

function createTransactionCookieHeader(
  request: Request,
  value: string,
  expiresAt: string,
) {
  const env = getAppEnv();
  return serializeCookie({
    name: env.AUTH_TRANSACTION_COOKIE_NAME,
    value,
    path: "/",
    httpOnly: true,
    secure: shouldUseSecureCookie(request),
    sameSite: "Lax",
    expires: expiresAt,
  });
}

function createClearTransactionCookieHeader(request: Request) {
  const env = getAppEnv();
  return serializeCookie({
    name: env.AUTH_TRANSACTION_COOKIE_NAME,
    value: "",
    path: "/",
    httpOnly: true,
    secure: shouldUseSecureCookie(request),
    sameSite: "Lax",
    maxAge: 0,
    expires: new Date(0).toISOString(),
  });
}

function toPkceCodeChallenge(codeVerifier: string) {
  return createHash("sha256").update(codeVerifier).digest("base64url");
}

function looksLikeUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function resolveTokenExpiry(
  expiresIn: number | undefined,
  fallbackSeconds = 600,
) {
  return new Date(
    Date.now() + (expiresIn ?? fallbackSeconds) * 1000,
  ).toISOString();
}

function parseJwtPayload(token: string | undefined) {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) {
    return null;
  }

  try {
    return JSON.parse(base64urlDecode(parts[1])) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function resolveUserRole(
  userInfo: OAuthUserInfo,
  idTokenPayload: Record<string, unknown> | null,
) {
  const candidateRoles = [
    userInfo.role,
    ...(Array.isArray(userInfo.roles) ? userInfo.roles : []),
    typeof idTokenPayload?.role === "string" ? idTokenPayload.role : null,
    Array.isArray(idTokenPayload?.roles)
      ? idTokenPayload.roles.filter(
          (item): item is string => typeof item === "string",
        )
      : [],
  ].flat();

  for (const candidate of candidateRoles) {
    if (
      candidate === "student" ||
      candidate === "parent" ||
      candidate === "teacher" ||
      candidate === "admin"
    ) {
      return candidate;
    }
  }

  return "student";
}

function resolveDisplayName(
  userInfo: OAuthUserInfo,
  username: string,
  email: string | null,
) {
  return (
    userInfo.name?.trim() ||
    userInfo.nickname?.trim() ||
    username ||
    email?.split("@")[0] ||
    "知其然用户"
  );
}

async function parseJsonResponse<T>(
  response: Response,
  errorCode: string,
  errorMessage: string,
) {
  const payload = (await response.json().catch(() => null)) as T | null;
  if (!response.ok || !payload) {
    throw new AppError({
      status: 502,
      code: errorCode,
      message: errorMessage,
      details: {
        status: response.status,
      },
    });
  }

  return payload;
}

function buildOAuthRequestHeaders(body: URLSearchParams) {
  const env = getAppEnv();
  const headers = new Headers({
    "content-type": "application/x-www-form-urlencoded",
    accept: "application/json",
  });

  if (env.AUTH_OAUTH_CLIENT_SECRET?.trim()) {
    body.set("client_secret", env.AUTH_OAUTH_CLIENT_SECRET.trim());
  }

  return headers;
}

async function exchangeAuthorizationCode(input: {
  code: string;
  codeVerifier: string;
}): Promise<OAuthTokenSuccessResponse> {
  const env = getAppEnv();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: input.code,
    redirect_uri: getGatewayCallbackUrl(),
    client_id: env.AUTH_OAUTH_CLIENT_ID,
    code_verifier: input.codeVerifier,
  });

  const response = await fetch(getOAuthTokenEndpoint(), {
    method: "POST",
    headers: buildOAuthRequestHeaders(body),
    body,
    cache: "no-store",
  });
  const payload = await parseJsonResponse<OAuthTokenResponse>(
    response,
    "API_AUTH_TOKEN_EXCHANGE_FAILED",
    "统一认证中心授权码换票失败。",
  );

  if (!payload.access_token) {
    throw new AppError({
      status: 502,
      code: "API_AUTH_TOKEN_MISSING",
      message: "统一认证中心未返回访问令牌。",
      details: {
        error: payload.error ?? null,
        errorDescription: payload.error_description ?? null,
      },
    });
  }

  return payload as OAuthTokenSuccessResponse;
}

async function refreshOAuthTokens(
  refreshToken: string,
): Promise<OAuthTokenSuccessResponse> {
  const env = getAppEnv();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: env.AUTH_OAUTH_CLIENT_ID,
  });

  const response = await fetch(getOAuthTokenEndpoint(), {
    method: "POST",
    headers: buildOAuthRequestHeaders(body),
    body,
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response
      .json()
      .catch(() => null)) as OAuthTokenResponse | null;
    throw new AppError({
      status: 401,
      code: "API_AUTH_SESSION_EXPIRED",
      message: "统一认证中心刷新令牌已失效，请重新登录。",
      details: {
        status: response.status,
        error: payload?.error ?? null,
        errorDescription: payload?.error_description ?? null,
      },
    });
  }

  const payload = (await response.json()) as OAuthTokenResponse;
  if (!payload.access_token) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_SESSION_EXPIRED",
      message: "统一认证中心刷新令牌已失效，请重新登录。",
    });
  }

  return payload as OAuthTokenSuccessResponse;
}

async function fetchUserInfo(accessToken: string) {
  const response = await fetch(getOAuthUserInfoEndpoint(), {
    cache: "no-store",
    headers: {
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
    },
  });

  return parseJsonResponse<OAuthUserInfo>(
    response,
    "API_AUTH_USERINFO_FAILED",
    "统一认证中心用户信息接口不可用。",
  );
}

async function revokeRefreshToken(refreshToken: string | null | undefined) {
  if (!refreshToken) {
    return;
  }

  const env = getAppEnv();
  const body = new URLSearchParams({
    token: refreshToken,
    token_type_hint: "refresh_token",
    client_id: env.AUTH_OAUTH_CLIENT_ID,
  });

  const response = await fetch(getOAuthRevokeEndpoint(), {
    method: "POST",
    headers: buildOAuthRequestHeaders(body),
    body,
    cache: "no-store",
  }).catch(() => null);

  if (!response || !response.ok) {
    return;
  }
}

function buildAuthorizeUrl(input: {
  state: string;
  nonce: string;
  codeVerifier: string;
}) {
  const env = getAppEnv();
  const url = new URL(getOAuthAuthorizeEndpoint());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.AUTH_OAUTH_CLIENT_ID);
  url.searchParams.set("redirect_uri", getGatewayCallbackUrl());
  url.searchParams.set("scope", "openid profile email offline_access");
  url.searchParams.set("state", input.state);
  url.searchParams.set("nonce", input.nonce);
  url.searchParams.set(
    "code_challenge",
    toPkceCodeChallenge(input.codeVerifier),
  );
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

function readOAuthTransaction(request: Request) {
  const env = getAppEnv();
  return parseOAuthTransactionCookieValue(
    readCookie(request, env.AUTH_TRANSACTION_COOKIE_NAME),
    requireSessionSecret(env.AUTH_SESSION_SECRET),
  );
}

function requireSessionIdFromCookie(request: Request) {
  const env = getAppEnv();
  const token = readCookie(request, env.AUTH_COOKIE_NAME);
  if (!token) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_REQUIRED",
      message: "当前会话不存在或已失效。",
    });
  }

  const verifiedToken = verifySessionToken(
    token,
    requireSessionSecret(env.AUTH_SESSION_SECRET),
  );
  if (!verifiedToken) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_SESSION_EXPIRED",
      message: "当前会话已过期，请重新登录。",
    });
  }

  return verifiedToken.sessionId;
}

function createDualCookieHeaders(request: Request, sessionCookie: string) {
  const headers = new Headers();
  headers.append("Set-Cookie", sessionCookie);
  headers.append("Set-Cookie", createClearTransactionCookieHeader(request));
  return headers;
}

export async function beginLoginRedirect(input: {
  returnTo?: string;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const secret = requireSessionSecret(env.AUTH_SESSION_SECRET);
  const returnTo = resolveSafeReturnTo(input.request, input.returnTo);
  const transaction: OAuthTransactionPayload = {
    state: randomUUID(),
    nonce: randomUUID(),
    codeVerifier: randomBytes(32).toString("base64url"),
    returnTo,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  };

  await recordAuditEvent({
    requestId: input.requestId,
    userId: null,
    bizModule: "auth",
    action: "login.redirect",
    payload: {
      originHost: new URL(input.request.url).host,
      returnTo,
      clientId: env.AUTH_OAUTH_CLIENT_ID,
    },
  });

  return {
    provider: env.AUTH_PROVIDER,
    redirectTo: buildAuthorizeUrl(transaction),
    transactionCookieHeader: createTransactionCookieHeader(
      input.request,
      createOAuthTransactionCookieValue(transaction, secret),
      transaction.expiresAt,
    ),
  };
}

export async function completeOAuthCallback(input: {
  code?: string;
  state?: string;
  returnTo?: string;
  error?: string;
  errorDescription?: string;
  request: Request;
  requestId: string;
}) {
  const env = getAppEnv();
  const transaction = readOAuthTransaction(input.request);

  if (input.error) {
    throw new AppError({
      status: 401,
      code: mapUpstreamCallbackErrorCode(input.error),
      message: mapUpstreamCallbackErrorMessage(
        input.error,
        input.errorDescription,
      ),
      details: {
        upstreamError: input.error,
        upstreamErrorDescription: input.errorDescription ?? null,
      },
    });
  }

  if (!input.code || !input.state || !transaction) {
    throw new AppError({
      status: 400,
      code: "API_AUTH_CALLBACK_INVALID",
      message: "统一认证回调缺少必要参数或事务已失效。",
    });
  }

  if (transaction.state !== input.state) {
    throw new AppError({
      status: 400,
      code: "API_AUTH_CALLBACK_STATE_MISMATCH",
      message: "统一认证回调状态校验失败，请重新登录。",
    });
  }

  const tokenResponse = await exchangeAuthorizationCode({
    code: input.code,
    codeVerifier: transaction.codeVerifier,
  });
  const accessToken = tokenResponse.access_token;
  const userInfo = await fetchUserInfo(accessToken);
  const idTokenPayload = parseJwtPayload(tokenResponse.id_token);
  const userId = userInfo.sub?.trim();

  if (!userId || !looksLikeUuid(userId)) {
    throw new AppError({
      status: 502,
      code: "API_AUTH_SUBJECT_INVALID",
      message: "统一认证中心返回了非法用户标识。",
    });
  }

  const username =
    userInfo.preferred_username?.trim() ||
    (typeof idTokenPayload?.preferred_username === "string"
      ? idTokenPayload.preferred_username
      : null) ||
    userInfo.email?.trim() ||
    userId;
  const email =
    userInfo.email?.trim() ||
    (typeof idTokenPayload?.email === "string" ? idTokenPayload.email : null) ||
    null;
  const role = resolveUserRole(userInfo, idTokenPayload);
  const displayName = resolveDisplayName(userInfo, username, email);
  const upstreamSessionId =
    userInfo.sid?.trim() ||
    (typeof idTokenPayload?.sid === "string" ? idTokenPayload.sid : null) ||
    null;
  const expiresAt = resolveTokenExpiry(tokenResponse.expires_in);
  const refreshExpiresAt =
    typeof tokenResponse.refresh_expires_in === "number"
      ? resolveTokenExpiry(tokenResponse.refresh_expires_in)
      : null;

  await upsertUserProfile({
    userId,
    username,
    email,
    phone: userInfo.phone_number?.trim() || null,
    displayName,
  });

  const storedSession = await createStoredSession({
    sessionId: randomUUID(),
    userId,
    username,
    email,
    role,
    displayName,
    authProvider: env.AUTH_PROVIDER,
    isAdmin: role === "admin",
    accessToken,
    refreshToken: tokenResponse.refresh_token ?? null,
    idToken: tokenResponse.id_token ?? null,
    tokenType: tokenResponse.token_type ?? "Bearer",
    scope: tokenResponse.scope ?? null,
    upstreamSubject: userId,
    upstreamSessionId,
    expiresAt,
    refreshExpiresAt,
    metadata: {
      nonce: transaction.nonce,
    },
  });

  const storedSessionExpiresAt = storedSession.expiresAt;
  const sessionToken = createSessionToken({
    sessionId: storedSession.sessionId,
    expiresAt: storedSessionExpiresAt,
    secret: requireSessionSecret(env.AUTH_SESSION_SECRET),
  });

  await recordAuditEvent({
    requestId: input.requestId,
    userId,
    bizModule: "auth",
    action: "callback.exchange",
    payload: {
      sessionId: storedSession.sessionId,
      upstreamSessionId,
      originHost: new URL(input.request.url).host,
    },
  });

  return {
    session: toAppSession(storedSession),
    redirectTo: resolveSafeReturnTo(
      input.request,
      transaction.returnTo || input.returnTo,
    ),
    responseHeaders: createDualCookieHeaders(
      input.request,
      createSessionCookieHeader(
        input.request,
        sessionToken,
        storedSessionExpiresAt,
      ),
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
  const storedSession = currentSession?.sessionId
    ? await readStoredSession(currentSession.sessionId)
    : null;

  if (currentSession?.sessionId) {
    await revokeStoredSession(currentSession.sessionId);
  }
  await revokeRefreshToken(storedSession?.refreshToken);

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
  const sessionId = requireSessionIdFromCookie(input.request);
  const storedSession = await readStoredSession(sessionId);

  if (!storedSession || !storedSession.refreshToken) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_SESSION_EXPIRED",
      message: "当前会话已过期，请重新登录。",
    });
  }

  const tokenResponse = await refreshOAuthTokens(storedSession.refreshToken);
  const expiresAt = resolveTokenExpiry(tokenResponse.expires_in);
  const refreshExpiresAt =
    typeof tokenResponse.refresh_expires_in === "number"
      ? resolveTokenExpiry(tokenResponse.refresh_expires_in)
      : storedSession.refreshExpiresAt;
  const refreshed = await updateStoredSession({
    sessionId,
    username: storedSession.username,
    email: storedSession.email,
    role: storedSession.role,
    displayName: storedSession.displayName,
    authProvider: storedSession.authProvider,
    isAdmin: storedSession.isAdmin,
    accessToken: tokenResponse.access_token,
    refreshToken: tokenResponse.refresh_token ?? storedSession.refreshToken,
    idToken: tokenResponse.id_token ?? storedSession.idToken,
    tokenType: tokenResponse.token_type ?? storedSession.tokenType,
    scope: tokenResponse.scope ?? storedSession.scope,
    upstreamSubject: storedSession.upstreamSubject,
    upstreamSessionId: storedSession.upstreamSessionId,
    expiresAt,
    refreshExpiresAt,
    metadata: storedSession.metadata,
  });

  if (!refreshed) {
    throw new AppError({
      status: 401,
      code: "API_AUTH_SESSION_EXPIRED",
      message: "当前会话已过期，请重新登录。",
    });
  }

  const refreshedExpiresAt = refreshed.expiresAt;
  const token = createSessionToken({
    sessionId: refreshed.sessionId,
    expiresAt: refreshedExpiresAt,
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
      refreshedExpiresAt,
    ),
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
