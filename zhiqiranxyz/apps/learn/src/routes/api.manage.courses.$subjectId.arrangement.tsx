import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute(
  "/api/manage/courses/$subjectId/arrangement",
)({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
