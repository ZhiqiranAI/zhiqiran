import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { beginOAuthAuthorize } from "#/server/auth/oauth-service";
import { withApiHandler } from "#/server/core/response";

const searchSchema = z.object({
  response_type: z.literal("code").default("code"),
  client_id: z.string().trim().min(1),
  redirect_uri: z.string().trim().url(),
  scope: z.string().trim().optional(),
  state: z.string().trim().optional(),
  nonce: z.string().trim().optional(),
  code_challenge: z.string().trim().optional(),
  code_challenge_method: z.string().trim().optional(),
});

export const Route = createFileRoute("/oauth2/authorize")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const url = new URL(request.url);
          const input = searchSchema.parse(
            Object.fromEntries(url.searchParams.entries()),
          );
          const result = await beginOAuthAuthorize({
            request,
            requestId,
            clientId: input.client_id,
            redirectUri: input.redirect_uri,
            scope: input.scope,
            state: input.state,
            nonce: input.nonce,
            codeChallenge: input.code_challenge,
            codeChallengeMethod: input.code_challenge_method,
          });

          return new Response(null, {
            status: 302,
            headers: {
              Location: result.redirectTo,
            },
          });
        }),
    },
  },
});
