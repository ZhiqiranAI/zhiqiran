import { beforeEach, describe, expect, it, vi } from "vitest";

type DbIdempotencyRecord = {
  idempotencyKey: string;
  scope: string;
  expiresAt: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

const upsertAiCommandIdempotencyRecord = vi.fn<
  (input: {
    idempotencyKey: string;
    scope?: string;
    expiresAt: string;
    metadata?: Record<string, unknown>;
  }) => Promise<DbIdempotencyRecord | undefined>
>(async () => undefined);
const deleteAiCommandIdempotencyRecord = vi.fn(async () => null);
const listActiveAiCommandIdempotencyRecords = vi.fn<
  (input?: { scope?: string; now?: string; limit?: number }) => Promise<DbIdempotencyRecord[]>
>(async () => []);
const purgeExpiredAiCommandIdempotencyRecords = vi.fn<
  (input?: { scope?: string; now?: string }) => Promise<DbIdempotencyRecord[]>
>(async () => []);

vi.mock("@zhiqiran/db/repositories/ai-command-idempotency-repository", () => ({
  upsertAiCommandIdempotencyRecord,
  deleteAiCommandIdempotencyRecord,
  listActiveAiCommandIdempotencyRecords,
  purgeExpiredAiCommandIdempotencyRecords,
}));

describe("db-idempotency-store", () => {
  beforeEach(() => {
    upsertAiCommandIdempotencyRecord.mockClear();
    deleteAiCommandIdempotencyRecord.mockClear();
    listActiveAiCommandIdempotencyRecords.mockClear();
    purgeExpiredAiCommandIdempotencyRecords.mockClear();
  });

  it("persists and forgets keys inside the configured scope", async () => {
    const { createDbIdempotencyStore } = await import("./index");
    const store = createDbIdempotencyStore({
      scope: "lesson-a",
      nowMs: () => 1_000,
    });

    store.remember("shared-key", 5_000, 1_000);
    store.forget("shared-key");
    await store.drain();

    expect(upsertAiCommandIdempotencyRecord).toHaveBeenCalledWith({
      idempotencyKey: "shared-key",
      scope: "lesson-a",
      expiresAt: "1970-01-01T00:00:06.000Z",
    });
    expect(deleteAiCommandIdempotencyRecord).toHaveBeenCalledWith({
      idempotencyKey: "shared-key",
      scope: "lesson-a",
    });
  });

  it("hydrates and purges records only for the configured scope", async () => {
    listActiveAiCommandIdempotencyRecords.mockResolvedValueOnce([
      {
        idempotencyKey: "shared-key",
        scope: "lesson-b",
        expiresAt: "1970-01-01T00:00:09.000Z",
        metadata: {},
        createdAt: "1970-01-01T00:00:01.000Z",
        updatedAt: "1970-01-01T00:00:02.000Z",
      },
    ]);
    purgeExpiredAiCommandIdempotencyRecords.mockResolvedValueOnce([
      {
        idempotencyKey: "expired-key",
        scope: "lesson-b",
        expiresAt: "1970-01-01T00:00:01.000Z",
        metadata: {},
        createdAt: "1970-01-01T00:00:00.000Z",
        updatedAt: "1970-01-01T00:00:01.000Z",
      },
    ]);

    const { createDbIdempotencyStore } = await import("./index");
    const store = createDbIdempotencyStore({
      scope: "lesson-b",
      nowMs: () => 5_000,
    });

    await store.hydrate();
    const removedCount = await store.purgeExpired(5_000);

    expect(listActiveAiCommandIdempotencyRecords).toHaveBeenCalledWith({
      scope: "lesson-b",
      now: "1970-01-01T00:00:05.000Z",
    });
    expect(store.has("shared-key", 5_000)).toBe(true);
    expect(purgeExpiredAiCommandIdempotencyRecords).toHaveBeenCalledWith({
      scope: "lesson-b",
      now: "1970-01-01T00:00:05.000Z",
    });
    expect(removedCount).toBe(1);
  });

  it("treats the same idempotency key as isolated across different scopes", async () => {
    const { createDbIdempotencyStore } = await import("./index");
    const lessonAStore = createDbIdempotencyStore({
      scope: "lesson-a",
      nowMs: () => 2_000,
    });
    const lessonBStore = createDbIdempotencyStore({
      scope: "lesson-b",
      nowMs: () => 2_000,
    });

    lessonAStore.remember("same-key", 3_000, 2_000);
    lessonBStore.remember("same-key", 3_000, 2_000);
    await Promise.all([lessonAStore.drain(), lessonBStore.drain()]);

    expect(upsertAiCommandIdempotencyRecord).toHaveBeenNthCalledWith(1, {
      idempotencyKey: "same-key",
      scope: "lesson-a",
      expiresAt: "1970-01-01T00:00:05.000Z",
    });
    expect(upsertAiCommandIdempotencyRecord).toHaveBeenNthCalledWith(2, {
      idempotencyKey: "same-key",
      scope: "lesson-b",
      expiresAt: "1970-01-01T00:00:05.000Z",
    });
  });
});
