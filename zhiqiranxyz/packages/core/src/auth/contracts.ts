import type { AuthSmsScene } from "./constants";

export type SharedAuthUserRole = "student" | "parent" | "teacher" | "admin";

export interface SharedAuthSession {
  sessionId: string | null;
  authenticated: boolean;
  userId: string | null;
  username: string | null;
  phone: string | null;
  email: string | null;
  role: SharedAuthUserRole | null;
  displayName: string;
  expiresAt: string | null;
  authProvider: string | null;
  isAdmin: boolean;
}

export interface SharedAuthSessionSummary {
  readonly sessionId?: string | null;
  readonly authenticated: boolean;
  readonly userId: string | null;
  readonly username: string | null;
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly role?: SharedAuthUserRole | null;
  readonly displayName?: string | null;
  readonly expiresAt?: string | null;
  readonly authProvider?: string | null;
  readonly isAdmin?: boolean;
}

export interface ApiSuccessEnvelope<T> {
  readonly success: true;
  readonly requestId: string;
  readonly data: T;
}

export interface ApiFailureEnvelope {
  readonly success: false;
  readonly requestId: string;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: Record<string, unknown> | null;
  };
}

export interface FrontchannelLogoutRelayPayload {
  readonly source: "auth-center";
  readonly clearedAt: string;
  readonly signalKey: string;
}

export interface SmsSendCodeInput {
  readonly phone: string;
  readonly scene: AuthSmsScene;
}

export interface LoginInput {
  readonly phone: string;
  readonly password: string;
  readonly returnTo?: string;
}

export interface RegisterInput extends LoginInput {
  readonly smsCode: string;
  readonly displayName?: string;
}

export interface ResetPasswordInput {
  readonly phone: string;
  readonly smsCode: string;
  readonly newPassword: string;
  readonly returnTo?: string;
}

export interface LogoutInput {
  readonly returnTo?: string;
}
