import {
  buildLoginRedirectUrl as buildAuthLoginRedirectUrl,
  buildLogoutRedirectUrl as buildAuthLogoutRedirectUrl,
  sanitizeReturnTo,
} from "./redirects";
import {
  buildAnonymousAuthSession,
  normalizeAuthSessionPayload,
} from "./session";

export interface ServerAuthRuntimeConfig {
  authBaseUrl: string | null;
  authApiBaseUrl: string | null;
  sessionEndpoint: string | null;
}

interface ServerAuthOptions {
  env?: Record<string, string | undefined>;
}

interface ServerAuthRedirectOptions extends ServerAuthOptions {
  fallbackPath: string;
  returnTo?: string | null;
}

function trimEnvValue(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function resolveServerRequestOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const forwardedHost =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    request.headers.get("x-real-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");

  if (forwardedHost) {
    return `${forwardedProto ?? requestUrl.protocol.replace(":", "")}://${forwardedHost}`;
  }

  return requestUrl.origin;
}

export function getServerAuthRuntimeConfig(
  options: ServerAuthOptions = {},
): ServerAuthRuntimeConfig {
  const env = options.env ?? process.env;
  const authBaseUrl = trimEnvValue(env.AUTH_BASE_URL);
  const authApiBaseUrl = trimEnvValue(env.AUTH_API_BASE_URL) ?? authBaseUrl;

  return {
    authBaseUrl,
    authApiBaseUrl,
    sessionEndpoint: authApiBaseUrl
      ? `${authApiBaseUrl.replace(/\/+$/, "")}/api/auth/session`
      : null,
  };
}

function getAllowedOrigins(request: Request, options: ServerAuthOptions = {}) {
  const env = options.env ?? process.env;
  const currentOrigin = resolveServerRequestOrigin(request);
  const configuredOrigins =
    trimEnvValue(env.AUTH_ALLOWED_RETURN_TO_ORIGINS)
      ?.split(",")
      .map((item) => item.trim())
      .filter(Boolean) ?? [];

  return [currentOrigin, ...configuredOrigins]
    .map((item) => {
      try {
        return new URL(item).origin;
      } catch {
        return null;
      }
    })
    .filter(Boolean) as string[];
}

function resolveSafeReturnTo(
  request: Request,
  options: ServerAuthRedirectOptions,
) {
  const origin = resolveServerRequestOrigin(request);
  const fallbackUrl = new URL(options.fallbackPath, origin).toString();

  return sanitizeReturnTo({
    returnTo: options.returnTo,
    allowedOrigins: getAllowedOrigins(request, options),
    fallbackUrl,
  });
}

export async function readServerAuthSession(
  request: Request,
  options: ServerAuthOptions = {},
) {
  const { sessionEndpoint } = getServerAuthRuntimeConfig(options);
  if (!sessionEndpoint) {
    return buildAnonymousAuthSession();
  }

  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  const authorization = request.headers.get("authorization");

  if (cookie) {
    headers.set("cookie", cookie);
  }

  if (authorization) {
    headers.set("authorization", authorization);
  }

  const response = await fetch(sessionEndpoint, {
    cache: "no-store",
    headers,
  }).catch(() => null);

  if (!response?.ok) {
    return buildAnonymousAuthSession();
  }

  return (
    normalizeAuthSessionPayload(await response.json()) ??
    buildAnonymousAuthSession()
  );
}

export function buildServerLoginRedirectUrl(
  request: Request,
  options: ServerAuthRedirectOptions,
) {
  const { authBaseUrl } = getServerAuthRuntimeConfig(options);
  if (!authBaseUrl) {
    throw new Error("尚未配置 AUTH_BASE_URL，当前无法跳转到统一认证登录入口。");
  }

  return buildAuthLoginRedirectUrl({
    authBaseUrl,
    returnTo: resolveSafeReturnTo(request, options),
  });
}

export function buildServerLogoutRedirectUrl(
  request: Request,
  options: ServerAuthRedirectOptions,
) {
  const { authBaseUrl } = getServerAuthRuntimeConfig(options);
  if (!authBaseUrl) {
    throw new Error("尚未配置 AUTH_BASE_URL，当前无法跳转到统一认证登出入口。");
  }

  return buildAuthLogoutRedirectUrl({
    authBaseUrl,
    returnTo: resolveSafeReturnTo(request, options),
  });
}
