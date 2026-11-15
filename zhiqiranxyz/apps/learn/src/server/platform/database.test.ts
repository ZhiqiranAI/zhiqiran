import type { PlatformPgTransaction } from "@zhiqiran/platform/database";
import { expect, it, vi } from "vitest";
import {
  dataError,
  platformSqlConnection,
  withStatementTimeout,
} from "./database.server";

it("binds pre-encoded JSON as text at explicitly cast parameters", async () => {
  const typed = vi.fn((value: unknown, oid: number) => ({ value, oid }));
  const unsafe = vi.fn(async () => [{ data: { authorized: true } }]);
  const tx = { typed, unsafe } as unknown as PlatformPgTransaction;
  const text = "SELECT $1, $2 :: JSONB, $3::jsonb, $4::json";
  const raw = '{"authorized":true}';
  const object = { authorized: true };

  await expect(
    platformSqlConnection(tx).query(text, [raw, raw, object, null]),
  ).resolves.toEqual({ rows: [{ data: object }] });
  expect(typed).toHaveBeenCalledExactlyOnceWith(raw, 25);
  expect(unsafe).toHaveBeenCalledExactlyOnceWith(text, [
    raw,
    { value: raw, oid: 25 },
    object,
    null,
  ]);
});

it.each([
  ["canceling statement due to statement timeout", "statement_timeout"],
  ["canceling statement due to user request", "user_request"],
  ["synthetic private SQL detail", "unknown"],
])(
  "maps a PostgreSQL cancellation to a safe reason (%s)",
  (message, reason) => {
    const failure = dataError({
      code: "57014",
      message,
      detail: "private bytes",
    });
    expect(failure).toMatchObject({
      code: "DATABASE_UNAVAILABLE",
      message: "DATABASE_UNAVAILABLE",
      sqlState: "57014",
      cancelReason: reason,
      retryable: false,
    });
    expect(JSON.stringify(failure)).not.toContain("private");
  },
);

it("keeps the database's stricter statement timeout", async () => {
  const query = vi.fn().mockResolvedValue({
    rows: [{ timeout: 10_000 }],
  });
  const work = vi.fn(async (timeoutMs: number) => timeoutMs);

  await expect(withStatementTimeout({ query }, 30_000, work)).resolves.toBe(
    10_000,
  );
  expect(query).toHaveBeenCalledOnce();
  expect(work).toHaveBeenCalledExactlyOnceWith(10_000);
});
