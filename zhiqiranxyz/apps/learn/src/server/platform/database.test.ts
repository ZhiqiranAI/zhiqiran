import type { PlatformPgTransaction } from "@zhiqiran/platform/database";
import { expect, it, vi } from "vitest";
import { platformSqlConnection } from "./database.server";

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
