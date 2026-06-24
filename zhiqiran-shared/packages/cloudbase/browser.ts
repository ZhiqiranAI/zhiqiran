import type { CloudbaseAuthSessionPayload, CloudbaseAuthClient } from "./auth-client";
import { createCloudbaseAuthClient } from "./auth-client";
import { getCloudbasePublicConfig } from "./public-config";

let browserClient: CloudbaseAuthClient | null = null;
let browserClientKey: string | null = null;

async function fetchBrowserAuthSession(
  endpoint: string,
): Promise<CloudbaseAuthSessionPayload> {
  const response = await fetch(endpoint, {
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error ?? "读取 CloudBase 登录状态失败。");
  }

  return (await response.json()) as CloudbaseAuthSessionPayload;
}

export function getCloudbaseBrowserClient() {
  const config = getCloudbasePublicConfig();
  if (!config) {
    browserClient = null;
    browserClientKey = null;
    return null;
  }

  const nextClientKey = [
    config.url,
    config.anonKey,
    config.authSessionEndpoint,
    config.envId ?? "",
    config.region ?? "",
  ].join("|");

  if (!browserClient || browserClientKey !== nextClientKey) {
    browserClient = createCloudbaseAuthClient(config, () =>
      fetchBrowserAuthSession(config.authSessionEndpoint),
    );
    browserClientKey = nextClientKey;
  }

  return browserClient;
}
