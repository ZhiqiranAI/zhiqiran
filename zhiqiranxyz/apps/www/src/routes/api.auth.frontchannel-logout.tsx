import { createFileRoute } from "@tanstack/react-router";
import {
  AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY,
  frontchannelLogoutInputSchema,
} from "@zhiqiranxyz/core";

export const Route = createFileRoute("/api/auth/frontchannel-logout")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const contentType = request.headers.get("content-type") ?? "";
        const body = contentType.includes("application/json")
          ? await request.json()
          : {};

        const payload = frontchannelLogoutInputSchema.parse(body);

        return Response.json(
          {
            success: true,
            clearedAt: payload.clearedAt,
            signalKey: AUTH_FRONTCHANNEL_LOGOUT_SIGNAL_KEY,
          },
          {
            headers: {
              "Cache-Control": "no-store",
              "Clear-Site-Data": "\"storage\", \"cache\"",
            },
          },
        );
      },
    },
  },
} as any);
