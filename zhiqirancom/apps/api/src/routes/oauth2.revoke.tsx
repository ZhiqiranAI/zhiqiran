import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { revokeOAuthToken } from "#/server/auth/oauth-service";
import { jsonOk, withApiHandler } from "#/server/core/response";

const inputSchema = z.object({
  token: z.string().trim().min(1),
});

export const Route = createFileRoute("/oauth2/revoke")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const formData = await request.formData();
          const input = inputSchema.parse(
            Object.fromEntries(formData.entries()),
          );
          return jsonOk(
            requestId,
            await revokeOAuthToken({
              token: input.token,
              requestId,
            }),
          );
        }),
    },
  },
});
