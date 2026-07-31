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

export const Route = createFileRoute("/api/auth/login/password")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { parseLoginInput } = await loadAuthSchemas!();
            const { isHtmlFormRequest, loginWithPhonePassword } =
              await loadAuthService!();
            const { jsonOk } = await loadResponse!();
            const input = await parseLoginInput(request);
            const result = await loginWithPhonePassword({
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
          },
        ),
    },
  },
} as any);
