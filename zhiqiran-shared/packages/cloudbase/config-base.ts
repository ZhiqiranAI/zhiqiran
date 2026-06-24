export interface CloudbasePublicConfig {
  envId: string | null;
  region: string | null;
  url: string;
  anonKey: string;
  bucket: string;
  authSessionEndpoint: string;
}

export interface CloudbaseServerConfig extends CloudbasePublicConfig {
  serviceRoleKey: string;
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
