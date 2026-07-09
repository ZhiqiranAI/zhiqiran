import { createFileRoute } from "@tanstack/react-router";

import { parseLoginInput } from "#/server/auth/schemas";
import { isHtmlFormRequest, loginWithPassword } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseLoginInput(request);
          const result = await loginWithPassword({
            ...input,
            request,
            requestId,
          });

          if (isHtmlFormRequest(request)) {
            return new Response(null, {
              status: 302,
              headers: {
                Location: result.redirectTo,
                "Set-Cookie": result.setCookieHeader,
              },
            });
          }

          return jsonOk(
            requestId,
            {
              ...result.session,
              redirectTo: result.redirectTo,
            },
            {
              headers: {
                "Set-Cookie": result.setCookieHeader,
              },
            },
          );
        }),
    },
  },
});
