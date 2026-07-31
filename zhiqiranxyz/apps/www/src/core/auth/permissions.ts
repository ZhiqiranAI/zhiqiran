import type { RequestIdentity } from "@zhiqiran/auth/types";

import { runtimeEnv } from "@/core/config/runtime-env";

export type SkillAccessLevel = "public" | "authenticated" | "admin";

function hasSessionReadPermission(identity: RequestIdentity) {
  return identity.role === "student" || identity.role === "teacher" || identity.role === "admin";
}

function hasAdminReadPermission(identity: RequestIdentity) {
  return identity.role === "admin" && Boolean(identity.isAdmin);
}

export function canAccessLevelForPolicy(
  identity: RequestIdentity,
  accessLevel: SkillAccessLevel,
  loginAccessControlEnabled: boolean,
) {
  if (!loginAccessControlEnabled) {
    return true;
  }

  if (accessLevel === "public") {
    return identity.isAuthenticated;
  }

  if (accessLevel === "authenticated") {
    return identity.isAuthenticated && hasSessionReadPermission(identity);
  }

  return hasAdminReadPermission(identity);
}

export function canAccessLevel(
  identity: RequestIdentity,
  accessLevel: SkillAccessLevel,
) {
  return canAccessLevelForPolicy(
    identity,
    accessLevel,
    runtimeEnv.loginAccessControlEnabled,
  );
}

export function describeAccessLevel(accessLevel: SkillAccessLevel) {
  if (!runtimeEnv.loginAccessControlEnabled) {
    return "已关闭登录校验";
  }

  switch (accessLevel) {
    case "public":
      return "登录后可用";
    case "authenticated":
      return "登录后可用";
    case "admin":
      return "管理员可用";
    default:
      return "登录后可用";
  }
}
