"use client";

import type { AuthSessionResponse } from "./types";
import { getPlatformAuthPublicConfig } from "@zhiqiran/platform/runtime-config";

interface AuthSessionEnvelope {
  success?: boolean;
  data?: AuthSessionResponse | null;
  error?: unknown;
}

export async function requestAuthSession() {
  const config = getPlatformAuthPublicConfig();
  const endpoint = config?.authSessionEndpoint ?? "/api/auth/session";

  const response = await fetch(endpoint, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error ?? "读取登录状态失败。");
  }

  const payload = (await response.json()) as AuthSessionResponse | AuthSessionEnvelope;

  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload.data ?? {
      authenticated: false,
      userId: null,
      email: null,
    }) as AuthSessionResponse;
  }

  return payload as AuthSessionResponse;
}
