import { getAllowedReturnToOrigins } from "@/server/core/env";

const DEFAULT_RETURN_TO = "https://www.zhiqiran.xyz/";

function resolveRequestOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    requestUrl.host;
  const protocol =
    request.headers.get("x-forwarded-proto") ?? requestUrl.protocol.replace(":", "");

  return `${protocol}://${host}`;
}

function resolveDefaultReturnTo() {
  const allowedOrigins = getAllowedReturnToOrigins();
  if (allowedOrigins.length > 0) {
    return `${allowedOrigins[0].replace(/\/+$/, "")}/`;
  }

  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3010/";
  }

  return DEFAULT_RETURN_TO;
}

export function resolveSafeReturnTo(
  request: Request,
  returnTo?: string | null,
  fallbackPath = "/",
) {
  if (!returnTo?.trim()) {
    return new URL(fallbackPath, resolveDefaultReturnTo()).toString();
  }

  try {
    const resolved = new URL(returnTo, resolveRequestOrigin(request));
    const allowedOrigins = new Set(getAllowedReturnToOrigins());

    if (allowedOrigins.size === 0) {
      return resolved.toString();
    }

    if (allowedOrigins.has(resolved.origin)) {
      return resolved.toString();
    }
  } catch {
    const fallback = new URL(fallbackPath, resolveDefaultReturnTo());
    return fallback.toString();
  }

  const fallback = new URL(fallbackPath, resolveDefaultReturnTo());
  return fallback.toString();
}
