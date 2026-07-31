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

export const Route = createFileRoute("/api/auth/logout")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { parseLogoutInput } = await loadAuthSchemas!();
            const { isHtmlFormRequest, logoutCurrentSession } =
              await loadAuthService!();
            const { jsonOk } = await loadResponse!();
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
                session: result.session,
              },
              {
                headers: {
                  "Set-Cookie": result.clearCookieHeader,
                },
              },
            );
          },
        ),
    },
  },
} as any);
