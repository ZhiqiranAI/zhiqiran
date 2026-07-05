import type { AppUserRole } from "#/lib/contracts/auth";

export type AppPermission =
  | "session:read"
  | "session:write"
  | "admin:read"
  | "admin:write";

const rolePermissions: Record<AppUserRole, AppPermission[]> = {
  student: ["session:read", "session:write"],
  parent: ["session:read"],
  teacher: ["session:read", "session:write"],
  admin: ["session:read", "session:write", "admin:read", "admin:write"],
};

export function getPermissions(role: AppUserRole | null) {
  return role ? rolePermissions[role] : [];
}

export function hasPermission(
  role: AppUserRole | null,
  permission: AppPermission,
) {
  return getPermissions(role).includes(permission);
}
