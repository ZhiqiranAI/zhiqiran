import { createFileRoute } from "@tanstack/react-router";
const handler = async ({ request }: { request: Request }) =>
  (await import("../server/runtime.server")).runtime.api(request);
export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: handler,
      POST: handler,
      HEAD: handler,
      PUT: handler,
      DELETE: handler,
      PATCH: handler,
    },
  },
});
