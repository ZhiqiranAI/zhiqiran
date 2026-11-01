import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute(
  "/api/learner/courses/$subjectId/study/$lessonId/parts/$partId",
)({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
      HEAD: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
