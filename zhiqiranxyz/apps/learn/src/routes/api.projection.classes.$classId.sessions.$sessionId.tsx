import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute(
  "/api/projection/classes/$classId/sessions/$sessionId",
)({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
