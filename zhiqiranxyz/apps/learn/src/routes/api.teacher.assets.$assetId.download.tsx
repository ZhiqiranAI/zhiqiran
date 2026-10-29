import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/teacher/assets/$assetId/download")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
      HEAD: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
