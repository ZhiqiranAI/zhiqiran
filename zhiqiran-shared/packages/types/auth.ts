export type AuthUserRole = "student" | "parent" | "teacher" | "admin";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  phone: string | null;
  displayName: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  phone: string | null;
  locale: string;
  defaultLanguage: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  sessionId?: string | null;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  role?: AuthUserRole | null;
  displayName?: string | null;
  expiresAt?: string | null;
  authProvider?: string | null;
  isAdmin?: boolean;
}
