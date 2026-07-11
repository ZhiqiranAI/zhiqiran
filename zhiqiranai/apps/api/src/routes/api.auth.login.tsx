import { createFileRoute } from "@tanstack/react-router";

import { parseLoginInput } from "#/server/auth/schemas";
import { beginLoginRedirect, isHtmlFormRequest } from "#/server/auth/service";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseLoginInput(request);
          const result = await beginLoginRedirect({
            returnTo: input.returnTo,
            request,
            requestId,
          });

          return new Response(null, {
            status: 302,
            headers: {
              Location: result.redirectTo,
              "Set-Cookie": result.transactionCookieHeader,
            },
          });
        }),
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseLoginInput(request);
          const result = await beginLoginRedirect({
            returnTo: input.returnTo,
            request,
            requestId,
          });

          if (isHtmlFormRequest(request)) {
            return new Response(null, {
              status: 302,
              headers: {
                Location: result.redirectTo,
                "Set-Cookie": result.transactionCookieHeader,
              },
            });
          }

          return jsonOk(
            requestId,
            {
              authProvider: result.provider,
              redirectTo: result.redirectTo,
            },
            {
              headers: {
                "Set-Cookie": result.transactionCookieHeader,
              },
            },
          );
        }),
    },
  },
});
