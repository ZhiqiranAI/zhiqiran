import { z } from "zod";

import {
  type PlatformRuntimeConfig,
  type PlatformServerConfig,
  normalizeOptionalUrl,
  pickFirstNonEmpty,
  PlatformCoreConfigError,
} from "./config-base";

const serverEnvSchema = z.object({
  AUTH_PROVIDER: z.string().default("zhiqiran_auth"),
  AUTH_BASE_URL: z.string().optional(),
  AUTH_API_BASE_URL: z.string().optional(),
  DB_PROVIDER: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  DIRECT_DATABASE_URL: z.string().optional(),
  PLATFORM_ENV_ID: z.string().optional(),
  PLATFORM_REGION: z.string().optional(),
  PLATFORM_PUBLISHABLE_KEY: z.string().optional(),
  PLATFORM_API_KEY: z.string().optional(),
  PLATFORM_SECRET_ID: z.string().optional(),
  PLATFORM_SECRET_KEY: z.string().optional(),
  PLATFORM_SESSION_TOKEN: z.string().optional(),
  PLATFORM_PRIVATE_KEY_ID: z.string().optional(),
  PLATFORM_PRIVATE_KEY: z.string().optional(),
  PLATFORM_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  PLATFORM_PROXY: z.string().optional(),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ADMIN_TOKEN: z.string().optional(),
  CDN_SITE_ID_NOTEBOOK: z.string().optional(),
  CDN_SITE_ID_ZHIQISHU: z.string().optional(),
  SITE_PRIMARY_DOMAIN_NOTEBOOK: z.string().optional(),
  SITE_PRIMARY_DOMAIN_ZHIQISHU: z.string().optional(),
  ASSET_PUBLIC_BASE_URL: z.string().optional(),
  ASSET_PUBLIC_BASE_URL_STAGING: z.string().optional(),
  ASSET_PUBLIC_BASE_URL_GRAY: z.string().optional(),
  CDN_PURGE_TOKEN: z.string().optional(),
  CDN_PURGE_DRY_RUN: z
    .union([z.string(), z.boolean(), z.number()])
    .optional()
    .transform((value) => {
      if (typeof value === "boolean") {
        return value;
      }

      if (typeof value === "number") {
        return value !== 0;
      }

      if (typeof value === "string") {
        return value === "1" || value.toLowerCase() === "true";
      }

      return false;
    }),
});

export const platformCoreServerConfig = serverEnvSchema.parse({
  AUTH_PROVIDER: process.env.AUTH_PROVIDER,
  AUTH_BASE_URL: process.env.AUTH_BASE_URL,
  AUTH_API_BASE_URL: process.env.AUTH_API_BASE_URL,
  DB_PROVIDER: process.env.DB_PROVIDER,
  DATABASE_URL: process.env.DATABASE_URL,
  DIRECT_DATABASE_URL: process.env.DIRECT_DATABASE_URL,
  PLATFORM_ENV_ID: process.env.PLATFORM_ENV_ID,
  PLATFORM_REGION: process.env.PLATFORM_REGION,
  PLATFORM_PUBLISHABLE_KEY: process.env.PLATFORM_PUBLISHABLE_KEY,
  PLATFORM_API_KEY: process.env.PLATFORM_API_KEY,
  PLATFORM_SECRET_ID: process.env.PLATFORM_SECRET_ID,
  PLATFORM_SECRET_KEY: process.env.PLATFORM_SECRET_KEY,
  PLATFORM_SESSION_TOKEN: process.env.PLATFORM_SESSION_TOKEN,
  PLATFORM_PRIVATE_KEY_ID: process.env.PLATFORM_PRIVATE_KEY_ID,
  PLATFORM_PRIVATE_KEY: process.env.PLATFORM_PRIVATE_KEY,
  PLATFORM_REQUEST_TIMEOUT_MS: process.env.PLATFORM_REQUEST_TIMEOUT_MS,
  PLATFORM_PROXY: process.env.PLATFORM_PROXY,
  STORAGE_BUCKET: process.env.STORAGE_BUCKET,
  STORAGE_ADMIN_TOKEN: process.env.STORAGE_ADMIN_TOKEN,
  CDN_SITE_ID_NOTEBOOK: process.env.CDN_SITE_ID_NOTEBOOK,
  CDN_SITE_ID_ZHIQISHU: process.env.CDN_SITE_ID_ZHIQISHU,
  SITE_PRIMARY_DOMAIN_NOTEBOOK: process.env.SITE_PRIMARY_DOMAIN_NOTEBOOK,
  SITE_PRIMARY_DOMAIN_ZHIQISHU: process.env.SITE_PRIMARY_DOMAIN_ZHIQISHU,
  ASSET_PUBLIC_BASE_URL: process.env.ASSET_PUBLIC_BASE_URL,
  ASSET_PUBLIC_BASE_URL_STAGING: process.env.ASSET_PUBLIC_BASE_URL_STAGING,
  ASSET_PUBLIC_BASE_URL_GRAY: process.env.ASSET_PUBLIC_BASE_URL_GRAY,
  CDN_PURGE_TOKEN: process.env.CDN_PURGE_TOKEN,
  CDN_PURGE_DRY_RUN: process.env.CDN_PURGE_DRY_RUN,
});

