import type { IdempotencyStore } from "../index";

export interface MemoryIdempotencyStoreOptions {
  readonly nowMs?: () => number;
}

export function createMemoryIdempotencyStore(
  options: MemoryIdempotencyStoreOptions = {},
): IdempotencyStore {
  const nowMs = options.nowMs ?? Date.now;
  const records = new Map<string, number>();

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
    remember(key, ttlMs = 60_000, explicitNowMs) {
      const currentTime = explicitNowMs ?? nowMs();
      clearExpired(currentTime);
      records.set(key, currentTime + ttlMs);
    },
    forget(key) {
      records.delete(key);
    },
  };
}
