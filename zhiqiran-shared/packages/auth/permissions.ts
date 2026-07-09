import type { AuthUserRole } from "./types";

export type AuthPermission =
  | "session:read"
  | "session:write"
  | "admin:read"
  | "admin:write";

const rolePermissions: Record<AuthUserRole, AuthPermission[]> = {
  student: ["session:read", "session:write"],
  parent: ["session:read"],
  teacher: ["session:read", "session:write"],
  admin: ["session:read", "session:write", "admin:read", "admin:write"],
};

export function getAuthPermissions(role: AuthUserRole | null | undefined) {
  return role ? rolePermissions[role] : [];
}

export function hasAuthPermission(
  role: AuthUserRole | null | undefined,
  permission: AuthPermission,
) {
  return getAuthPermissions(role).includes(permission);
}
