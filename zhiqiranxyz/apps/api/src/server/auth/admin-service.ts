import { AUTH_ERROR_CODES } from "@zhiqiranxyz/core";

import { requireRequestIdentity } from "@/server/auth/identity";
import { AppError } from "@/server/core/errors";
import { getRequestId } from "@/server/core/request-id";

async function loadSessionStore() {
  return import("@/server/auth/session-store");
}

async function loadAuditService() {
  return import("@/server/core/audit");
}

async function requireAdminIdentity(request: Request) {
  const identity = await requireRequestIdentity(request);

  if (!identity.isAdmin) {
    throw new AppError({
      status: 403,
      code: AUTH_ERROR_CODES.forbidden,
      message: "当前账号没有管理端访问权限。",
    });
  }

  return identity;
}

export async function listAdminManagedSessions(input: {
  request: Request;
  userId?: string | null;
  includeRevoked?: boolean;
  limit?: number;
}) {
  const { listStoredSessions } = await loadSessionStore();
  await requireAdminIdentity(input.request);
  return listStoredSessions({
    userId: input.userId,
    includeRevoked: input.includeRevoked,
    limit: input.limit,
  });
}

export async function revokeAdminManagedSession(input: {
  request: Request;
  sessionId: string;
}) {
  const { revokeStoredSession } = await loadSessionStore();
  const { recordAuditEvent } = await loadAuditService();
  const admin = await requireAdminIdentity(input.request);
  const revokedSession = await revokeStoredSession(input.sessionId);

  await recordAuditEvent({
    requestId: getRequestId(input.request),
    userId: admin.userId,
    bizModule: "auth_admin",
    action: "session.revoke.manual",
    payload: {
      targetSessionId: input.sessionId,
      targetUserId: revokedSession?.userId ?? null,
    },
  });

  return revokedSession;
}

export async function searchAdminAuditEvents(input: {
  request: Request;
  userId?: string | null;
  action?: string | null;
  bizModule?: string | null;
  limit?: number;
}) {
  const { searchAuditEvents } = await loadAuditService();
  await requireAdminIdentity(input.request);
  return searchAuditEvents({
    userId: input.userId,
    action: input.action,
    bizModule: input.bizModule,
    limit: input.limit,
  });
}
