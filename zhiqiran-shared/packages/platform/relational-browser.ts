import cloudbase from "@cloudbase/js-sdk";

import type { PlatformRelationalClient } from "./relational-types";
import { getPlatformRelationalPublicConfig } from "./runtime-config";

type CloudbaseInitializer = {
  init(options: Record<string, unknown>): {
    rdb(): PlatformRelationalClient;
  };
};

let relationalBrowserClient: PlatformRelationalClient | null = null;
let relationalBrowserClientKey: string | null = null;

function getCloudbaseInitializer() {
  return cloudbase as unknown as CloudbaseInitializer;
}

export function getPlatformRelationalBrowserClient() {
  const config = getPlatformRelationalPublicConfig();
  if (!config || !config.publishableKey) {
    relationalBrowserClient = null;
    relationalBrowserClientKey = null;
    return null;
  }

  const cacheKey = [
    config.provider,
    config.envId,
    config.region ?? "",
    config.publishableKey,
  ].join("|");

  if (!relationalBrowserClient || relationalBrowserClientKey !== cacheKey) {
    const initializer = getCloudbaseInitializer();
    const app = initializer.init({
      env: config.envId,
      accessKey: config.publishableKey,
      ...(config.region ? { region: config.region } : {}),
    });

    relationalBrowserClient = app.rdb();
    relationalBrowserClientKey = cacheKey;
  }

  return relationalBrowserClient;
}
