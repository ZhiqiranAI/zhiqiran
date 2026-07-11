import { createFileRoute } from "@tanstack/react-router";

import { GET, POST } from "#/server/auth/tanstack-auth";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => GET({ request }),
      POST: ({ request }) => POST({ request }),
    },
  },
});
