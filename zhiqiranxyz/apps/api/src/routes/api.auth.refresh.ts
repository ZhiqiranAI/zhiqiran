import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAuthService = import.meta.env.SSR
  ? () => import("@/server/auth/service")
  : null;

export const Route = createFileRoute("/api/auth/refresh")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { refreshCurrentAuthSession } = await loadAuthService!();
            const { jsonOk } = await loadResponse!();
            const result = await refreshCurrentAuthSession({
              request,
              requestId,
            });

            return jsonOk(requestId, result.session, {
              headers: {
                "Set-Cookie": result.setCookieHeader,
              },
            });
          },
        ),
    },
  },
} as any);
