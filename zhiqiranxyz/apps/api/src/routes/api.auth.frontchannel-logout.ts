import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAuthService = import.meta.env.SSR
  ? () => import("@/server/auth/service")
  : null;

export const Route = createFileRoute("/api/auth/frontchannel-logout")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { logoutCurrentSession } = await loadAuthService!();
            const { jsonOk } = await loadResponse!();
            const result = await logoutCurrentSession({
              request,
              requestId,
            });

            return jsonOk(
              requestId,
              {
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
