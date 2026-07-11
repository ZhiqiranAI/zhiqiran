import { createFileRoute } from "@tanstack/react-router";

import { parseRegisterInput } from "#/server/auth/schemas";
import { registerManualUser } from "#/server/auth/register-service";
import { isHtmlFormRequest } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/register")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseRegisterInput(request);
          const result = await registerManualUser({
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
