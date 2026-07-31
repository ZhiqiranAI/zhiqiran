export const AUTH_DEFAULT_LOGIN_PATH = "/login";
export const AUTH_DEFAULT_REGISTER_PATH = "/register";
export const AUTH_DEFAULT_FORGOT_PASSWORD_PATH = "/forgot-password";
export const AUTH_DEFAULT_LOGGED_OUT_PATH = "/logged-out";
export const AUTH_DEFAULT_SESSION_ENDPOINT = "/api/auth/session";
export const AUTH_DEFAULT_FRONTCHANNEL_FANOUT_PATH = "/frontchannel-logout";
export const AUTH_FRONTCHANNEL_LOGOUT_PATH = "/auth/frontchannel-logout";
export const AUTH_FRONTCHANNEL_LOGOUT_ENDPOINT = "/api/auth/frontchannel-logout";
export const AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY =
  "zhiqiranxyz.auth.frontchannel-logout";

export const AUTH_SMS_SCENES = ["register", "reset_password"] as const;

export type AuthSmsScene = (typeof AUTH_SMS_SCENES)[number];

export const AUTH_ERROR_CODES = {
  accountConflict: "API_AUTH_ACCOUNT_CONFLICT",
  configMissing: "API_AUTH_CONFIG_MISSING",
  invalidCredentials: "API_AUTH_INVALID_CREDENTIALS",
  passwordReused: "API_AUTH_PASSWORD_REUSED",
  passwordWeak: "API_AUTH_PASSWORD_WEAK",
  forbidden: "API_AUTH_FORBIDDEN",
  phoneNotFound: "API_AUTH_PHONE_NOT_FOUND",
  phoneTaken: "API_AUTH_PHONE_TAKEN",
  required: "API_AUTH_REQUIRED",
  sessionAnomalous: "API_AUTH_SESSION_ANOMALOUS",
  sessionExpired: "API_AUTH_SESSION_EXPIRED",
  sessionMissing: "API_AUTH_SESSION_MISSING",
  smsChallengeNotFound: "API_AUTH_SMS_CHALLENGE_NOT_FOUND",
  smsCodeExpired: "API_AUTH_SMS_CODE_EXPIRED",
  smsCodeInvalid: "API_AUTH_SMS_CODE_INVALID",
  smsCodeTooManyAttempts: "API_AUTH_SMS_CODE_TOO_MANY_ATTEMPTS",
  smsSendCooldown: "API_AUTH_SMS_SEND_COOLDOWN",
  smsRateLimited: "API_AUTH_SMS_RATE_LIMITED",
  smsConfigMissing: "API_SMS_CONFIG_MISSING",
  smsTemplateMissing: "API_SMS_TEMPLATE_MISSING",
  smsSendFailed: "API_SMS_SEND_FAILED",
} as const;

export type AuthErrorCode =
  (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];
