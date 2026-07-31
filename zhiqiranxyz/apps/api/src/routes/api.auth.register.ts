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

export const Route = createFileRoute("/api/auth/register")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { parseRegisterInput } = await loadAuthSchemas!();
            const { isHtmlFormRequest, registerWithPhonePassword } =
              await loadAuthService!();
            const { jsonOk } = await loadResponse!();
            const input = await parseRegisterInput(request);
            const result = await registerWithPhonePassword({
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
