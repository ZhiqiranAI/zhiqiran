import { createFileRoute } from "@tanstack/react-router";

import { buildCallbackFailedPath } from "#/lib/callback-failure";
import { parseCallbackInput } from "#/server/auth/schemas";
import { completeOAuthCallback } from "#/server/auth/service";
import { getRequestId } from "#/server/core/request-id";
import { jsonError, jsonOk, withApiHandler } from "#/server/core/response";
import { resolveSafeReturnTo } from "#/server/auth/redirect";
import { toAppError } from "#/server/core/errors";

export const Route = createFileRoute("/api/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestId = getRequestId(request);

        try {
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
        } catch (error) {
          const appError = toAppError(error);
          const input = await parseCallbackInput(request).catch(() => ({
            returnTo: undefined,
          }));
          const redirectTo = buildCallbackFailedPath({
            errorCode: appError.code,
            requestId,
            returnTo: resolveSafeReturnTo(request, input.returnTo),
          });

          return new Response(null, {
            status: 302,
            headers: {
              Location: redirectTo,
            },
          });
        }
      },
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const input = await parseCallbackInput(request);
          try {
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
          } catch (error) {
            return jsonError(toAppError(error), requestId);
          }
        }),
    },
  },
});
