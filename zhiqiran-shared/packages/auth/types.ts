import type { AuthSessionResponse, AuthUserRole } from "@zhiqiran/types/auth";

export interface NormalizedAuthSession extends AuthSessionResponse {
  sessionId: string | null;
  role: AuthUserRole | null;
  displayName: string;
  expiresAt: string | null;
  authProvider: string | null;
  isAdmin: boolean;
}

export interface RequestIdentity {
  sessionId?: string | null;
  userId: string | null;
  username: string | null;
  // Optional display contact, never used as a login credential.
  email?: string | null;
  role?: AuthUserRole | null;
  displayName?: string | null;
  expiresAt?: string | null;
  isAuthenticated: boolean;
  authProvider?: string | null;
  isAdmin?: boolean;
}

export type { AuthSessionResponse, AuthUserRole };
