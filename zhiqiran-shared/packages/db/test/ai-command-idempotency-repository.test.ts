import { beforeEach, describe, expect, it, vi } from "vitest";

interface SqlCall {
  readonly text: string;
  readonly values: readonly unknown[];
}

const sqlCalls: SqlCall[] = [];
const queuedResults: unknown[] = [];

const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
  sqlCalls.push({
    text: strings.join(" "),
    values,
  });
  return Promise.resolve((queuedResults.shift() ?? []) as never);
}) as unknown as ReturnType<typeof createSqlMock>;

const getSql = vi.fn(() => sql);

vi.mock("../client", () => ({
  getSql,
}));

function createSqlMock(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<unknown> {
  return Promise.resolve({ strings, values });
}

describe("ai-command-idempotency-repository", () => {
  beforeEach(() => {
    sqlCalls.length = 0;
    queuedResults.length = 0;
    getSql.mockClear();
  });

  it("upserts idempotency records with defaults and maps the returned row", async () => {
    queuedResults.push([
      {
        idempotency_key: "key-1",
        scope: "default",
        expires_at: "2026-06-22T11:00:00.000Z",
        metadata: {},
        created_at: "2026-06-22T10:00:00.000Z",
        updated_at: "2026-06-22T10:05:00.000Z",
      },
    ]);

    const { upsertAiCommandIdempotencyRecord } = await import(
      "../repositories/ai-command-idempotency-repository"
    );
    const record = await upsertAiCommandIdempotencyRecord({
      idempotencyKey: "key-1",
      expiresAt: "2026-06-22T11:00:00.000Z",
    });

    expect(sqlCalls[0]?.text).toContain("insert into public.ai_command_idempotency_keys");
    expect(sqlCalls[0]?.text).toContain("on conflict (scope, idempotency_key)");
    expect(sqlCalls[0]?.values).toEqual([
      "key-1",
      "default",
      "2026-06-22T11:00:00.000Z",
      JSON.stringify({}),
    ]);
    expect(record).toEqual({
      idempotencyKey: "key-1",
      scope: "default",
      expiresAt: "2026-06-22T11:00:00.000Z",
      metadata: {},
      createdAt: "2026-06-22T10:00:00.000Z",
      updatedAt: "2026-06-22T10:05:00.000Z",
    });
  });

  it("throws when the upsert statement returns no row", async () => {
    queuedResults.push([]);

    const { upsertAiCommandIdempotencyRecord } = await import(
      "../repositories/ai-command-idempotency-repository"
    );

    await expect(
      upsertAiCommandIdempotencyRecord({
        idempotencyKey: "key-missing",
        expiresAt: "2026-06-22T11:00:00.000Z",
      }),
    ).rejects.toThrow("Failed to upsert ai command idempotency record");
  });

  it("returns null when delete misses and maps deleted rows when it hits", async () => {
    queuedResults.push([]);
    queuedResults.push([
      {
        idempotency_key: "key-2",
        scope: "lesson-1",
        expires_at: "2026-06-22T12:00:00.000Z",
        metadata: { requestId: "req-2" },
        created_at: "2026-06-22T10:10:00.000Z",
        updated_at: "2026-06-22T10:20:00.000Z",
      },
    ]);

    const { deleteAiCommandIdempotencyRecord } = await import(
      "../repositories/ai-command-idempotency-repository"
    );

    await expect(
      deleteAiCommandIdempotencyRecord({
        scope: "default",
        idempotencyKey: "missing-key",
      }),
    ).resolves.toBeNull();

    await expect(
      deleteAiCommandIdempotencyRecord({
        scope: "lesson-1",
        idempotencyKey: "key-2",
      }),
    ).resolves.toEqual({
      idempotencyKey: "key-2",
      scope: "lesson-1",
      expiresAt: "2026-06-22T12:00:00.000Z",
      metadata: { requestId: "req-2" },
      createdAt: "2026-06-22T10:10:00.000Z",
      updatedAt: "2026-06-22T10:20:00.000Z",
    });
    expect(sqlCalls[0]?.values).toEqual(["default", "missing-key"]);
    expect(sqlCalls[1]?.values).toEqual(["lesson-1", "key-2"]);
  });

  it("lists active and purges expired records with scope-aware filters", async () => {
    queuedResults.push([
      {
        idempotency_key: "key-3",
        scope: "lesson-2",
        expires_at: "2026-06-22T12:30:00.000Z",
        metadata: { requestId: "req-3" },
        created_at: "2026-06-22T10:30:00.000Z",
        updated_at: "2026-06-22T10:35:00.000Z",
      },
    ]);
    queuedResults.push([
      {
        idempotency_key: "key-expired",
        scope: "lesson-2",
        expires_at: "2026-06-22T09:00:00.000Z",
        metadata: {},
        created_at: "2026-06-22T08:00:00.000Z",
        updated_at: "2026-06-22T08:30:00.000Z",
      },
    ]);

    const {
      listActiveAiCommandIdempotencyRecords,
      purgeExpiredAiCommandIdempotencyRecords,
    } = await import("../repositories/ai-command-idempotency-repository");

    const active = await listActiveAiCommandIdempotencyRecords({
      scope: "lesson-2",
      now: "2026-06-22T10:40:00.000Z",
      limit: 3,
    });
    const purged = await purgeExpiredAiCommandIdempotencyRecords({
      scope: "lesson-2",
      now: "2026-06-22T10:40:00.000Z",
    });

    expect(sqlCalls[0]?.text).toContain("from public.ai_command_idempotency_keys");
    expect(sqlCalls[0]?.values).toEqual([
      "2026-06-22T10:40:00.000Z",
      "lesson-2",
      "lesson-2",
      3,
    ]);
    expect(sqlCalls[1]?.text).toContain("delete from public.ai_command_idempotency_keys");
    expect(sqlCalls[1]?.values).toEqual([
      "2026-06-22T10:40:00.000Z",
      "lesson-2",
      "lesson-2",
    ]);
    expect(active).toEqual([
      {
        idempotencyKey: "key-3",
        scope: "lesson-2",
        expiresAt: "2026-06-22T12:30:00.000Z",
        metadata: { requestId: "req-3" },
        createdAt: "2026-06-22T10:30:00.000Z",
        updatedAt: "2026-06-22T10:35:00.000Z",
      },
    ]);
    expect(purged).toEqual([
      {
        idempotencyKey: "key-expired",
        scope: "lesson-2",
        expiresAt: "2026-06-22T09:00:00.000Z",
        metadata: {},
        createdAt: "2026-06-22T08:00:00.000Z",
        updatedAt: "2026-06-22T08:30:00.000Z",
      },
    ]);
  });
});
