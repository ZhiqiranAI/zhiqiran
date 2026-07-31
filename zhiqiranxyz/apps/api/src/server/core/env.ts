import { z } from "zod";
import {
  AUTH_DEFAULT_FRONTCHANNEL_FANOUT_PATH,
  buildFrontchannelLogoutRelayUrl,
} from "@zhiqiranxyz/core";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_APP_NAME: z.string().trim().default("@zhiqiranxyz/api"),
  AUTH_PROVIDER: z.string().trim().default("zhiqiran_xyz_auth"),
  AUTH_BASE_URL: z.string().trim().default("http://localhost:3020"),
  AUTH_COOKIE_NAME: z.string().trim().default("zr_xyz_session"),
  AUTH_COOKIE_DOMAIN: z.string().trim().default(".zhiqiran.xyz"),
  AUTH_SESSION_SECRET: z.string().trim().default("zhiqiranxyz-dev-session-secret"),
  AUTH_SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(7200),
  AUTH_ALLOWED_RETURN_TO_ORIGINS: z.string().trim().default(""),
  AUTH_SMS_CODE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  AUTH_SMS_SEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
  AUTH_SMS_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  AUTH_SMS_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(600),
  AUTH_SMS_MAX_SENDS_PER_PHONE_PER_WINDOW: z.coerce.number().int().positive().default(3),
  AUTH_SMS_MAX_SENDS_PER_IP_PER_WINDOW: z.coerce.number().int().positive().default(8),
  AUTH_SMS_MAX_SENDS_PER_DEVICE_PER_WINDOW: z.coerce.number().int().positive().default(5),
  AUTH_SESSION_DEVICE_BINDING_ENABLED: z
    .enum(["true", "false", "1", "0", "on", "off"])
    .optional(),
  DB_PROVIDER: z.string().trim().default("cloudbase_pg"),
  PLATFORM_ENV_ID: z.string().trim().optional(),
  PLATFORM_REGION: z.string().trim().optional(),
  PLATFORM_API_KEY: z.string().trim().optional(),
  PLATFORM_PUBLISHABLE_KEY: z.string().trim().optional(),
  PLATFORM_SECRET_ID: z.string().trim().optional(),
  PLATFORM_SECRET_KEY: z.string().trim().optional(),
  ALIYUN_SMS_ACCESS_KEY_ID: z.string().trim().optional(),
  ALIYUN_SMS_ACCESS_KEY_SECRET: z.string().trim().optional(),
  ALIYUN_SMS_REGION: z.string().trim().default("cn-hangzhou"),
  ALIYUN_SMS_ENDPOINT: z.string().trim().default("dysmsapi.aliyuncs.com"),
  ALIYUN_SMS_SIGN_NAME: z.string().trim().optional(),
  ALIYUN_SMS_TEMPLATE_CODE_REGISTER: z.string().trim().optional(),
  ALIYUN_SMS_TEMPLATE_CODE_RESET_PASSWORD: z.string().trim().optional(),
});

