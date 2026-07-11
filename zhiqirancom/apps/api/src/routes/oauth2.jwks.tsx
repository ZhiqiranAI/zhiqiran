import { createFileRoute } from "@tanstack/react-router";

import { getOAuthJwks } from "#/server/auth/oauth-service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/oauth2/jwks")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) =>
          jsonOk(requestId, getOAuthJwks()),
        ),
    },
  },
});
