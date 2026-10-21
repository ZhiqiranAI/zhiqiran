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
  DB_PROVIDER: z.enum(["aliyun_pg"]).default("aliyun_pg"),
  DATABASE_URL: z.string().optional(),
  DIRECT_DATABASE_URL: z.string().optional(),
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
  const authBaseUrl =
    pickFirstNonEmpty(platformCoreServerConfig.AUTH_BASE_URL) ?? null;
  const authApiBaseUrl =
    pickFirstNonEmpty(
      platformCoreServerConfig.AUTH_API_BASE_URL,
      platformCoreServerConfig.AUTH_BASE_URL,
    ) ?? null;
  const authSessionEndpoint = authApiBaseUrl
    ? new URL("/api/auth/session", authApiBaseUrl).toString()
    : null;

  return {
    authProvider:
      pickFirstNonEmpty(platformCoreServerConfig.AUTH_PROVIDER) ??
      "zhiqiran_auth",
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
      pickFirstNonEmpty(platformCoreServerConfig.STORAGE_BUCKET) ??
      "readabook-source-files",
    authSessionEndpoint:
      platformAuthConfig.authSessionEndpoint ?? "/api/auth/session",
  };
}

export function requirePlatformServerConfig(): PlatformServerConfig {
  const runtimeConfig = requirePlatformRuntimeConfig();
  const adminToken = pickFirstNonEmpty(
    platformCoreServerConfig.STORAGE_ADMIN_TOKEN,
  );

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
  const url = pickFirstNonEmpty(platformCoreServerConfig.DIRECT_DATABASE_URL);
  if (!url)
    throw new PlatformCoreConfigError(
      "缺少 DIRECT_DATABASE_URL，请配置独立的 RDS 初始化连接。",
    );
  return url;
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
    purgeToken:
      pickFirstNonEmpty(platformCoreServerConfig.CDN_PURGE_TOKEN) ?? null,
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
