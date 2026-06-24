import { z } from "zod";

import {
  type CloudbasePublicConfig,
  PlatformCoreConfigError,
  pickFirstNonEmpty,
} from "./config-base";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_CLOUDBASE_ENV_ID: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_REGION: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_URL: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_ANON_KEY: z.string().optional(),
  NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET: z.string().optional(),
  PLATFORM_CORE_AUTH_SESSION_ENDPOINT: z.string().default("/api/auth/session"),
});

export const publicCloudbaseConfig = publicEnvSchema.parse({
  NEXT_PUBLIC_CLOUDBASE_ENV_ID: process.env.NEXT_PUBLIC_CLOUDBASE_ENV_ID,
  NEXT_PUBLIC_CLOUDBASE_REGION: process.env.NEXT_PUBLIC_CLOUDBASE_REGION,
  NEXT_PUBLIC_CLOUDBASE_URL: process.env.NEXT_PUBLIC_CLOUDBASE_URL,
  NEXT_PUBLIC_CLOUDBASE_ANON_KEY: process.env.NEXT_PUBLIC_CLOUDBASE_ANON_KEY,
  NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET:
    process.env.NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET,
  PLATFORM_CORE_AUTH_SESSION_ENDPOINT:
    process.env.PLATFORM_CORE_AUTH_SESSION_ENDPOINT,
});

export function getCloudbasePublicConfig(): CloudbasePublicConfig | null {
  const url = pickFirstNonEmpty(publicCloudbaseConfig.NEXT_PUBLIC_CLOUDBASE_URL);
  const anonKey = pickFirstNonEmpty(
    publicCloudbaseConfig.NEXT_PUBLIC_CLOUDBASE_ANON_KEY,
  );

  if (!url || !anonKey) {
    return null;
  }

  return {
    envId: pickFirstNonEmpty(publicCloudbaseConfig.NEXT_PUBLIC_CLOUDBASE_ENV_ID) ?? null,
    region:
      pickFirstNonEmpty(publicCloudbaseConfig.NEXT_PUBLIC_CLOUDBASE_REGION) ?? null,
    url,
    anonKey,
    bucket:
      pickFirstNonEmpty(publicCloudbaseConfig.NEXT_PUBLIC_CLOUDBASE_STORAGE_BUCKET) ??
      "readabook-source-files",
    authSessionEndpoint: publicCloudbaseConfig.PLATFORM_CORE_AUTH_SESSION_ENDPOINT,
  };
}

export function requireCloudbasePublicConfig(): CloudbasePublicConfig {
  const config = getCloudbasePublicConfig();
  if (!config) {
    throw new PlatformCoreConfigError(
      "缺少 CloudBase Public 配置，请补充 NEXT_PUBLIC_CLOUDBASE_URL 与 NEXT_PUBLIC_CLOUDBASE_ANON_KEY。",
    );
  }

  return config;
}

export { PlatformCoreConfigError };
export type { CloudbasePublicConfig };
