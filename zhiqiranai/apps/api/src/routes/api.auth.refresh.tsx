import { createFileRoute } from "@tanstack/react-router";

import { parseRefreshInput } from "#/server/auth/schemas";
import { refreshCurrentSession } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/refresh")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          await parseRefreshInput(request);
          const result = await refreshCurrentSession({
            request,
            requestId,
          });

          return jsonOk(requestId, result.session, {
            headers: {
              "Set-Cookie": result.setCookieHeader,
            },
          });
        }),
    },
  },
});
