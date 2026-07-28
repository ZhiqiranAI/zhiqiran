import type { AuthUserRole, RequestIdentity } from "@zhiqiran/auth/types";

import { getPlatformBrowserConfig, runtimeEnv } from "@/core/config/runtime-env";

import { createDemoIdentity, getStoredDemoRole, type DemoRole } from "./demo-session";

interface PlatformAuthSessionPayload {
  readonly authenticated: boolean;
  readonly userId: string | null;
  readonly username: string | null;
  readonly email?: string | null;
  readonly role?: string | null;
  readonly displayName?: string | null;
  readonly expiresAt?: string | null;
  readonly authProvider?: string | null;
  readonly isAdmin?: boolean;
}

function mapPlatformSessionToIdentity(
  session: PlatformAuthSessionPayload | null | undefined,
): RequestIdentity {
  const role =
    session?.role === "student" ||
    session?.role === "parent" ||
    session?.role === "teacher" ||
    session?.role === "admin"
      ? (session.role as AuthUserRole)
      : null;

  return {
    sessionId: session?.authenticated ? session.userId : null,
    userId: session?.authenticated ? session.userId : null,
    username: session?.username ?? null,
    email: session?.email ?? null,
    role,
    displayName: session?.displayName ?? session?.username ?? "已登录用户",
    expiresAt: session?.expiresAt ?? null,
    isAuthenticated: Boolean(session?.authenticated && session?.userId),
    authProvider: session?.authProvider ?? null,
    isAdmin: Boolean(session?.isAdmin || role === "admin"),
  };
}

async function fetchPlatformSession(
  endpoint: string,
): Promise<PlatformAuthSessionPayload> {
  const response = await fetch(endpoint, {
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("读取统一认证会话失败。");
  }

  return (await response.json()) as PlatformAuthSessionPayload;
}

export async function resolveIdentity(): Promise<RequestIdentity> {
  const demoRole = getStoredDemoRole();
  if (demoRole !== "guest") {
    return createDemoIdentity(demoRole);
  }

  const platformConfig = getPlatformBrowserConfig();
  if (!platformConfig) {
    return createDemoIdentity("guest");
  }

  try {
    const session = await fetchPlatformSession(runtimeEnv.authSessionEndpoint);
    return mapPlatformSessionToIdentity(session);
  } catch {
    return createDemoIdentity("guest");
  }
}

export async function switchIdentity(role: DemoRole) {
  if (role === "guest") {
    return createDemoIdentity("guest");
  }

  return createDemoIdentity(role);
}
