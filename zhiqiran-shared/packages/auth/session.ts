import type {
  AuthSessionResponse,
  AuthUserRole,
  NormalizedAuthSession,
  RequestIdentity,
} from "./types";

interface AuthSessionEnvelope {
  success?: boolean;
  data?: AuthSessionResponse | null;
  error?: unknown;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeOptionalString(value: unknown) {
  return typeof value === "string" ? value : null;
}

function normalizeOptionalBoolean(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

export function normalizeAuthRole(
  value: unknown,
  fallbackRole: AuthUserRole | null = null,
): AuthUserRole | null {
  switch (value) {
    case "student":
    case "parent":
    case "teacher":
    case "admin":
      return value;
    default:
      return fallbackRole;
  }
}

export function buildAnonymousAuthSession(): NormalizedAuthSession {
  return {
    sessionId: null,
    authenticated: false,
    userId: null,
    username: null,
    email: null,
    role: null,
    displayName: "访客",
    expiresAt: null,
    authProvider: null,
    isAdmin: false,
  };
}

export function resolveAuthDisplayName(
  displayName: string | null | undefined,
  username: string | null | undefined,
  fallback = "已登录用户",
) {
  const trimmedDisplayName = displayName?.trim();
  if (trimmedDisplayName) {
    return trimmedDisplayName;
  }

  const trimmedUsername = username?.trim();
  if (trimmedUsername) {
    return trimmedUsername;
  }

  return fallback;
}

export function unwrapAuthSessionPayload(
  input: AuthSessionResponse | AuthSessionEnvelope | null | undefined,
) {
  if (!input || !isObjectRecord(input)) {
    return null;
  }

  if ("data" in input) {
    return input.data ?? null;
  }

  if ("authenticated" in input) {
    return input as unknown as AuthSessionResponse;
  }

  return null;
}

export function normalizeAuthSessionPayload(
  input: unknown,
): NormalizedAuthSession | null {
  const payload = unwrapAuthSessionPayload(
    input as unknown as AuthSessionResponse | AuthSessionEnvelope | null | undefined,
  );

  if (!payload || !isObjectRecord(payload)) {
    return null;
  }

  if (typeof payload.authenticated !== "boolean") {
    return null;
  }

  const authenticated = payload.authenticated;
  const userId = normalizeOptionalString(payload.userId);
  if (authenticated && !userId) {
    return null;
  }

  const appMetadata = isObjectRecord(payload.app_metadata)
    ? payload.app_metadata
    : null;
  const userMetadata = isObjectRecord(payload.user_metadata)
    ? payload.user_metadata
    : null;
  const role = normalizeAuthRole(
    payload.role ??
      (typeof appMetadata?.role === "string" ? appMetadata.role : null) ??
      (typeof userMetadata?.role === "string" ? userMetadata.role : null),
    authenticated ? "student" : null,
  );
  const username =
    normalizeOptionalString(payload.username) ??
    normalizeOptionalString(payload.email);
  const email = normalizeOptionalString(payload.email);
  const displayName = resolveAuthDisplayName(
    normalizeOptionalString(payload.displayName) ??
      (typeof userMetadata?.displayName === "string"
        ? userMetadata.displayName
        : null) ??
      (typeof userMetadata?.name === "string" ? userMetadata.name : null),
    username,
    authenticated ? "已登录用户" : "访客",
  );

  return {
    sessionId: normalizeOptionalString(payload.sessionId),
    authenticated,
    userId,
    username,
    email,
    role,
    displayName,
    expiresAt: normalizeOptionalString(payload.expiresAt),
    authProvider: normalizeOptionalString(payload.authProvider),
    isAdmin: Boolean(
      normalizeOptionalBoolean(payload.isAdmin) || role === "admin",
    ),
  };
}

export function buildRequestIdentity(
  session: AuthSessionResponse | NormalizedAuthSession | null | undefined,
): RequestIdentity {
  const normalized =
    normalizeAuthSessionPayload(session) ?? buildAnonymousAuthSession();

  return {
    sessionId: normalized.sessionId,
    userId: normalized.userId,
    username: normalized.username,
    email: normalized.email,
    role: normalized.role,
    displayName: normalized.displayName,
    expiresAt: normalized.expiresAt,
    isAuthenticated: Boolean(normalized.authenticated && normalized.userId),
    authProvider: normalized.authProvider,
    isAdmin: normalized.isAdmin,
  };
}

export function isAuthenticatedSession(
  session:
    | AuthSessionResponse
    | NormalizedAuthSession
    | null
    | undefined,
) {
  const normalized = normalizeAuthSessionPayload(session);
  return Boolean(normalized?.authenticated && normalized.userId);
}
