import type { AuthSessionResponse, AuthUserRole } from "@zhiqiran/types/auth";

export interface RequestIdentity {
  sessionId?: string | null;
  userId: string | null;
  email: string | null;
  role?: AuthUserRole | null;
  displayName?: string | null;
  expiresAt?: string | null;
  isAuthenticated: boolean;
  authProvider?: string | null;
  isAdmin?: boolean;
}

export type { AuthSessionResponse, AuthUserRole };