export function getPlatformAuthRuntimeConfig() {
  const authBaseUrl = pickFirstNonEmpty(platformCoreServerConfig.AUTH_BASE_URL) ?? null;
  const authApiBaseUrl =
    pickFirstNonEmpty(
      platformCoreServerConfig.AUTH_API_BASE_URL,
      platformCoreServerConfig.AUTH_BASE_URL,
    ) ?? null;
  const authSessionEndpoint =
    authApiBaseUrl ? new URL("/api/auth/session", authApiBaseUrl).toString() : null;

  return {
    authProvider:
      pickFirstNonEmpty(platformCoreServerConfig.AUTH_PROVIDER) ?? "zhiqiran_auth",
    authBaseUrl,
    authApiBaseUrl,
    authSessionEndpoint,
  };
}

export function requirePlatformRuntimeConfig(): PlatformRuntimeConfig {
  const platformAuthConfig = getPlatformAuthRuntimeConfig();
  const authBaseUrl = platformAuthConfig.authApiBaseUrl;
  const provider = platformAuthConfig.authProvider;

  if (!authBaseUrl || !provider) {
    throw new PlatformCoreConfigError(
      "缺少统一认证配置，请补充 AUTH_API_BASE_URL。",
    );
  }

  return {
    provider,
    authBaseUrl,
    storageBucket:
      pickFirstNonEmpty(platformCoreServerConfig.STORAGE_BUCKET) ?? "readabook-source-files",
    authSessionEndpoint:
      platformAuthConfig.authSessionEndpoint ?? "/api/auth/session",
  };
}

export function requirePlatformServerConfig(): PlatformServerConfig {
  const runtimeConfig = requirePlatformRuntimeConfig();
  const adminToken = pickFirstNonEmpty(platformCoreServerConfig.STORAGE_ADMIN_TOKEN);

  if (!adminToken) {
    throw new PlatformCoreConfigError(
      "缺少对象存储服务端配置，请补充 STORAGE_ADMIN_TOKEN。",
    );
  }

  return {
    ...runtimeConfig,
    adminToken,
  };
}

export function requireDatabaseUrl() {
  if (!platformCoreServerConfig.DATABASE_URL) {
    throw new PlatformCoreConfigError("缺少 DATABASE_URL，尚未连接到数据库。");
  }

  return platformCoreServerConfig.DATABASE_URL;
}

export function requireDirectDatabaseUrl() {
  return (
    pickFirstNonEmpty(platformCoreServerConfig.DIRECT_DATABASE_URL) ??
    requireDatabaseUrl()
  );
}

export interface PlatformRelationalPublicConfig {
  provider: string;
  envId: string;
  region: string | null;
  publishableKey: string | null;
}

export interface PlatformRelationalServerConfig extends PlatformRelationalPublicConfig {
  apiKey: string | null;
  secretId: string | null;
  secretKey: string | null;
  sessionToken: string | null;
  privateKeyId: string | null;
  privateKey: string | null;
  timeoutMs: number;
  proxy: string | null;
}

function isCloudbaseRelationalProvider(provider: string | null | undefined) {
  return provider === "cloudbase_pg" || provider === "cloudbase_pg_sdk";
}

export function getPlatformRelationalPublicConfig(): PlatformRelationalPublicConfig | null {
  if (!isCloudbaseRelationalProvider(platformCoreServerConfig.DB_PROVIDER ?? null)) {
    return null;
  }

  const envId = pickFirstNonEmpty(
    platformCoreServerConfig.PLATFORM_ENV_ID,
    process.env.CLOUDBASE_ENV_ID,
  );

  if (!envId) {
    return null;
  }

  return {
    provider: platformCoreServerConfig.DB_PROVIDER ?? "cloudbase_pg",
    envId,
    region: pickFirstNonEmpty(platformCoreServerConfig.PLATFORM_REGION) ?? null,
    publishableKey:
      pickFirstNonEmpty(
        platformCoreServerConfig.PLATFORM_PUBLISHABLE_KEY,
        process.env.CLOUDBASE_PUBLISHABLE_KEY,
      ) ?? null,
  };
}

