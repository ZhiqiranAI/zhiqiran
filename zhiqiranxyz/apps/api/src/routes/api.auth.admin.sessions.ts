import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAdminService = import.meta.env.SSR
  ? () => import("@/server/auth/admin-service")
  : null;

export const Route = createFileRoute("/api/auth/admin/sessions")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { listAdminManagedSessions } = await loadAdminService!();
            const { jsonOk } = await loadResponse!();
            const url = new URL(request.url);
            const sessions = await listAdminManagedSessions({
              request,
              userId: url.searchParams.get("userId"),
              includeRevoked: url.searchParams.get("includeRevoked") === "true",
              limit: Number(url.searchParams.get("limit") ?? 50),
            });

            return jsonOk(requestId, sessions);
          },
        ),
    },
  },
} as any);
