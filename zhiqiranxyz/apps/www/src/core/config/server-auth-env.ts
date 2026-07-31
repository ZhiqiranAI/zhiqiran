import { AUTH_DEFAULT_SESSION_ENDPOINT } from "@zhiqiranxyz/core";

function normalizeOptional(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

export interface WwwServerAuthEnv {
  readonly authApiBaseUrl: string | null;
  readonly authSessionEndpoint: string;
}

export function getServerAuthEnv(): WwwServerAuthEnv {
  return {
    authApiBaseUrl: normalizeOptional(process.env.AUTH_API_BASE_URL),
    authSessionEndpoint:
      process.env.AUTH_SESSION_ENDPOINT?.trim() || AUTH_DEFAULT_SESSION_ENDPOINT,
  };
}
