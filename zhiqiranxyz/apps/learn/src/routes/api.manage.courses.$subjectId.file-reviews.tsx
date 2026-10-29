import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute(
  "/api/manage/courses/$subjectId/file-reviews",
)({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
      POST: async ({ request }: { request: Request }) =>
        (await import("../server/runtime.server")).runtime.api(request),
    },
  },
});
