import { z } from "zod";

const DEFAULT_ALLOWED_RETURN_TO_ORIGINS = [
  "https://auth.zhiqiran.ai",
  "https://www.zhiqiran.ai",
  "https://shu.zhiqiran.ai",
  "https://wen.zhiqiran.ai",
  "https://staging-auth.zhiqiran.ai",
  "https://staging-www.zhiqiran.ai",
  "https://staging-shu.zhiqiran.ai",
  "https://staging-wen.zhiqiran.ai",
  "https://gray-auth.zhiqiran.ai",
  "https://gray-www.zhiqiran.ai",
  "https://gray-shu.zhiqiran.ai",
  "https://gray-wen.zhiqiran.ai",
  "http://auth.zhiqiran.ai:3010",
  "http://www.zhiqiran.ai:3001",
  "http://shu.zhiqiran.ai:3000",
  "http://wen.zhiqiran.ai:3002",
  "http://localhost:3010",
  "http://localhost:3001",
  "http://localhost:3000",
  "http://localhost:3002",
] as const;

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_APP_NAME: z.string().default("@zhiqiran/api"),
  AUTH_PROVIDER: z.string().trim().default("zhiqiran_auth"),
  AUTH_BASE_URL: z.string().trim().default("http://localhost:3010"),
  AUTH_API_BASE_URL: z.string().trim().default("http://localhost:3010"),
  AUTH_SSO_SERVER_BASE_URL: z.string().trim().default("http://localhost:3020"),
  AUTH_OAUTH_CLIENT_ID: z.string().trim().default("zr-ai-gateway"),
  AUTH_OAUTH_CLIENT_SECRET: z.string().trim().optional(),
  AUTH_CALLBACK_URL: z
    .string()
    .trim()
    .default("http://localhost:3010/callback"),
  AUTH_LOGIN_ENTRY_URL: z
    .string()
    .trim()
    .default("http://localhost:3010/login"),
  AUTH_COOKIE_NAME: z.string().trim().default("zhiqiran_session"),
  AUTH_TRANSACTION_COOKIE_NAME: z.string().trim().default("__Host-zr_oauth_tx"),
  AUTH_COOKIE_DOMAIN: z.string().trim().default(".zhiqiran.ai"),
  AUTH_SESSION_SECRET: z.string().trim().default("dev-session-secret"),
  AUTH_ALLOWED_RETURN_TO_ORIGINS: z.string().trim().default(""),
  DATABASE_URL: z.string().trim().optional(),
});

const parsedEnv = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  API_APP_NAME: process.env.API_APP_NAME,
  AUTH_PROVIDER: process.env.AUTH_PROVIDER,
  AUTH_BASE_URL: process.env.AUTH_BASE_URL,
  AUTH_API_BASE_URL: process.env.AUTH_API_BASE_URL,
  AUTH_SSO_SERVER_BASE_URL: process.env.AUTH_SSO_SERVER_BASE_URL,
  AUTH_OAUTH_CLIENT_ID: process.env.AUTH_OAUTH_CLIENT_ID,
  AUTH_OAUTH_CLIENT_SECRET: process.env.AUTH_OAUTH_CLIENT_SECRET,
  AUTH_CALLBACK_URL: process.env.AUTH_CALLBACK_URL,
  AUTH_LOGIN_ENTRY_URL: process.env.AUTH_LOGIN_ENTRY_URL,
  AUTH_COOKIE_NAME: process.env.AUTH_COOKIE_NAME,
  AUTH_TRANSACTION_COOKIE_NAME: process.env.AUTH_TRANSACTION_COOKIE_NAME,
  AUTH_COOKIE_DOMAIN: process.env.AUTH_COOKIE_DOMAIN,
  AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET,
  AUTH_ALLOWED_RETURN_TO_ORIGINS: process.env.AUTH_ALLOWED_RETURN_TO_ORIGINS,
  DATABASE_URL: process.env.DATABASE_URL,
});

export function getAppEnv() {
  return parsedEnv;
}

export function hasDatabaseConfig() {
  return Boolean(parsedEnv.DATABASE_URL);
}

export function hasUpstreamAuthConfig() {
  return Boolean(parsedEnv.AUTH_SSO_SERVER_BASE_URL);
}

export function getDefaultAllowedReturnToOrigins() {
  return [...DEFAULT_ALLOWED_RETURN_TO_ORIGINS];
}

export function getAllowedReturnToOrigins() {
  return Array.from(
    new Set([
      ...getDefaultAllowedReturnToOrigins(),
      ...parsedEnv.AUTH_ALLOWED_RETURN_TO_ORIGINS.split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ]),
  );
}

export function getUpstreamAuthSessionEndpoint() {
  return `${parsedEnv.AUTH_API_BASE_URL.replace(/\/+$/, "")}/api/auth/session`;
}

export function getSsoServerBaseUrl() {
  return parsedEnv.AUTH_SSO_SERVER_BASE_URL.replace(/\/+$/, "");
}

export function getOAuthAuthorizeEndpoint() {
  return `${getSsoServerBaseUrl()}/oauth2/authorize`;
}

export function getOAuthTokenEndpoint() {
  return `${getSsoServerBaseUrl()}/oauth2/token`;
}

export function getOAuthUserInfoEndpoint() {
  return `${getSsoServerBaseUrl()}/oauth2/userinfo`;
}

export function getOAuthRevokeEndpoint() {
  return `${getSsoServerBaseUrl()}/oauth2/revoke`;
}

export function getGatewayLoginUrl() {
  return parsedEnv.AUTH_LOGIN_ENTRY_URL.replace(/\/+$/, "");
}

export function getGatewayCallbackUrl() {
  return parsedEnv.AUTH_CALLBACK_URL.replace(/\/+$/, "");
}

export function getPlatformLoginUrl() {
  return getGatewayLoginUrl();
}

export function getPlatformLogoutUrl() {
  return `${getGatewayLoginUrl().replace(/\/login$/, "")}/logout`;
}
