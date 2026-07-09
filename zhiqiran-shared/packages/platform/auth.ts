import type { PlatformRuntimeConfig } from "./config-base";

export interface PlatformAuthSessionPayload {
  authenticated: boolean;
  userId: string | null;
  username: string | null;
  email?: string | null;
  role?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
  expiresAt?: string | null;
  displayName?: string | null;
  authProvider?: string | null;
  isAdmin?: boolean;
}

export interface PlatformAuthUser {
  id: string;
  username: string | null;
  email?: string | null;
  app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
}

export interface PlatformAuthUserResult {
  data: {
    user: PlatformAuthUser | null;
  };
}

export interface PlatformAuthClient {
  config: PlatformRuntimeConfig;
  auth: {
    getSession(): Promise<PlatformAuthSessionPayload>;
    getUser(): Promise<PlatformAuthUserResult>;
  };
}

function normalizeMetadata(
  value: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!value || Array.isArray(value)) {
    return {};
  }

  return { ...value };
}

function mapSessionToUser(
  session: PlatformAuthSessionPayload | null | undefined,
): PlatformAuthUser | null {
  if (!session?.authenticated || !session.userId) {
    return null;
  }

  const appMetadata = normalizeMetadata(session.app_metadata);
  const userMetadata = normalizeMetadata(session.user_metadata);

  if (
    typeof session.role === "string" &&
    session.role.length > 0 &&
    appMetadata.role === undefined &&
    userMetadata.role === undefined
  ) {
    userMetadata.role = session.role;
  }

  return {
    id: session.userId,
    username: session.username ?? session.email ?? null,
    email: session.email ?? null,
    app_metadata: appMetadata,
    user_metadata: userMetadata,
  };
}

export function createPlatformAuthClient(
  config: PlatformRuntimeConfig,
  getSession: () => Promise<PlatformAuthSessionPayload>,
): PlatformAuthClient {
  return {
    config,
    auth: {
      getSession,
      async getUser() {
        const session = await getSession();
        return {
          data: {
            user: mapSessionToUser(session),
          },
        };
      },
    },
  };
}
