import type { PlatformAuthSessionPayload, PlatformAuthClient } from "./auth";
import { createPlatformAuthClient } from "./auth";
import { getPlatformRuntimeConfig } from "./runtime-config";

let browserClient: PlatformAuthClient | null = null;
let browserClientKey: string | null = null;

async function fetchBrowserAuthSession(
  endpoint: string,
): Promise<PlatformAuthSessionPayload> {
  const response = await fetch(endpoint, {
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error ?? "读取统一认证登录状态失败。");
  }

  return (await response.json()) as PlatformAuthSessionPayload;
}

export function getPlatformBrowserAuthClient() {
  const config = getPlatformRuntimeConfig();
  if (!config) {
    browserClient = null;
    browserClientKey = null;
    return null;
  }

  const nextClientKey = [
    config.authBaseUrl,
    config.provider,
    config.authSessionEndpoint,
    config.storageBucket,
  ].join("|");

  if (!browserClient || browserClientKey !== nextClientKey) {
    browserClient = createPlatformAuthClient(config, () =>
      fetchBrowserAuthSession(config.authSessionEndpoint),
    );
    browserClientKey = nextClientKey;
  }

  return browserClient;
}
