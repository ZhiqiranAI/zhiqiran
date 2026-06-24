import {
  deleteAiCommandIdempotencyRecord,
  listActiveAiCommandIdempotencyRecords,
  purgeExpiredAiCommandIdempotencyRecords,
  upsertAiCommandIdempotencyRecord,
} from "@zhiqiran/db/repositories/ai-command-idempotency-repository";

import type { DbBackedIdempotencyStore } from "../index";

export interface DbIdempotencyStoreOptions {
  readonly nowMs?: () => number;
  readonly defaultTtlMs?: number;
  readonly scope?: string;
  readonly onError?: (error: unknown) => void;
}

export function createDbIdempotencyStore(
  options: DbIdempotencyStoreOptions = {},
): DbBackedIdempotencyStore {
  const nowMs = options.nowMs ?? Date.now;
  const defaultTtlMs = options.defaultTtlMs ?? 60_000;
  const scope = options.scope ?? "default";
  const records = new Map<string, number>();
  const pending = new Set<Promise<unknown>>();

  function enqueue<T>(task: () => Promise<T>): void {
    const promise = task().catch((error) => {
      options.onError?.(error);
    });
    pending.add(promise);
    void promise.finally(() => {
      pending.delete(promise);
    });
  }

  function clearExpired(currentTime: number): void {
    for (const [key, expiresAt] of records.entries()) {
      if (expiresAt <= currentTime) {
        records.delete(key);
      }
    }
  }

  return {
    has(key, explicitNowMs) {
      const currentTime = explicitNowMs ?? nowMs();
      clearExpired(currentTime);
      return records.has(key);
    },
    remember(key, ttlMs = defaultTtlMs, explicitNowMs) {
      const currentTime = explicitNowMs ?? nowMs();
      clearExpired(currentTime);
      const expiresAt = currentTime + ttlMs;
      records.set(key, expiresAt);
      enqueue(() =>
        upsertAiCommandIdempotencyRecord({
          idempotencyKey: key,
          scope,
          expiresAt: new Date(expiresAt).toISOString(),
        }),
      );
    },
    forget(key) {
      records.delete(key);
      enqueue(() =>
        deleteAiCommandIdempotencyRecord({
          scope,
          idempotencyKey: key,
        }),
      );
    },
    async hydrate() {
      const currentTime = nowMs();
      clearExpired(currentTime);
      const rows = await listActiveAiCommandIdempotencyRecords({
        scope,
        now: new Date(currentTime).toISOString(),
      });
      for (const row of rows) {
        records.set(row.idempotencyKey, Date.parse(row.expiresAt));
      }
    },
    async drain() {
      await Promise.all(Array.from(pending));
    },
    async purgeExpired(explicitNowMs) {
      const currentTime = explicitNowMs ?? nowMs();
      clearExpired(currentTime);
      const removed = await purgeExpiredAiCommandIdempotencyRecords({
        scope,
        now: new Date(currentTime).toISOString(),
      });
      return removed.length;
    },
  };
}
