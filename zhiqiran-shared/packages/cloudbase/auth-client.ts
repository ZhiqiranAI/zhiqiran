import type { AuthSessionResponse } from "@zhiqiran/types/auth";
import type { CloudbasePublicConfig } from "./config";

export interface CloudbaseAuthSessionPayload extends AuthSessionResponse {
  role?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
}

export interface CloudbaseAuthUser {
  id: string;
  email: string | null;
  app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
}

export interface CloudbaseAuthUserResult {
  data: {
    user: CloudbaseAuthUser | null;
  };
}

export interface CloudbaseAuthClient {
  config: CloudbasePublicConfig;
  auth: {
    getSession(): Promise<CloudbaseAuthSessionPayload>;
    getUser(): Promise<CloudbaseAuthUserResult>;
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
  session: CloudbaseAuthSessionPayload | null | undefined,
): CloudbaseAuthUser | null {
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
    email: session.email ?? null,
    app_metadata: appMetadata,
    user_metadata: userMetadata,
  };
}

export function createCloudbaseAuthClient(
  config: CloudbasePublicConfig,
  getSession: () => Promise<CloudbaseAuthSessionPayload>,
): CloudbaseAuthClient {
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
