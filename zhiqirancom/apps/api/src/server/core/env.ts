import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_APP_NAME: z.string().default("@zhiqiran/api"),
  AUTH_PROVIDER: z.string().trim().default("zhiqiran_auth"),
  AUTH_BASE_URL: z.string().trim().default("http://localhost:3010"),
  AUTH_API_BASE_URL: z.string().trim().default("http://localhost:3010"),
  AUTH_ISSUER: z.string().trim().default("http://localhost:3010"),
  AUTH_LOGIN_ENTRY_URL: z
    .string()
    .trim()
    .default("http://localhost:3010/login"),
  AUTH_REGISTER_ENTRY_URL: z
    .string()
    .trim()
    .default("http://localhost:3010/register"),
  AUTH_COOKIE_NAME: z.string().trim().default("zhiqiran_session"),
  AUTH_COOKIE_DOMAIN: z.string().trim().default(".zhiqiran.ai"),
  AUTH_SESSION_SECRET: z.string().trim().default("dev-session-secret"),
  AUTH_TANSTACK_AUTH_SECRET: z.string().trim().optional(),
  AUTH_OAUTH_JWT_KID: z.string().trim().default("zr-sso-dev-rs256"),
  AUTH_OAUTH_CLIENTS_JSON: z.string().trim().default(""),
  AUTH_OAUTH_CODE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  AUTH_OAUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(900),
  AUTH_OAUTH_REFRESH_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24 * 30),
  AUTH_ALLOWED_RETURN_TO_ORIGINS: z.string().trim().default(""),
  AUTH_WECHAT_CLIENT_ID: z.string().trim().optional(),
  AUTH_WECHAT_CLIENT_SECRET: z.string().trim().optional(),
  AUTH_WECHAT_REDIRECT_URI: z.string().trim().optional(),
  AUTH_SMS_ALIYUN_ACCESS_KEY_ID: z.string().trim().optional(),
  AUTH_SMS_ALIYUN_ACCESS_KEY_SECRET: z.string().trim().optional(),
  AUTH_SMS_ALIYUN_SIGN_NAME: z.string().trim().optional(),
  AUTH_SMS_ALIYUN_TEMPLATE_CODE: z.string().trim().optional(),
  AUTH_SMS_CODE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  AUTH_SMS_SEND_COOLDOWN_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(60),
  AUTH_SMS_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  AUTH_DEMO_USER_PHONE: z.string().trim().default("13800138000"),
  DATABASE_URL: z.string().trim().optional(),
});

const parsedEnv = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  API_APP_NAME: process.env.API_APP_NAME,
  AUTH_PROVIDER: process.env.AUTH_PROVIDER,
  AUTH_BASE_URL: process.env.AUTH_BASE_URL,
  AUTH_API_BASE_URL: process.env.AUTH_API_BASE_URL,
  AUTH_ISSUER: process.env.AUTH_ISSUER,
  AUTH_LOGIN_ENTRY_URL: process.env.AUTH_LOGIN_ENTRY_URL,
  AUTH_REGISTER_ENTRY_URL: process.env.AUTH_REGISTER_ENTRY_URL,
  AUTH_COOKIE_NAME: process.env.AUTH_COOKIE_NAME,
  AUTH_COOKIE_DOMAIN: process.env.AUTH_COOKIE_DOMAIN,
  AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET,
  AUTH_TANSTACK_AUTH_SECRET: process.env.AUTH_TANSTACK_AUTH_SECRET,
  AUTH_OAUTH_JWT_KID: process.env.AUTH_OAUTH_JWT_KID,
  AUTH_OAUTH_CLIENTS_JSON: process.env.AUTH_OAUTH_CLIENTS_JSON,
  AUTH_OAUTH_CODE_TTL_SECONDS: process.env.AUTH_OAUTH_CODE_TTL_SECONDS,
  AUTH_OAUTH_ACCESS_TOKEN_TTL_SECONDS:
    process.env.AUTH_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
  AUTH_OAUTH_REFRESH_TOKEN_TTL_SECONDS:
    process.env.AUTH_OAUTH_REFRESH_TOKEN_TTL_SECONDS,
  AUTH_ALLOWED_RETURN_TO_ORIGINS: process.env.AUTH_ALLOWED_RETURN_TO_ORIGINS,
  AUTH_WECHAT_CLIENT_ID: process.env.AUTH_WECHAT_CLIENT_ID,
  AUTH_WECHAT_CLIENT_SECRET: process.env.AUTH_WECHAT_CLIENT_SECRET,
  AUTH_WECHAT_REDIRECT_URI: process.env.AUTH_WECHAT_REDIRECT_URI,
  AUTH_SMS_ALIYUN_ACCESS_KEY_ID: process.env.AUTH_SMS_ALIYUN_ACCESS_KEY_ID,
  AUTH_SMS_ALIYUN_ACCESS_KEY_SECRET:
    process.env.AUTH_SMS_ALIYUN_ACCESS_KEY_SECRET,
  AUTH_SMS_ALIYUN_SIGN_NAME: process.env.AUTH_SMS_ALIYUN_SIGN_NAME,
  AUTH_SMS_ALIYUN_TEMPLATE_CODE: process.env.AUTH_SMS_ALIYUN_TEMPLATE_CODE,
  AUTH_SMS_CODE_TTL_SECONDS: process.env.AUTH_SMS_CODE_TTL_SECONDS,
  AUTH_SMS_SEND_COOLDOWN_SECONDS: process.env.AUTH_SMS_SEND_COOLDOWN_SECONDS,
  AUTH_SMS_MAX_ATTEMPTS: process.env.AUTH_SMS_MAX_ATTEMPTS,
  AUTH_DEMO_USER_PHONE: process.env.AUTH_DEMO_USER_PHONE,
  DATABASE_URL: process.env.DATABASE_URL,
});

export function getAppEnv() {
  return parsedEnv;
}

export function hasDatabaseConfig() {
  return Boolean(parsedEnv.DATABASE_URL);
}

export function hasUpstreamAuthConfig() {
  return Boolean(getUpstreamAuthSessionEndpoint());
}

export function getAllowedReturnToOrigins() {
  return parsedEnv.AUTH_ALLOWED_RETURN_TO_ORIGINS.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getOAuthIssuer() {
  return parsedEnv.AUTH_ISSUER.replace(/\/+$/, "");
}

export function getOAuthAuthorizeEndpoint() {
  return `${getOAuthIssuer()}/oauth2/authorize`;
}

export function getOAuthTokenEndpoint() {
  return `${getOAuthIssuer()}/oauth2/token`;
}

export function getOAuthJwksEndpoint() {
  return `${getOAuthIssuer()}/oauth2/jwks`;
}

export function getOAuthUserInfoEndpoint() {
  return `${getOAuthIssuer()}/oauth2/userinfo`;
}

export function getOAuthEndSessionEndpoint() {
  return `${getOAuthIssuer()}/oauth2/end-session`;
}

export function getPlatformRegisterUrl() {
  return parsedEnv.AUTH_REGISTER_ENTRY_URL.replace(/\/+$/, "");
}

export function getUpstreamAuthSessionEndpoint() {
  return `${parsedEnv.AUTH_API_BASE_URL.replace(/\/+$/, "")}/api/auth/session`;
}

export function getPlatformLoginUrl() {
  return `${parsedEnv.AUTH_BASE_URL.replace(/\/+$/, "")}/login`;
}

export function getPlatformLogoutUrl() {
  return `${parsedEnv.AUTH_BASE_URL.replace(/\/+$/, "")}/logout`;
}
