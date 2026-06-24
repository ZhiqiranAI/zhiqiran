import { z } from "zod";

import {
  type CloudbasePublicConfig,
  type CloudbaseServerConfig,
  normalizeOptionalUrl,
  pickFirstNonEmpty,
  PlatformCoreConfigError,
} from "./config-base";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().optional(),
  DIRECT_DATABASE_URL: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_ENV_ID: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_REGION: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_URL: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_ANON_KEY: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET: z.string().optional(),
  PLATFORM_CORE_AUTH_SESSION_ENDPOINT: z.string().default("/api/auth/session"),
  CLOUDBASE_ENV_ID: z.string().optional(),
  CLOUDBASE_REGION: z.string().optional(),
  CLOUDBASE_URL: z.string().optional(),
  CLOUDBASE_ANON_KEY: z.string().optional(),
  CLOUDBASE_SERVICE_ROLE_KEY: z.string().optional(),
  CLOUDBASE_STORAGE_BUCKET: z.string().optional(),
  EDGEONE_SITE_ID_NOTEBOOK: z.string().optional(),
  EDGEONE_SITE_ID_ZHIQISHU: z.string().optional(),
  EDGEONE_PRIMARY_DOMAIN_NOTEBOOK: z.string().optional(),
  EDGEONE_PRIMARY_DOMAIN_ZHIQISHU: z.string().optional(),
  EDGEONE_ASSET_DOMAIN: z.string().optional(),
  EDGEONE_ASSET_DOMAIN_STAGING: z.string().optional(),
  EDGEONE_ASSET_DOMAIN_GRAY: z.string().optional(),
  EDGEONE_PURGE_TOKEN: z.string().optional(),
  EDGEONE_PURGE_DRY_RUN: z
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
  DATABASE_URL: process.env.DATABASE_URL,
  DIRECT_DATABASE_URL: process.env.DIRECT_DATABASE_URL,
  NEXT_PUBLIC_CLOUDBASE_ENV_ID: process.env.NEXT_PUBLIC_CLOUDBASE_ENV_ID,
  NEXT_PUBLIC_CLOUDBASE_REGION: process.env.NEXT_PUBLIC_CLOUDBASE_REGION,
  NEXT_PUBLIC_CLOUDBASE_URL: process.env.NEXT_PUBLIC_CLOUDBASE_URL,
  NEXT_PUBLIC_CLOUDBASE_ANON_KEY: process.env.NEXT_PUBLIC_CLOUDBASE_ANON_KEY,
  NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET:
    process.env.NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET,
  PLATFORM_CORE_AUTH_SESSION_ENDPOINT:
    process.env.PLATFORM_CORE_AUTH_SESSION_ENDPOINT,
  CLOUDBASE_ENV_ID: process.env.CLOUDBASE_ENV_ID,
  CLOUDBASE_REGION: process.env.CLOUDBASE_REGION,
  CLOUDBASE_URL: process.env.CLOUDBASE_URL,
  CLOUDBASE_ANON_KEY: process.env.CLOUDBASE_ANON_KEY,
  CLOUDBASE_SERVICE_ROLE_KEY: process.env.CLOUDBASE_SERVICE_ROLE_KEY,
  CLOUDBASE_STORAGE_BUCKET: process.env.CLOUDBASE_STORAGE_BUCKET,
  EDGEONE_SITE_ID_NOTEBOOK: process.env.EDGEONE_SITE_ID_NOTEBOOK,
  EDGEONE_SITE_ID_ZHIQISHU: process.env.EDGEONE_SITE_ID_ZHIQISHU,
  EDGEONE_PRIMARY_DOMAIN_NOTEBOOK: process.env.EDGEONE_PRIMARY_DOMAIN_NOTEBOOK,
  EDGEONE_PRIMARY_DOMAIN_ZHIQISHU: process.env.EDGEONE_PRIMARY_DOMAIN_ZHIQISHU,
  EDGEONE_ASSET_DOMAIN: process.env.EDGEONE_ASSET_DOMAIN,
  EDGEONE_ASSET_DOMAIN_STAGING: process.env.EDGEONE_ASSET_DOMAIN_STAGING,
  EDGEONE_ASSET_DOMAIN_GRAY: process.env.EDGEONE_ASSET_DOMAIN_GRAY,
  EDGEONE_PURGE_TOKEN: process.env.EDGEONE_PURGE_TOKEN,
  EDGEONE_PURGE_DRY_RUN: process.env.EDGEONE_PURGE_DRY_RUN,
});

