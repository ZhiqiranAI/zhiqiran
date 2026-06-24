import type { AuthSessionResponse } from "@zhiqiran/types/auth";

export interface RequestIdentity {
  userId: string | null;
  email: string | null;
  isAuthenticated: boolean;
  authProvider?: "cloudbase";
  isAdmin?: boolean;
}

export type { AuthSessionResponse };
