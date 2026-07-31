import { createFileRoute } from "@tanstack/react-router";
import { AUTH_ERROR_CODES } from "@zhiqiranxyz/core";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAdminService = import.meta.env.SSR
  ? () => import("@/server/auth/admin-service")
  : null;
const loadErrors = import.meta.env.SSR
  ? () => import("@/server/core/errors")
  : null;

export const Route = createFileRoute("/api/auth/admin/sessions/revoke")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { revokeAdminManagedSession } = await loadAdminService!();
            const { AppError } = await loadErrors!();
            const { jsonOk } = await loadResponse!();
            const body = (await request.json()) as { sessionId?: string };
            const sessionId = body.sessionId?.trim();
            if (!sessionId) {
              throw new AppError({
                status: 400,
                code: AUTH_ERROR_CODES.required,
                message: "请提供待吊销的 sessionId。",
              });
            }

            const revokedSession = await revokeAdminManagedSession({
              request,
              sessionId,
            });

            return jsonOk(requestId, revokedSession);
          },
        ),
    },
  },
} as any);