export function requireCloudbaseAuthConfig(): CloudbasePublicConfig {
  const url = pickFirstNonEmpty(
    platformCoreServerConfig.NEXT_PUBLIC_CLOUDBASE_URL,
    platformCoreServerConfig.CLOUDBASE_URL,
  );
  const anonKey = pickFirstNonEmpty(
    platformCoreServerConfig.NEXT_PUBLIC_CLOUDBASE_ANON_KEY,
    platformCoreServerConfig.CLOUDBASE_ANON_KEY,
  );

  if (!url || !anonKey) {
    throw new PlatformCoreConfigError(
      "缺少 CloudBase Auth 配置，请补充 NEXT_PUBLIC_CLOUDBASE_URL 与 NEXT_PUBLIC_CLOUDBASE_ANON_KEY。",
    );
  }

  return {
    envId:
      pickFirstNonEmpty(
        platformCoreServerConfig.NEXT_PUBLIC_CLOUDBASE_ENV_ID,
        platformCoreServerConfig.CLOUDBASE_ENV_ID,
      ) ?? null,
    region:
      pickFirstNonEmpty(
        platformCoreServerConfig.NEXT_PUBLIC_CLOUDBASE_REGION,
        platformCoreServerConfig.CLOUDBASE_REGION,
      ) ?? null,
    url,
    anonKey,
    bucket:
      pickFirstNonEmpty(
        platformCoreServerConfig.NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET,
        platformCoreServerConfig.CLOUDBASE_STORAGE_BUCKET,
      ) ?? "readabook-source-files",
    authSessionEndpoint: platformCoreServerConfig.PLATFORM_CORE_AUTH_SESSION_ENDPOINT,
  };
}

export function requireCloudbaseServerConfig(): CloudbaseServerConfig {
  const publicConfig = requireCloudbaseAuthConfig();
  const serviceRoleKey = pickFirstNonEmpty(
    platformCoreServerConfig.CLOUDBASE_SERVICE_ROLE_KEY,
  );

  if (!serviceRoleKey) {
    throw new PlatformCoreConfigError(
      "缺少 CloudBase 服务端配置，请补充 CLOUDBASE_SERVICE_ROLE_KEY。",
    );
  }

  return {
    ...publicConfig,
    serviceRoleKey,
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

export function getEdgeOneRuntimeConfig() {
  const notebookDomain = normalizeOptionalUrl(
    platformCoreServerConfig.EDGEONE_PRIMARY_DOMAIN_NOTEBOOK,
  );
  const zhiqishuDomain = normalizeOptionalUrl(
    platformCoreServerConfig.EDGEONE_PRIMARY_DOMAIN_ZHIQISHU,
  );
  const assetDomain = normalizeOptionalUrl(platformCoreServerConfig.EDGEONE_ASSET_DOMAIN);
  const stagingAssetDomain = normalizeOptionalUrl(
    platformCoreServerConfig.EDGEONE_ASSET_DOMAIN_STAGING,
  );
  const grayAssetDomain = normalizeOptionalUrl(
    platformCoreServerConfig.EDGEONE_ASSET_DOMAIN_GRAY,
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
    notebookSiteId: platformCoreServerConfig.EDGEONE_SITE_ID_NOTEBOOK ?? null,
    zhiqishuSiteId: platformCoreServerConfig.EDGEONE_SITE_ID_ZHIQISHU ?? null,
    notebookPrimaryDomain: notebookDomain,
    zhiqishuPrimaryDomain: zhiqishuDomain,
    assetDomain,
    stagingAssetDomain,
    grayAssetDomain,
    purgeToken: platformCoreServerConfig.EDGEONE_PURGE_TOKEN ?? null,
    purgeDryRun: platformCoreServerConfig.EDGEONE_PURGE_DRY_RUN,
  };
}

export function requireEdgeOneRuntimeConfig() {
  const config = getEdgeOneRuntimeConfig();

  if (!config) {
    throw new PlatformCoreConfigError(
      "缺少 EdgeOne 资源分发配置，请补充 EDGEONE_ASSET_DOMAIN 或业务主域名相关环境变量。",
    );
  }

  return config;
}

export { PlatformCoreConfigError };
export type { CloudbasePublicConfig, CloudbaseServerConfig };
