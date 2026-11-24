import { createFileRoute } from "@tanstack/react-router";
const respond = async ({ request }: { request: Request }) =>
  (await import("../server/runtime.server")).runtime.api(request);
export const Route = createFileRoute(
  "/api/courses/$courseId/lessons/$lessonId/media/$partId",
)({
  server: { handlers: { GET: respond, HEAD: respond } },
});
