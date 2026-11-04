import { createFileRoute } from "@tanstack/react-router";
const handle = async ({ request }: { request: Request }) =>
  (await import("../server/runtime.server")).runtime.api(request);

export const Route = createFileRoute("/api/learner/remediation")({
  server: { handlers: { GET: handle, POST: handle } },
});
