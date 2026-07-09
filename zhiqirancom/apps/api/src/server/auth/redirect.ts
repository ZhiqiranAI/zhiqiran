import { sanitizeReturnTo } from "@zhiqiran/auth/redirects";

import { getAllowedReturnToOrigins, getAppEnv } from "#/server/core/env";

function toOrigin(value: string) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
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

export function resolveAllowedReturnToOrigins(request: Request) {
  const env = getAppEnv();
  const candidates = [
    resolveRequestOrigin(request),
    env.AUTH_BASE_URL,
    ...getAllowedReturnToOrigins(),
  ];

  return Array.from(
    new Set(candidates.map((item) => toOrigin(item)).filter(Boolean)),
  ) as string[];
}

export function resolveSafeReturnTo(
  request: Request,
  returnTo: string | undefined,
  fallbackPath = "/",
) {
  const fallbackUrl = new URL(
    fallbackPath,
    getAppEnv().AUTH_BASE_URL,
  ).toString();

  return sanitizeReturnTo({
    returnTo,
    allowedOrigins: resolveAllowedReturnToOrigins(request),
    fallbackUrl,
  });
}
