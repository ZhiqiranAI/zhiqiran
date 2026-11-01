import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute(
  "/api/learner/courses/$subjectId/study/$lessonId",
)({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
