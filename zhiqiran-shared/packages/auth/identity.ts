import "server-only";

import { performance } from "node:perf_hooks";

import type { NextRequest } from "next/server";

import type { RequestIdentity } from "./types";
import { getPlatformServerAuthClient } from "@zhiqiran/platform/server-auth";

export function getRequestIdentity(request: NextRequest): RequestIdentity {
  void request;
  return {
    userId: null,
    username: null,
    isAuthenticated: false,
  };
}

export async function getServerRequestIdentity(): Promise<RequestIdentity> {
  const start = performance.now();
  const authClient = await getPlatformServerAuthClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  const isAdmin =
    (user?.app_metadata?.role as string | undefined) === "admin" ||
    (user?.user_metadata?.role as string | undefined) === "admin";

  console.info("[PlatformCoreAuthPerf]", {
    scope: "getServerRequestIdentity",
    durationMs: Number((performance.now() - start).toFixed(1)),
    isAuthenticated: Boolean(user?.id),
    authProvider: "platform",
    isAdmin,
  });

  return {
    userId: user?.id ?? null,
    username:
      (user?.user_metadata?.username as string | undefined) ??
      user?.email ??
      null,
    email: user?.email ?? null,
    isAuthenticated: Boolean(user?.id),
    authProvider: "platform",
    isAdmin,
  };
}

export async function getAuthAwareRequestIdentity(
  request: NextRequest,
): Promise<RequestIdentity> {
  void request;
  return getServerRequestIdentity();
}
