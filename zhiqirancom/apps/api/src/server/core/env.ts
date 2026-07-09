import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_APP_NAME: z.string().default("@zhiqiran/api"),
  AUTH_PROVIDER: z.string().trim().default("zhiqiran_auth"),
  AUTH_BASE_URL: z.string().trim().default("http://localhost:3010"),
  AUTH_API_BASE_URL: z.string().trim().default("http://localhost:3010"),
  AUTH_COOKIE_NAME: z.string().trim().default("zhiqiran_session"),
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
  AUTH_COOKIE_NAME: process.env.AUTH_COOKIE_NAME,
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
  return Boolean(getUpstreamAuthSessionEndpoint());
}

export function getAllowedReturnToOrigins() {
  return parsedEnv.AUTH_ALLOWED_RETURN_TO_ORIGINS.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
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
