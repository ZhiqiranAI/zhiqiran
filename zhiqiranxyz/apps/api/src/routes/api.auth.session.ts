import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAuthIdentity = import.meta.env.SSR
  ? () => import("@/server/auth/identity")
  : null;

export const Route = createFileRoute("/api/auth/session")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { buildSessionResponse, readCurrentSession } =
              await loadAuthIdentity!();
            const { jsonOk } = await loadResponse!();
            const session = await readCurrentSession(request);
            return jsonOk(requestId, buildSessionResponse(session));
          },
        ),
    },
  },
} as any);
