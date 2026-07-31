import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAuthSchemas = import.meta.env.SSR
  ? () => import("@/server/auth/schemas")
  : null;
const loadAuthService = import.meta.env.SSR
  ? () => import("@/server/auth/service")
  : null;

export const Route = createFileRoute("/api/auth/password/reset")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { parseResetPasswordInput } = await loadAuthSchemas!();
            const { isHtmlFormRequest, resetPasswordBySmsCode } =
              await loadAuthService!();
            const { jsonOk } = await loadResponse!();
            const input = await parseResetPasswordInput(request);
            const result = await resetPasswordBySmsCode({
              ...input,
              request,
              requestId,
            });

            if (isHtmlFormRequest(request)) {
              return new Response(null, {
                status: 302,
                headers: {
                  Location: result.redirectTo,
                },
              });
            }

            return jsonOk(requestId, result);
          },
        ),
    },
  },
} as any);
