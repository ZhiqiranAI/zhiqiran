import { createFileRoute } from "@tanstack/react-router";

import { resolveOAuthUserInfo } from "#/server/auth/oauth-service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/oauth2/userinfo")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) =>
          jsonOk(
            requestId,
            resolveOAuthUserInfo(request.headers.get("authorization")),
          ),
        ),
    },
  },
});
