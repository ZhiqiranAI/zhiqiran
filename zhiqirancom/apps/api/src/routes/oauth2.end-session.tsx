import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { endOAuthSession } from "#/server/auth/oauth-service";
import { withApiHandler } from "#/server/core/response";

const searchSchema = z.object({
  returnTo: z.string().trim().optional(),
});

export const Route = createFileRoute("/oauth2/end-session")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const url = new URL(request.url);
          const input = searchSchema.parse(
            Object.fromEntries(url.searchParams.entries()),
          );
          const result = await endOAuthSession({
            request,
            requestId,
            returnTo: input.returnTo,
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
          const formData = await request.formData();
          const input = searchSchema.parse(
            Object.fromEntries(formData.entries()),
          );
          const result = await endOAuthSession({
            request,
            requestId,
            returnTo: input.returnTo,
          });

          return new Response(null, {
            status: 302,
            headers: {
              Location: result.redirectTo,
              "Set-Cookie": result.clearCookieHeader,
            },
          });
        }),
    },
  },
});
