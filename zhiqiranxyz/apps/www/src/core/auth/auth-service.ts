import type { AuthUserRole, RequestIdentity } from "@zhiqiran/auth/types";
import type { SharedAuthSessionSummary } from "@zhiqiranxyz/core";

import { fetchRouteAuthSession } from "@/core/auth/auth-queries";

import {
  createDemoIdentity,
  getStoredDemoRole,
  isDemoSessionEnabled,
  type DemoRole,
} from "./demo-session";

function mapPlatformSessionToIdentity(
  session: SharedAuthSessionSummary | null | undefined,
): RequestIdentity {
  const role =
    session?.role === "student" ||
    session?.role === "parent" ||
    session?.role === "teacher" ||
    session?.role === "admin"
      ? (session.role as AuthUserRole)
      : null;

  return {
    sessionId: session?.authenticated ? session.sessionId ?? null : null,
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

export async function resolveIdentity(): Promise<RequestIdentity> {
  try {
    const session = (await fetchRouteAuthSession()) as SharedAuthSessionSummary | null;
    if (session?.authenticated && session.userId) {
      return mapPlatformSessionToIdentity(session);
    }
  } catch {
    if (!isDemoSessionEnabled()) {
      return createDemoIdentity("guest");
    }
  }

  if (isDemoSessionEnabled()) {
    return createDemoIdentity(getStoredDemoRole());
  }

  return createDemoIdentity("guest");
}

export async function switchIdentity(role: DemoRole) {
  if (!isDemoSessionEnabled()) {
    return resolveIdentity();
  }

  if (role === "guest") {
    return createDemoIdentity("guest");
  }

  return createDemoIdentity(role);
}
