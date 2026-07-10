import { createFileRoute } from "@tanstack/react-router";

import { parseCallbackInput } from "#/server/auth/schemas";
import { completeOAuthCallback } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseCallbackInput(request);
          const result = await completeOAuthCallback({
            ...input,
            request,
            requestId,
          });

          const headers = new Headers(result.responseHeaders);
          headers.set("Location", result.redirectTo);

          return new Response(null, {
            status: 302,
            headers,
          });
        }),
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseCallbackInput(request);
          const result = await completeOAuthCallback({
            ...input,
            request,
            requestId,
          });

          return jsonOk(
            requestId,
            {
              ...result.session,
              redirectTo: result.redirectTo,
            },
            {
              headers: result.responseHeaders,
            },
          );
        }),
    },
  },
});
