import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { exchangeOAuthToken } from "#/server/auth/oauth-service";
import { jsonOk, withApiHandler } from "#/server/core/response";

const inputSchema = z.object({
  grant_type: z.string().trim().min(1),
  code: z.string().trim().optional(),
  code_verifier: z.string().trim().optional(),
  redirect_uri: z.string().trim().optional(),
  refresh_token: z.string().trim().optional(),
  client_id: z.string().trim().min(1),
  client_secret: z.string().trim().optional(),
});

async function parseBody(request: Request) {
  const formData = await request.formData();
  return inputSchema.parse(
    Object.fromEntries(
      Array.from(formData.entries()).map(([key, value]) => [
        key,
        String(value),
      ]),
    ),
  );
}

export const Route = createFileRoute("/oauth2/token")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseBody(request);
          const result = await exchangeOAuthToken({
            requestId,
            grantType: input.grant_type,
            code: input.code,
            codeVerifier: input.code_verifier,
            redirectUri: input.redirect_uri,
            refreshToken: input.refresh_token,
            clientId: input.client_id,
            clientSecret: input.client_secret,
          });

          return jsonOk(requestId, {
            access_token: result.accessToken,
            token_type: result.tokenType,
            expires_in: result.expiresIn,
            refresh_token: result.refreshToken,
            id_token: result.idToken,
            scope: result.scope,
          });
        }),
    },
  },
});
