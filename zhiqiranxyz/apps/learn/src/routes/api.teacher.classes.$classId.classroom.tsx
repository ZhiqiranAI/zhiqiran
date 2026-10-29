import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/teacher/classes/$classId/classroom")(
  {
    server: {
      handlers: {
        GET: async ({ request }: { request: Request }) =>
          (await import("../server/runtime.server")).runtime.api(request),
        POST: async ({ request }: { request: Request }) =>
          (await import("../server/runtime.server")).runtime.api(request),
      },
    },
  },
);
