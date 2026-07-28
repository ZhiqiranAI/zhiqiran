import type { RequestIdentity } from "@zhiqiran/auth/types";

export type SkillAccessLevel = "public" | "authenticated" | "admin";

function hasSessionReadPermission(identity: RequestIdentity) {
  return identity.role === "student" || identity.role === "teacher" || identity.role === "admin";
}

function hasAdminReadPermission(identity: RequestIdentity) {
  return identity.role === "admin" && Boolean(identity.isAdmin);
}

export function canAccessLevel(
  identity: RequestIdentity,
  accessLevel: SkillAccessLevel,
) {
  if (accessLevel === "public") {
    return true;
  }

  if (accessLevel === "authenticated") {
    return identity.isAuthenticated && hasSessionReadPermission(identity);
  }

  return hasAdminReadPermission(identity);
}

export function describeAccessLevel(accessLevel: SkillAccessLevel) {
  switch (accessLevel) {
    case "authenticated":
      return "登录后可用";
    case "admin":
      return "管理员可用";
    default:
      return "公开可访问";
  }
}
