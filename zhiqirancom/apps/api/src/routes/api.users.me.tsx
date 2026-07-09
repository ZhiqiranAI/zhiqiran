import { createFileRoute } from "@tanstack/react-router";

import { requireRequestIdentity } from "#/server/auth/identity";
import { getPermissions } from "#/server/auth/permissions";
import { jsonOk, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/users/me")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const identity = await requireRequestIdentity(request);

          return jsonOk(requestId, {
            id: identity.userId,
            username: identity.username,
            email: identity.email,
            role: identity.role,
            isAdmin: identity.isAdmin,
            permissions: getPermissions(identity.role),
          });
        }),
    },
  },
});
