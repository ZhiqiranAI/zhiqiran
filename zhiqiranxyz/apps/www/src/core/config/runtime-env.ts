export interface BrowserPlatformRuntimeConfig {
  readonly provider: string;
  readonly authBaseUrl: string;
  readonly storageBucket: string;
  readonly authSessionEndpoint: string;
}

export interface WwwRuntimeEnv {
  readonly siteTitle: string;
  readonly authProvider: string;
  readonly authApiBaseUrl: string | null;
  readonly authSessionEndpoint: string;
  readonly storageBucket: string;
  readonly dbProvider: string | null;
  readonly platformEnvId: string | null;
  readonly platformRegion: string | null;
  readonly platformPublishableKey: string | null;
  readonly skillApiBaseUrl: string | null;
}

function normalizeOptional(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

export const runtimeEnv: WwwRuntimeEnv = {
  siteTitle: import.meta.env.VITE_SITE_TITLE?.trim() || "zhiqiran.xyz",
  authProvider: import.meta.env.VITE_AUTH_PROVIDER?.trim() || "zhiqiran_auth",
  authApiBaseUrl: normalizeOptional(import.meta.env.VITE_AUTH_API_BASE_URL),
  authSessionEndpoint:
    import.meta.env.VITE_AUTH_SESSION_ENDPOINT?.trim() || "/api/auth/session",
  storageBucket:
    import.meta.env.VITE_STORAGE_BUCKET?.trim() || "readabook-source-files",
  dbProvider: normalizeOptional(import.meta.env.VITE_DB_PROVIDER),
  platformEnvId: normalizeOptional(import.meta.env.VITE_PLATFORM_ENV_ID),
  platformRegion: normalizeOptional(import.meta.env.VITE_PLATFORM_REGION),
  platformPublishableKey: normalizeOptional(
    import.meta.env.VITE_PLATFORM_PUBLISHABLE_KEY,
  ),
  skillApiBaseUrl: normalizeOptional(import.meta.env.VITE_SKILL_API_BASE_URL),
};

export function getPlatformBrowserConfig(): BrowserPlatformRuntimeConfig | null {
  if (!runtimeEnv.authApiBaseUrl) {
    return null;
  }

  return {
    provider: runtimeEnv.authProvider,
    authBaseUrl: runtimeEnv.authApiBaseUrl,
    storageBucket: runtimeEnv.storageBucket,
    authSessionEndpoint: runtimeEnv.authSessionEndpoint,
  };
}
