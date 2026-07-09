import { createFileRoute } from "@tanstack/react-router";

import type { ApiHealthPayload } from "#/lib/contracts/common";
import {
  getAppEnv,
  hasDatabaseConfig,
  hasUpstreamAuthConfig,
} from "#/server/core/env";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const env = getAppEnv();
          const payload: ApiHealthPayload = {
            service: env.API_APP_NAME,
            status: "ok",
            timestamp: new Date().toISOString(),
            capabilities: {
              auth: hasUpstreamAuthConfig(),
              database: hasDatabaseConfig(),
              serverRoutes: true,
              sse: true,
            },
          };

          return jsonOk(requestId, payload);
        }),
    },
  },
});
