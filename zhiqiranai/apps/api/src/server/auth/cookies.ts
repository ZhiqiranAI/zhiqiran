import { getAppEnv } from "#/server/core/env";

export function resolveRequestProtocol(request: Request) {
  const url = new URL(request.url);
  return (
    request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")
  );
}

export function shouldUseSecureCookie(request: Request) {
  const env = getAppEnv();
  const protocol = resolveRequestProtocol(request);
  return env.NODE_ENV === "production" || protocol === "https";
}

export function serializeCookie(input: {
  name: string;
  value: string;
  path?: string;
  domain?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Lax" | "Strict" | "None";
  expires?: string;
  maxAge?: number;
}) {
  const parts = [`${input.name}=${encodeURIComponent(input.value)}`];

  if (input.path) {
    parts.push(`Path=${input.path}`);
  }

  if (input.domain) {
    parts.push(`Domain=${input.domain}`);
  }

  if (typeof input.maxAge === "number") {
    parts.push(`Max-Age=${input.maxAge}`);
  }

  if (input.expires) {
    parts.push(`Expires=${new Date(input.expires).toUTCString()}`);
  }

  if (input.httpOnly) {
    parts.push("HttpOnly");
  }

  if (input.secure) {
    parts.push("Secure");
  }

  if (input.sameSite) {
    parts.push(`SameSite=${input.sameSite}`);
  }

  return parts.join("; ");
}

export function readCookie(request: Request, name: string) {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";").map((item) => item.trim());
  const match = cookies.find((item) => item.startsWith(`${name}=`));

  if (!match) {
    return null;
  }

  return decodeURIComponent(match.slice(name.length + 1));
}

export function createSessionCookieHeader(
  request: Request,
  token: string,
  expiresAt: string,
) {
  const env = getAppEnv();

  return serializeCookie({
    name: env.AUTH_COOKIE_NAME,
    value: token,
    path: "/",
    domain: env.AUTH_COOKIE_DOMAIN || undefined,
    httpOnly: true,
    secure: shouldUseSecureCookie(request),
    sameSite: "Lax",
    expires: expiresAt,
  });
}

export function createClearSessionCookieHeader(request: Request) {
  const env = getAppEnv();

  return serializeCookie({
    name: env.AUTH_COOKIE_NAME,
    value: "",
    path: "/",
    domain: env.AUTH_COOKIE_DOMAIN || undefined,
    httpOnly: true,
    secure: shouldUseSecureCookie(request),
    sameSite: "Lax",
    maxAge: 0,
    expires: new Date(0).toISOString(),
  });
}
