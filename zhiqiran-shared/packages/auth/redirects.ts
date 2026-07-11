export interface SanitizeReturnToOptions {
  returnTo?: string | null;
  allowedOrigins?: string[];
  fallbackUrl: string;
}

export interface BuildAuthRedirectOptions {
  authBaseUrl: string;
  returnTo?: string | null;
}

function isAllowedOrigin(origin: string, allowedOrigins: string[]) {
  return allowedOrigins.includes(origin);
}

export function sanitizeReturnTo(options: SanitizeReturnToOptions) {
  const fallbackUrl = new URL(options.fallbackUrl).toString();
  const allowedOrigins = options.allowedOrigins ?? [];

  if (!options.returnTo) {
    return fallbackUrl;
  }

  try {
    const normalized = new URL(options.returnTo, fallbackUrl);
    if (!isAllowedOrigin(normalized.origin, allowedOrigins)) {
      return fallbackUrl;
    }

    return normalized.toString();
  } catch {
    return fallbackUrl;
  }
}

export function buildLoginRedirectUrl(options: BuildAuthRedirectOptions) {
  const url = new URL("/api/auth/login", options.authBaseUrl);
  if (options.returnTo) {
    url.searchParams.set("returnTo", options.returnTo);
  }

  return url.toString();
}

export function buildLogoutRedirectUrl(options: BuildAuthRedirectOptions) {
  const url = new URL("/api/auth/logout", options.authBaseUrl);
  if (options.returnTo) {
    url.searchParams.set("returnTo", options.returnTo);
  }

  return url.toString();
}
