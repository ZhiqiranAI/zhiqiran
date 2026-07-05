export interface PlatformRuntimeConfig {
  provider: string;
  authBaseUrl: string;
  storageBucket: string;
  authSessionEndpoint: string;
}

export interface PlatformServerConfig extends PlatformRuntimeConfig {
  adminToken: string;
}

export class PlatformCoreConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformCoreConfigError";
  }
}

export function pickFirstNonEmpty(...values: Array<string | undefined>) {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value;
    }
  }

  return undefined;
}

export function normalizeOptionalUrl(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  if (/^https?:\/\//.test(value)) {
    return value;
  }

  return `https://${value}`;
}
