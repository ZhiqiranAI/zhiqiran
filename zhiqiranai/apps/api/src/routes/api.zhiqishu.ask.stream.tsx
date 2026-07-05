import { createFileRoute } from "@tanstack/react-router";

import { requireRequestIdentity } from "#/server/auth/identity";
import { toAppError } from "#/server/core/errors";
import { createSseResponse } from "#/server/core/sse";
import { getRequestId } from "#/server/core/request-id";
import { streamZhiqishuAsk } from "#/server/modules/zhiqishu/service";
import { zhiqishuAskStreamRequestSchema } from "#/server/modules/zhiqishu/schemas";

export const Route = createFileRoute("/api/zhiqishu/ask/stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const requestId = getRequestId(request);

        try {
          const identity = await requireRequestIdentity(request);
          const payload = zhiqishuAskStreamRequestSchema.parse(
            await request.json(),
          );

          return createSseResponse(
            streamZhiqishuAsk({
              requestId,
              identity,
              payload,
            }),
          );
        } catch (error) {
          const appError = toAppError(error);

          return createSseResponse(
            (async function* () {
              yield {
                event: "response.failed",
                data: {
                  requestId,
                  errorCode: appError.code,
                  message: appError.message,
                },
              };
            })(),
          );
        }
      },
    },
  },
});
