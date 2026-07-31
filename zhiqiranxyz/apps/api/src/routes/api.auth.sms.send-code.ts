import { createFileRoute } from "@tanstack/react-router";

const loadResponse = import.meta.env.SSR
  ? () => import("@/server/core/response")
  : null;
const loadAuthSchemas = import.meta.env.SSR
  ? () => import("@/server/auth/schemas")
  : null;
const loadRegisterService = import.meta.env.SSR
  ? () => import("@/server/auth/register-service")
  : null;

export const Route = createFileRoute("/api/auth/sms/send-code")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) =>
        (await loadResponse!()).withApiHandler(
          request,
          async (requestId) => {
            const { sendSmsVerificationCode } = await loadRegisterService!();
            const { parseSmsSendCodeInput } = await loadAuthSchemas!();
            const { jsonOk } = await loadResponse!();
            const input = await parseSmsSendCodeInput(request);
            const result = await sendSmsVerificationCode({
              phone: input.phone,
              purpose: input.scene,
              request,
              requestId,
            });

            return jsonOk(requestId, result);
          },
        ),
    },
  },
} as any);
