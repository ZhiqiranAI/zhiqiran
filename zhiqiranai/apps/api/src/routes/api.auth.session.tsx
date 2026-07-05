import { createFileRoute } from "@tanstack/react-router";

import { buildSessionResponse, readAppSession } from "#/server/auth/identity";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/session")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const session = await readAppSession(request);
          return jsonOk(requestId, buildSessionResponse(session));
        }),
    },
  },
});
