import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/internal/evidence")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
