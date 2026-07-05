import "server-only";

import type postgres from "postgres";

import {
  getPlatformPgPool,
  withPlatformTransaction,
  type PlatformPgPool,
  type PlatformPgTransaction,
} from "@zhiqiran/platform/database";

export interface RepositoryAccessContext {
  actingUserId?: string | null;
  actorUserId?: string | null;
  isAdmin?: boolean;
  requestId?: string | null;
}

export function getSql() {
  return getPlatformPgPool();
}

export async function withTransaction<T>(
  callback: (tx: PlatformPgTransaction) => Promise<T>,
) {
  return withPlatformTransaction(callback);
}

export function resolveActorUserId(access?: RepositoryAccessContext | null) {
  return access?.actorUserId ?? access?.actingUserId ?? null;
}

export function shouldBypassOwnership(access?: RepositoryAccessContext | null) {
  return Boolean(access?.isAdmin);
}

export function assertAdminAccess(
  access?: RepositoryAccessContext | null,
  message = "当前调用缺少管理员上下文，禁止绕过共享仓储所有权约束。",
) {
  if (!shouldBypassOwnership(access)) {
    throw new Error(message);
  }
}

export function createAuditStamp(access?: RepositoryAccessContext | null) {
  return {
    actorUserId: resolveActorUserId(access),
    requestId: access?.requestId ?? null,
    isAdmin: shouldBypassOwnership(access),
    recordedAt: new Date().toISOString(),
  } satisfies Record<string, unknown>;
}

export type SqlExecutor = postgres.Sql<any> | PlatformPgPool | PlatformPgTransaction;
