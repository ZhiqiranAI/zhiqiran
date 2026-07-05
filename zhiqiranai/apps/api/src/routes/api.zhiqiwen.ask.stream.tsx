import { createFileRoute } from "@tanstack/react-router";

import { requireRequestIdentity } from "#/server/auth/identity";
import { toAppError } from "#/server/core/errors";
import { getRequestId } from "#/server/core/request-id";
import { createSseResponse } from "#/server/core/sse";
import { streamZhiqiwenAsk } from "#/server/modules/zhiqiwen/service";
import { zhiqiwenAskStreamRequestSchema } from "#/server/modules/zhiqiwen/schemas";

export const Route = createFileRoute("/api/zhiqiwen/ask/stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const requestId = getRequestId(request);

        try {
          const identity = await requireRequestIdentity(request);
          const payload = zhiqiwenAskStreamRequestSchema.parse(
            await request.json(),
          );

          return createSseResponse(
            streamZhiqiwenAsk({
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
                event: "error",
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
