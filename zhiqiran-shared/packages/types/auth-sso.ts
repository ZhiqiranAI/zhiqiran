export type AuthRegisterSource = "manual" | "wechat";

export type AuthAccountStatus =
  | "active"
  | "locked"
  | "disabled"
  | "pending_register";

export type VerificationChannel = "sms";

export type VerificationPurpose = "register" | "login" | "bind_phone" | "reset_password";

export interface AuthAccount {
  id: string;
  profileId: string | null;
  username: string;
  phone: string | null;
  email: string | null;
  displayName: string;
  registerSource: AuthRegisterSource;
  status: AuthAccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AuthPasswordCredential {
  accountId: string;
  passwordHash: string;
  passwordAlgo: string;
  passwordSetAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthWechatIdentity {
  id: string;
  accountId: string;
  unionId: string;
  openId: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthVerificationChallenge {
  id: string;
  channel: VerificationChannel;
  target: string;
  purpose: VerificationPurpose;
  codeHash: string;
  status: "pending" | "verified" | "expired" | "consumed" | "revoked";
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  verifiedAt: string | null;
  consumedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface SsoOAuthClient {
  clientId: string;
  clientSecretHash: string | null;
  displayName: string;
  redirectUris: string[];
  allowedScopes: string[];
  firstParty: boolean;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  createdAt: string;
  updatedAt: string;
}

export interface SsoAuthorizationCodeRecord {
  id: string;
  codeHash: string;
  clientId: string;
  accountId: string;
  redirectUri: string;
  scope: string;
  nonce: string | null;
  codeChallenge: string | null;
  codeChallengeMethod: string | null;
  expiresAt: string;
  consumedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface SsoRefreshTokenRecord {
  id: string;
  tokenHash: string;
  clientId: string;
  accountId: string;
  sessionId: string | null;
  scope: string;
  expiresAt: string;
  rotatedFromTokenId: string | null;
  revokedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
