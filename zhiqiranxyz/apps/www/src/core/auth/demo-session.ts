import type { AuthUserRole, RequestIdentity } from "@zhiqiran/auth/types";

export type DemoRole = "guest" | AuthUserRole;

export const DEMO_ROLE_STORAGE_KEY = "zhiqiranxyz.www.demo-role";

export function isDemoSessionEnabled() {
  return import.meta.env.DEV;
}

export function getStoredDemoRole(): DemoRole {
  if (!isDemoSessionEnabled() || typeof window === "undefined") {
    return "guest";
  }

  const value = window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY);
  if (
    value === "student" ||
    value === "parent" ||
    value === "teacher" ||
    value === "admin"
  ) {
    return value;
  }

  return "guest";
}

export function setStoredDemoRole(role: DemoRole) {
  if (!isDemoSessionEnabled() || typeof window === "undefined") {
    return;
  }

  if (role === "guest") {
    window.localStorage.removeItem(DEMO_ROLE_STORAGE_KEY);
    return;
  }

  window.localStorage.setItem(DEMO_ROLE_STORAGE_KEY, role);
}

export function createDemoIdentity(role: DemoRole): RequestIdentity {
  if (role === "guest") {
    return {
      sessionId: null,
      userId: null,
      username: null,
      email: null,
      role: null,
      displayName: "访客用户",
      expiresAt: null,
      isAuthenticated: false,
      authProvider: null,
      isAdmin: false,
    };
  }

  return {
    sessionId: `demo-session-${role}`,
    userId: `demo-${role}`,
    username: `${role}_demo`,
    email: `${role}@demo.zhiqiran.xyz`,
    role,
    displayName: `演示${role === "admin" ? "管理员" : role === "teacher" ? "教师" : role === "parent" ? "家长" : "学生"}`,
    expiresAt: null,
    isAuthenticated: true,
    authProvider: "demo",
    isAdmin: role === "admin",
  };
}
