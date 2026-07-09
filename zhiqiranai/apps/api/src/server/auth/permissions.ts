import {
  getAuthPermissions,
  hasAuthPermission,
} from "@zhiqiran/auth/permissions";
import type { AuthPermission } from "@zhiqiran/auth/permissions";

import type { AppUserRole } from "#/lib/contracts/auth";

export type AppPermission = AuthPermission;

export function getPermissions(role: AppUserRole | null) {
  return getAuthPermissions(role);
}

export function hasPermission(
  role: AppUserRole | null,
  permission: AppPermission,
) {
  return hasAuthPermission(role, permission);
}
