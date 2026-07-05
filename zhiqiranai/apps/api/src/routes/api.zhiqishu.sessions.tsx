import { createFileRoute } from "@tanstack/react-router";

import { requireRequestIdentity } from "#/server/auth/identity";
import { jsonOk, withApiHandler } from "#/server/core/response";
import { getZhiqishuSessionList } from "#/server/modules/zhiqishu/service";

export const Route = createFileRoute("/api/zhiqishu/sessions")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const identity = await requireRequestIdentity(request);
          const items = await getZhiqishuSessionList(identity);

          return jsonOk(requestId, {
            items,
          });
        }),
    },
  },
});
