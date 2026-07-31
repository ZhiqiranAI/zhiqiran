import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAdminService = import.meta.env.SSR
  ? () => import("@/server/auth/admin-service")
  : null;

export const Route = createFileRoute("/api/auth/admin/audit")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { searchAdminAuditEvents } = await loadAdminService!();
            const { jsonOk } = await loadResponse!();
            const url = new URL(request.url);
            const events = await searchAdminAuditEvents({
              request,
              userId: url.searchParams.get("userId"),
              action: url.searchParams.get("action"),
              bizModule: url.searchParams.get("bizModule"),
              limit: Number(url.searchParams.get("limit") ?? 50),
            });

            return jsonOk(requestId, events);
          },
        ),
    },
  },
} as any);
