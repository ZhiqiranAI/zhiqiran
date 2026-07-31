import type { SharedAuthSession, SharedAuthUserRole } from "@zhiqiranxyz/core";

export type AppUserRole = SharedAuthUserRole;

export type AppAuthSession = SharedAuthSession;

export interface AppRequestIdentity {
  sessionId: string | null;
  userId: string | null;
  username: string | null;
  phone: string | null;
  email: string | null;
  role: AppUserRole | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
}
