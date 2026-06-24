import "server-only";

import {
  requireCloudbaseServerConfig,
  type CloudbaseServerConfig,
} from "./server-config";

export interface CloudbaseAdminClient {
  config: CloudbaseServerConfig;
  getAuthHeaders(): Record<string, string>;
}

export function getCloudbaseAdminClient() {
  const config = requireCloudbaseServerConfig();

  return {
    config,
    getAuthHeaders() {
      return {
        Authorization: `Bearer ${config.serviceRoleKey}`,
      };
    },
  } satisfies CloudbaseAdminClient;
}
