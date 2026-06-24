"use client";

import type { AuthSessionResponse } from "./types";
import { getCloudbasePublicConfig } from "@zhiqiran/cloudbase/public-config";

export async function requestAuthSession() {
  const config = getCloudbasePublicConfig();
  const endpoint = config?.authSessionEndpoint ?? "/api/auth/session";

  const response = await fetch(endpoint, {
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error ?? "读取登录状态失败。");
  }

  return (await response.json()) as AuthSessionResponse;
}
