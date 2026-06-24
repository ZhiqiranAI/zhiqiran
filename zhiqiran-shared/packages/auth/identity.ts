import "server-only";

import { performance } from "node:perf_hooks";

import type { NextRequest } from "next/server";

import type { RequestIdentity } from "./types";
import { getCloudbaseServerAuthClient } from "@zhiqiran/cloudbase/server-auth";

export function getRequestIdentity(request: NextRequest): RequestIdentity {
  void request;
  return {
    userId: null,
    email: null,
    isAuthenticated: false,
  };
}

export async function getServerRequestIdentity(): Promise<RequestIdentity> {
  const start = performance.now();
  const cloudbase = await getCloudbaseServerAuthClient();
  const {
    data: { user },
  } = await cloudbase.auth.getUser();

  const isAdmin =
    (user?.app_metadata?.role as string | undefined) === "admin" ||
    (user?.user_metadata?.role as string | undefined) === "admin";

  console.info("[PlatformCoreAuthPerf]", {
    scope: "getServerRequestIdentity",
    durationMs: Number((performance.now() - start).toFixed(1)),
    isAuthenticated: Boolean(user?.id),
    authProvider: "cloudbase",
    isAdmin,
  });

  return {
    userId: user?.id ?? null,
    email: user?.email ?? null,
    isAuthenticated: Boolean(user?.id),
    authProvider: "cloudbase",
    isAdmin,
  };
}

export async function getAuthAwareRequestIdentity(
  request: NextRequest,
): Promise<RequestIdentity> {
  void request;
  return getServerRequestIdentity();
}
