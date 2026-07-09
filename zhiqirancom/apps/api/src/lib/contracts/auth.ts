export type AppUserRole = "student" | "parent" | "teacher" | "admin";

export interface AppAuthSession {
  sessionId: string | null;
  authenticated: boolean;
  userId: string | null;
  username: string | null;
  email?: string | null;
  role: AppUserRole | null;
  displayName: string;
  expiresAt: string | null;
  authProvider: string | null;
  isAdmin: boolean;
}

export interface AppRequestIdentity {
  sessionId: string | null;
  userId: string | null;
  username: string | null;
  email?: string | null;
  role: AppUserRole | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
}
