interface SiteAuthSession {
  sessionId?: string | null;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  role?: "student" | "parent" | "teacher" | "admin" | null;
  displayName?: string | null;
  expiresAt?: string | null;
  authProvider?: string | null;
  isAdmin?: boolean;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
}

function trimEnvValue(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function resolveRequestOrigin(request: Request) {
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

function getAuthRuntimeConfig() {
  const authBaseUrl = trimEnvValue(process.env.AUTH_BASE_URL);
  const authApiBaseUrl =
    trimEnvValue(process.env.AUTH_API_BASE_URL) ?? authBaseUrl;

  return {
    authBaseUrl,
    authApiBaseUrl,
    sessionEndpoint: authApiBaseUrl
      ? `${authApiBaseUrl.replace(/\/+$/, "")}/api/auth/session`
      : null,
  };
}

function buildAnonymousSession(): SiteAuthSession {
  return {
    authenticated: false,
    userId: null,
    email: null,
  };
}

async function readJson<T>(response: Response) {
  return (await response.json().catch(() => null)) as ApiEnvelope<T> | T | null;
}

function unwrapSessionPayload(input: ApiEnvelope<SiteAuthSession> | SiteAuthSession | null) {
  if (!input) {
    return null;
  }

  if ("data" in input && typeof input === "object") {
    return input.data ?? null;
  }

  if ("authenticated" in input) {
    return input;
  }

  return null;
}

function resolveSafeReturnTo(request: Request, returnTo: string | null | undefined) {
  const siteOrigin = resolveRequestOrigin(request);
  const fallback = new URL("/", siteOrigin).toString();

  if (!returnTo) {
    return fallback;
  }

  try {
    const candidate = new URL(returnTo, siteOrigin);
    const allowedOrigins = new Set(
      [
        siteOrigin,
        trimEnvValue(process.env.AUTH_ALLOWED_RETURN_TO_ORIGINS)?.split(",") ?? [],
      ]
        .flat()
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => {
          try {
            return new URL(item).origin;
          } catch {
            return null;
          }
        })
        .filter(Boolean) as string[],
    );

    if (!allowedOrigins.has(candidate.origin)) {
      return fallback;
    }

    return candidate.toString();
  } catch {
    return fallback;
  }
}

export async function readAppSession(request: Request): Promise<SiteAuthSession> {
  const { sessionEndpoint } = getAuthRuntimeConfig();
  if (!sessionEndpoint) {
    return buildAnonymousSession();
  }

  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  if (cookie) {
    headers.set("cookie", cookie);
  }

  const authorization = request.headers.get("authorization");
  if (authorization) {
    headers.set("authorization", authorization);
  }

  const response = await fetch(sessionEndpoint, {
    cache: "no-store",
    headers,
  }).catch(() => null);

  if (!response?.ok) {
    return buildAnonymousSession();
  }

  return unwrapSessionPayload(await readJson<SiteAuthSession>(response)) ?? buildAnonymousSession();
}

export function buildLoginRedirectUrl(
  request: Request,
  returnTo: string | null | undefined,
) {
  const { authBaseUrl } = getAuthRuntimeConfig();
  if (!authBaseUrl) {
    throw new Error("尚未配置 AUTH_BASE_URL，当前无法跳转到统一认证登录入口。");
  }

  const url = new URL("/login", authBaseUrl);
  url.searchParams.set("returnTo", resolveSafeReturnTo(request, returnTo));
  return url.toString();
}

export function buildLogoutRedirectUrl(
  request: Request,
  returnTo: string | null | undefined,
) {
  const { authBaseUrl } = getAuthRuntimeConfig();
  if (!authBaseUrl) {
    throw new Error("尚未配置 AUTH_BASE_URL，当前无法跳转到统一认证登出入口。");
  }

  const url = new URL("/logout", authBaseUrl);
  url.searchParams.set("returnTo", resolveSafeReturnTo(request, returnTo));
  return url.toString();
}
