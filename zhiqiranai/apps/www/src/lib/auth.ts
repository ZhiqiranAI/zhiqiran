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

function createAuthHref(pathname: string, returnTo?: string) {
  const searchParams = new URLSearchParams();

  if (returnTo) {
    searchParams.set("returnTo", returnTo);
  }

  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function getSiteTargets(): SiteTargets {
  return {
    homeUrl: readClientEnv("VITE_WWW_BASE_URL") || "https://www.zhiqiran.ai",
    shuAppUrl: readClientEnv("VITE_SHU_APP_URL") || "https://shu.zhiqiran.ai",
    wenAppUrl: readClientEnv("VITE_WEN_APP_URL") || "https://wen.zhiqiran.ai",
  };
}

export function createLoginHref(returnTo?: string) {
  return createAuthHref("/api/auth/login", returnTo);
}

export function createLogoutHref(returnTo?: string) {
  return createAuthHref("/api/auth/logout", returnTo);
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
