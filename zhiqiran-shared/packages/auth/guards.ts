import type { RequestIdentity } from "./types";

export function requireAuthenticatedUser(
  identity: RequestIdentity | null | undefined,
): asserts identity is RequestIdentity & {
  userId: string;
  isAuthenticated: true;
} {
  if (!identity?.isAuthenticated || !identity.userId) {
    throw new Error("当前请求未通过登录认证。");
  }
}

export function assertResourceOwner(
  identity: RequestIdentity | null | undefined,
  ownerUserId: string | null | undefined,
) {
  requireAuthenticatedUser(identity);

  if (!ownerUserId || (!identity.isAdmin && identity.userId !== ownerUserId)) {
    throw new Error("当前用户无权访问该资源。");
  }
}

export function assertAdminContext(identity: RequestIdentity | null | undefined) {
  requireAuthenticatedUser(identity);

  if (!identity.isAdmin) {
    throw new Error("当前请求缺少管理员上下文。");
  }
}
