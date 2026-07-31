import {
  AUTH_DEFAULT_FORGOT_PASSWORD_PATH,
  AUTH_DEFAULT_LOGIN_PATH,
  AUTH_DEFAULT_REGISTER_PATH,
  resolveAuthEntryUrl,
} from "@zhiqiranxyz/core";

export interface WwwRuntimeEnv {
  readonly siteTitle: string;
  readonly loginAccessControlEnabled: boolean;
  readonly authBaseUrl: string | null;
  readonly authLoginUrl: string;
  readonly authRegisterUrl: string;
  readonly authForgotPasswordUrl: string;
  readonly storageBucket: string;
  readonly dbProvider: string | null;
  readonly platformEnvId: string | null;
  readonly platformRegion: string | null;
  readonly platformPublishableKey: string | null;
  readonly skillApiBaseUrl: string | null;
}

function normalizeBoolean(value: string | undefined, fallback: boolean) {
  if (!value) {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "on") {
    return true;
  }

  if (normalized === "false" || normalized === "0" || normalized === "off") {
    return false;
  }

  return fallback;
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
  loginAccessControlEnabled: normalizeBoolean(
    import.meta.env.VITE_LOGIN_ACCESS_CONTROL_ENABLED,
    true,
  ),
  authBaseUrl: normalizeOptional(import.meta.env.VITE_AUTH_BASE_URL),
  authLoginUrl: resolveAuthEntryUrl(
    import.meta.env.VITE_AUTH_LOGIN_URL,
    import.meta.env.VITE_AUTH_BASE_URL,
    AUTH_DEFAULT_LOGIN_PATH,
  ),
  authRegisterUrl: resolveAuthEntryUrl(
    import.meta.env.VITE_AUTH_REGISTER_URL,
    import.meta.env.VITE_AUTH_BASE_URL,
    AUTH_DEFAULT_REGISTER_PATH,
  ),
  authForgotPasswordUrl: resolveAuthEntryUrl(
    import.meta.env.VITE_AUTH_FORGOT_PASSWORD_URL,
    import.meta.env.VITE_AUTH_BASE_URL,
    AUTH_DEFAULT_FORGOT_PASSWORD_PATH,
  ),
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
