import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/teacher/packages/$jobId")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
      DELETE: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
