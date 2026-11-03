import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute(
  "/api/learner/courses/$subjectId/prerequisites",
)({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
