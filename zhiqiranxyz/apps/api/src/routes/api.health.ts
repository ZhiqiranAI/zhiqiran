import { createFileRoute } from "@tanstack/react-router";

import type { ApiHealthPayload } from "@/lib/contracts/common";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadEnv = import.meta.env.SSR
  ? () => import("@/server/core/env")
  : null;

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const {
              getAppEnv,
              hasAliyunSmsConfig,
              hasCloudbaseRelationalConfig,
            } = await loadEnv!();
            const { jsonOk } = await loadResponse!();
            const env = getAppEnv();
            const payload: ApiHealthPayload = {
              service: env.API_APP_NAME,
              status: "ok",
              timestamp: new Date().toISOString(),
              capabilities: {
                auth: true,
                database: hasCloudbaseRelationalConfig(),
                serverRoutes: true,
                sms: hasAliyunSmsConfig(),
              },
            };

            return jsonOk(requestId, payload);
          },
        ),
    },
  },
} as any);
