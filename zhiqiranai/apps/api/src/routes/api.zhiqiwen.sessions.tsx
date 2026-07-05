import { createFileRoute } from "@tanstack/react-router";

import { requireRequestIdentity } from "#/server/auth/identity";
import { jsonOk, withApiHandler } from "#/server/core/response";
import { getZhiqiwenSessionList } from "#/server/modules/zhiqiwen/service";

export const Route = createFileRoute("/api/zhiqiwen/sessions")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const identity = await requireRequestIdentity(request);
          const items = await getZhiqiwenSessionList(identity);

          return jsonOk(requestId, {
            items,
          });
        }),
    },
  },
});