const parsedEnv = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  API_APP_NAME: process.env.API_APP_NAME,
  AUTH_PROVIDER: process.env.AUTH_PROVIDER,
  AUTH_BASE_URL: process.env.AUTH_BASE_URL,
  AUTH_COOKIE_NAME: process.env.AUTH_COOKIE_NAME,
  AUTH_COOKIE_DOMAIN: process.env.AUTH_COOKIE_DOMAIN,
  AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET,
  AUTH_SESSION_TTL_SECONDS: process.env.AUTH_SESSION_TTL_SECONDS,
  AUTH_ALLOWED_RETURN_TO_ORIGINS: process.env.AUTH_ALLOWED_RETURN_TO_ORIGINS,
  AUTH_SMS_CODE_TTL_SECONDS: process.env.AUTH_SMS_CODE_TTL_SECONDS,
  AUTH_SMS_SEND_COOLDOWN_SECONDS: process.env.AUTH_SMS_SEND_COOLDOWN_SECONDS,
  AUTH_SMS_MAX_ATTEMPTS: process.env.AUTH_SMS_MAX_ATTEMPTS,
  AUTH_SMS_RATE_LIMIT_WINDOW_SECONDS: process.env.AUTH_SMS_RATE_LIMIT_WINDOW_SECONDS,
  AUTH_SMS_MAX_SENDS_PER_PHONE_PER_WINDOW:
    process.env.AUTH_SMS_MAX_SENDS_PER_PHONE_PER_WINDOW,
  AUTH_SMS_MAX_SENDS_PER_IP_PER_WINDOW:
    process.env.AUTH_SMS_MAX_SENDS_PER_IP_PER_WINDOW,
  AUTH_SMS_MAX_SENDS_PER_DEVICE_PER_WINDOW:
    process.env.AUTH_SMS_MAX_SENDS_PER_DEVICE_PER_WINDOW,
  AUTH_SESSION_DEVICE_BINDING_ENABLED:
    process.env.AUTH_SESSION_DEVICE_BINDING_ENABLED,
  DB_PROVIDER: process.env.DB_PROVIDER,
  PLATFORM_ENV_ID: process.env.PLATFORM_ENV_ID,
  PLATFORM_REGION: process.env.PLATFORM_REGION,
  PLATFORM_API_KEY: process.env.PLATFORM_API_KEY,
  PLATFORM_PUBLISHABLE_KEY: process.env.PLATFORM_PUBLISHABLE_KEY,
  PLATFORM_SECRET_ID: process.env.PLATFORM_SECRET_ID,
  PLATFORM_SECRET_KEY: process.env.PLATFORM_SECRET_KEY,
  ALIYUN_SMS_ACCESS_KEY_ID: process.env.ALIYUN_SMS_ACCESS_KEY_ID,
  ALIYUN_SMS_ACCESS_KEY_SECRET: process.env.ALIYUN_SMS_ACCESS_KEY_SECRET,
  ALIYUN_SMS_REGION: process.env.ALIYUN_SMS_REGION,
  ALIYUN_SMS_ENDPOINT: process.env.ALIYUN_SMS_ENDPOINT,
  ALIYUN_SMS_SIGN_NAME: process.env.ALIYUN_SMS_SIGN_NAME,
  ALIYUN_SMS_TEMPLATE_CODE_REGISTER: process.env.ALIYUN_SMS_TEMPLATE_CODE_REGISTER,
  ALIYUN_SMS_TEMPLATE_CODE_RESET_PASSWORD:
    process.env.ALIYUN_SMS_TEMPLATE_CODE_RESET_PASSWORD,
});

export function getAppEnv() {
  return parsedEnv;
}

export function getAllowedReturnToOrigins() {
  return parsedEnv.AUTH_ALLOWED_RETURN_TO_ORIGINS.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getFrontchannelLogoutRelayUrls() {
  const authOrigin = new URL(parsedEnv.AUTH_BASE_URL).origin;

  return Array.from(
    new Set(
      getAllowedReturnToOrigins()
        .filter((origin) => origin !== authOrigin)
        .map((origin) => buildFrontchannelLogoutRelayUrl(origin)),
    ),
  );
}

export function getFrontchannelFanoutPath() {
  return AUTH_DEFAULT_FRONTCHANNEL_FANOUT_PATH;
}

export function isSessionDeviceBindingEnabled() {
  const value = parsedEnv.AUTH_SESSION_DEVICE_BINDING_ENABLED;
  if (!value) {
    return parsedEnv.NODE_ENV === "production";
  }

  return ["true", "1", "on"].includes(value);
}

export function hasCloudbaseRelationalConfig() {
  return Boolean(
    parsedEnv.DB_PROVIDER &&
      parsedEnv.PLATFORM_ENV_ID &&
      (parsedEnv.PLATFORM_API_KEY ||
        (parsedEnv.PLATFORM_SECRET_ID && parsedEnv.PLATFORM_SECRET_KEY)),
  );
}

export function hasAliyunSmsConfig() {
  return Boolean(
    parsedEnv.ALIYUN_SMS_ACCESS_KEY_ID &&
      parsedEnv.ALIYUN_SMS_ACCESS_KEY_SECRET &&
      parsedEnv.ALIYUN_SMS_SIGN_NAME &&
      parsedEnv.ALIYUN_SMS_TEMPLATE_CODE_REGISTER &&
      parsedEnv.ALIYUN_SMS_TEMPLATE_CODE_RESET_PASSWORD,
  );
}

export function getSmsTemplateCode(purpose: "register" | "reset_password") {
  return purpose === "register"
    ? parsedEnv.ALIYUN_SMS_TEMPLATE_CODE_REGISTER ?? null
    : parsedEnv.ALIYUN_SMS_TEMPLATE_CODE_RESET_PASSWORD ?? null;
}
