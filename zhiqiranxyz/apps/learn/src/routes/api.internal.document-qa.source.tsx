import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/internal/document-qa/source")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
