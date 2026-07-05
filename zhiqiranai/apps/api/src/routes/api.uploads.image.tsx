import { createFileRoute } from "@tanstack/react-router";

import { requireRequestIdentity } from "#/server/auth/identity";
import { jsonNotImplemented, withApiHandler } from "#/server/core/response";

export const Route = createFileRoute("/api/uploads/image")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          await requireRequestIdentity(request);

          return jsonNotImplemented(
            requestId,
            "图片上传链路将在后续阶段接入 @zhiqiran/upload 与 file_assets 落库逻辑。",
          );
        }),
    },
  },
});
