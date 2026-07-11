import { createFileRoute } from "@tanstack/react-router";

import { parseLogoutInput } from "#/server/auth/schemas";
import { isHtmlFormRequest, logoutCurrentSession } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/logout")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseLogoutInput(request);
          const result = await logoutCurrentSession({
            ...input,
            request,
            requestId,
          });

          return new Response(null, {
            status: 302,
            headers: {
              Location: result.redirectTo,
              "Set-Cookie": result.clearCookieHeader,
            },
          });
        }),
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseLogoutInput(request);
          const result = await logoutCurrentSession({
            ...input,
            request,
            requestId,
          });

          if (isHtmlFormRequest(request)) {
            return new Response(null, {
              status: 302,
              headers: {
                Location: result.redirectTo,
                "Set-Cookie": result.clearCookieHeader,
              },
            });
          }

          return jsonOk(
            requestId,
            {
              redirectTo: result.redirectTo,
              provider: result.provider,
            },
            {
              headers: {
                "Set-Cookie": result.clearCookieHeader,
              },
            },
          );
        }),
    },
  },
});
