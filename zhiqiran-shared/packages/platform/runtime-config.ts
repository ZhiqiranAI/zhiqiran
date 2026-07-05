import { z } from "zod";

import {
  type PlatformRuntimeConfig,
  PlatformCoreConfigError,
  pickFirstNonEmpty,
} from "./config-base";

const publicEnvSchema = z.object({
  AUTH_PROVIDER: z.string().default("zhiqiran_auth"),
  AUTH_BASE_URL: z.string().optional(),
  AUTH_API_BASE_URL: z.string().optional(),
  STORAGE_BUCKET: z.string().optional(),
  DB_PROVIDER: z.string().optional(),
  PLATFORM_ENV_ID: z.string().optional(),
  PLATFORM_REGION: z.string().optional(),
  PLATFORM_PUBLISHABLE_KEY: z.string().optional(),
});

export const platformRuntimeEnv = publicEnvSchema.parse({
  AUTH_PROVIDER: process.env.AUTH_PROVIDER,
  AUTH_BASE_URL: process.env.AUTH_BASE_URL,
  AUTH_API_BASE_URL: process.env.AUTH_API_BASE_URL,
  STORAGE_BUCKET: process.env.STORAGE_BUCKET,
  DB_PROVIDER: process.env.DB_PROVIDER,
  PLATFORM_ENV_ID: process.env.PLATFORM_ENV_ID,
  PLATFORM_REGION: process.env.PLATFORM_REGION,
  PLATFORM_PUBLISHABLE_KEY: process.env.PLATFORM_PUBLISHABLE_KEY,
});

export interface PlatformAuthPublicConfig {
  authBaseUrl: string | null;
  authApiBaseUrl: string | null;
  authSessionEndpoint: string;
}

export interface PlatformRelationalPublicConfig {
  provider: string;
  envId: string;
  region: string | null;
  publishableKey: string | null;
}

function resolvePlatformAuthSessionEndpoint() {
  return "/api/auth/session";
}

export function getPlatformAuthPublicConfig(): PlatformAuthPublicConfig | null {
  const authBaseUrl = pickFirstNonEmpty(platformRuntimeEnv.AUTH_BASE_URL) ?? null;
  const authApiBaseUrl =
    pickFirstNonEmpty(
      platformRuntimeEnv.AUTH_API_BASE_URL,
      platformRuntimeEnv.AUTH_BASE_URL,
    ) ?? null;
  const authSessionEndpoint = resolvePlatformAuthSessionEndpoint();

  if (!authBaseUrl && !authApiBaseUrl && authSessionEndpoint === "/api/auth/session") {
    return null;
  }

  return {
    authBaseUrl,
    authApiBaseUrl,
    authSessionEndpoint,
  };
}

export function getPlatformRelationalPublicConfig(): PlatformRelationalPublicConfig | null {
  const provider = pickFirstNonEmpty(platformRuntimeEnv.DB_PROVIDER) ?? null;

  if (provider !== "cloudbase_pg" && provider !== "cloudbase_pg_sdk") {
    return null;
  }

  const envId = pickFirstNonEmpty(platformRuntimeEnv.PLATFORM_ENV_ID);
  if (!envId) {
    return null;
  }

  return {
    provider,
    envId,
    region: pickFirstNonEmpty(platformRuntimeEnv.PLATFORM_REGION) ?? null,
    publishableKey:
      pickFirstNonEmpty(platformRuntimeEnv.PLATFORM_PUBLISHABLE_KEY) ?? null,
  };
}

export function getPlatformRuntimeConfig(): PlatformRuntimeConfig | null {
  const platformAuthConfig = getPlatformAuthPublicConfig();
  const authBaseUrl = platformAuthConfig?.authApiBaseUrl ?? null;
  const provider = platformRuntimeEnv.AUTH_PROVIDER;

  if (!authBaseUrl || !provider) {
    return null;
  }

  return {
    provider,
    authBaseUrl,
    storageBucket:
      pickFirstNonEmpty(platformRuntimeEnv.STORAGE_BUCKET) ?? "readabook-source-files",
    authSessionEndpoint:
      platformAuthConfig?.authSessionEndpoint ?? resolvePlatformAuthSessionEndpoint(),
  };
}

export function requirePlatformRuntimeConfig(): PlatformRuntimeConfig {
  const config = getPlatformRuntimeConfig();
  if (!config) {
    throw new PlatformCoreConfigError(
      "缺少统一认证公共配置，请补充 AUTH_API_BASE_URL。",
    );
  }

  return config;
}

export { PlatformCoreConfigError };
export type { PlatformRuntimeConfig };
