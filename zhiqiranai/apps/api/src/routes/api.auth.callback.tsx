import { createFileRoute } from "@tanstack/react-router";

import { parseCallbackInput } from "#/server/auth/schemas";
import { resolveCallbackRedirect } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = parseCallbackInput(request);
          const result = await resolveCallbackRedirect({
            ...input,
            request,
            requestId,
          });

          return new Response(null, {
            status: 302,
            headers: {
              Location: result.redirectTo,
            },
          });
        }),
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = parseCallbackInput(request);
          const result = await resolveCallbackRedirect({
            ...input,
            request,
            requestId,
          });

          return jsonOk(requestId, {
            ...result.session,
            redirectTo: result.redirectTo,
          });
        }),
    },
  },
});
