import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { sendSmsVerificationCode } from "#/server/auth/register-service";
import { jsonOk, withApiHandler } from "#/server/core/response";

const inputSchema = z.object({
  phone: z.string().trim().min(1, "请输入手机号。"),
  purpose: z.enum(["register", "login"]).default("register"),
});

export const Route = createFileRoute("/api/auth/sms/send")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        withApiHandler(request, async (requestId) => {
          const body = inputSchema.parse(await request.json());
          const result = await sendSmsVerificationCode({
            ...body,
            request,
            requestId,
          });

          return jsonOk(requestId, result);
        }),
    },
  },
});
