export interface SiteAuthSession {
  sessionId?: string | null;
  authenticated: boolean;
  userId: string | null;
  username: string | null;
  email?: string | null;
  role?: "student" | "parent" | "teacher" | "admin" | null;
  displayName?: string | null;
  expiresAt?: string | null;
  authProvider?: string | null;
  isAdmin?: boolean;
}

export interface SiteTargets {
  homeUrl: string;
  shuAppUrl: string;
  wenAppUrl: string;
}

function readClientEnv(name: string) {
  return (import.meta.env[name as keyof ImportMetaEnv] as string | undefined)?.trim();
}

export function getSiteTargets(): SiteTargets {
  return {
    homeUrl: readClientEnv("VITE_WWW_BASE_URL") || "https://www.zhiqiran.ai",
    shuAppUrl: readClientEnv("VITE_SHU_APP_URL") || "https://shu.zhiqiran.ai",
    wenAppUrl: readClientEnv("VITE_WEN_APP_URL") || "https://wen.zhiqiran.ai",
  };
}

export function createLoginHref(returnTo?: string) {
  const url = new URL("/api/auth/login", window.location.origin);
  if (returnTo) {
    url.searchParams.set("returnTo", returnTo);
  }

  return url.toString();
}

export function createLogoutHref(returnTo?: string) {
  const url = new URL("/api/auth/logout", window.location.origin);
  if (returnTo) {
    url.searchParams.set("returnTo", returnTo);
  }

  return url.toString();
}

export async function fetchSiteAuthSession() {
  const response = await fetch("/api/auth/session", {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("读取统一认证会话失败。");
  }

  return (await response.json()) as SiteAuthSession;
}
