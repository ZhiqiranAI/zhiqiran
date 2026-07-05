import "server-only";

import {
  requirePlatformServerConfig,
  type PlatformServerConfig,
} from "./server-config";

export interface PlatformAdminClient {
  config: PlatformServerConfig;
  getAuthHeaders(): Record<string, string>;
}

export function getPlatformAdminClient() {
  const config = requirePlatformServerConfig();

  return {
    config,
    getAuthHeaders() {
      return {
        Authorization: `Bearer ${config.adminToken}`,
      };
    },
  } satisfies PlatformAdminClient;
}