export function requirePlatformRelationalPublicConfig(): PlatformRelationalPublicConfig {
  const config = getPlatformRelationalPublicConfig();

  if (!config) {
    throw new PlatformCoreConfigError(
      "缺少 CloudBase PostgreSQL SDK 公共配置，请补充 DB_PROVIDER=cloudbase_pg 与 PLATFORM_ENV_ID。",
    );
  }

  return config;
}

export function getPlatformRelationalServerConfig(): PlatformRelationalServerConfig | null {
  const publicConfig = getPlatformRelationalPublicConfig();
  if (!publicConfig) {
    return null;
  }

  return {
    ...publicConfig,
    apiKey:
      pickFirstNonEmpty(
        platformCoreServerConfig.PLATFORM_API_KEY,
        process.env.CLOUDBASE_APIKEY,
      ) ?? null,
    secretId:
      pickFirstNonEmpty(
        platformCoreServerConfig.PLATFORM_SECRET_ID,
        process.env.TENCENTCLOUD_SECRETID,
      ) ?? null,
    secretKey:
      pickFirstNonEmpty(
        platformCoreServerConfig.PLATFORM_SECRET_KEY,
        process.env.TENCENTCLOUD_SECRETKEY,
      ) ?? null,
    sessionToken:
      pickFirstNonEmpty(
        platformCoreServerConfig.PLATFORM_SESSION_TOKEN,
        process.env.TENCENTCLOUD_SESSIONTOKEN,
      ) ?? null,
    privateKeyId:
      pickFirstNonEmpty(platformCoreServerConfig.PLATFORM_PRIVATE_KEY_ID) ?? null,
    privateKey:
      pickFirstNonEmpty(platformCoreServerConfig.PLATFORM_PRIVATE_KEY) ?? null,
    timeoutMs: platformCoreServerConfig.PLATFORM_REQUEST_TIMEOUT_MS ?? 15000,
    proxy: pickFirstNonEmpty(platformCoreServerConfig.PLATFORM_PROXY) ?? null,
  };
}

export function requirePlatformRelationalServerConfig(): PlatformRelationalServerConfig {
  const config = getPlatformRelationalServerConfig();

  if (!config) {
    throw new PlatformCoreConfigError(
      "缺少 CloudBase PostgreSQL SDK 服务端配置，请补充 DB_PROVIDER=cloudbase_pg 与 PLATFORM_ENV_ID。",
    );
  }

  return config;
}

export function getDeliveryRuntimeConfig() {
  const notebookDomain = normalizeOptionalUrl(
    pickFirstNonEmpty(platformCoreServerConfig.SITE_PRIMARY_DOMAIN_NOTEBOOK),
  );
  const zhiqishuDomain = normalizeOptionalUrl(
    pickFirstNonEmpty(platformCoreServerConfig.SITE_PRIMARY_DOMAIN_ZHIQISHU),
  );
  const assetDomain = normalizeOptionalUrl(
    pickFirstNonEmpty(platformCoreServerConfig.ASSET_PUBLIC_BASE_URL),
  );
  const stagingAssetDomain = normalizeOptionalUrl(
    pickFirstNonEmpty(platformCoreServerConfig.ASSET_PUBLIC_BASE_URL_STAGING),
  );
  const grayAssetDomain = normalizeOptionalUrl(
    pickFirstNonEmpty(platformCoreServerConfig.ASSET_PUBLIC_BASE_URL_GRAY),
  );

  if (
    !notebookDomain &&
    !zhiqishuDomain &&
    !assetDomain &&
    !stagingAssetDomain &&
    !grayAssetDomain
  ) {
    return null;
  }

  return {
    notebookSiteId: platformCoreServerConfig.CDN_SITE_ID_NOTEBOOK ?? null,
    zhiqishuSiteId: platformCoreServerConfig.CDN_SITE_ID_ZHIQISHU ?? null,
    notebookPrimaryDomain: notebookDomain,
    zhiqishuPrimaryDomain: zhiqishuDomain,
    assetDomain,
    stagingAssetDomain,
    grayAssetDomain,
    purgeToken: pickFirstNonEmpty(platformCoreServerConfig.CDN_PURGE_TOKEN) ?? null,
    purgeDryRun: platformCoreServerConfig.CDN_PURGE_DRY_RUN,
  };
}

export function requireDeliveryRuntimeConfig() {
  const config = getDeliveryRuntimeConfig();

  if (!config) {
    throw new PlatformCoreConfigError(
      "缺少资源分发配置，请补充 ASSET_PUBLIC_BASE_URL / SITE_PRIMARY_DOMAIN_*。",
    );
  }

  return config;
}

export { PlatformCoreConfigError };
export type { PlatformRuntimeConfig, PlatformServerConfig };
