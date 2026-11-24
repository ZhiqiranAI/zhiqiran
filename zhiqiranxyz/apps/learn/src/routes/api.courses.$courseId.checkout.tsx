import { createFileRoute } from "@tanstack/react-router";
const respond = async ({ request }: { request: Request }) =>
  (await import("../server/runtime.server")).runtime.api(request);
export const Route = createFileRoute("/api/courses/$courseId/checkout")({
  server: { handlers: { GET: respond, POST: respond } },
});
