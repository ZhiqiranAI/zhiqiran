import { describe, expect, it, vi } from "vitest";
import type postgres from "postgres";
import {
  createPlatformRelationalServerClient,
  assertRelationalOperationResult,
} from "../relational-server";

function fixture(rows: unknown[] = []) {
  const unsafe = vi.fn().mockResolvedValue(rows);
  const sql = {
    unsafe,
    json: (value: unknown) => ({ json: value }),
    array: (value: unknown) => ({ array: value }),
  };
  return {
    unsafe,
    client: createPlatformRelationalServerClient(
      () => sql as unknown as postgres.Sql,
    ),
  };
}

describe("PostgreSQL repository adapter (no database connection)", () => {
  it("binds filter values and limits instead of interpolating them", async () => {
    const { client, unsafe } = fixture([{ id: "one" }]);
    const value = "x' OR TRUE; --";
    const result = await client
      .from("auth_accounts")
      .select("id, username")
      .eq("username", value)
      .order("created_at", { ascending: false })
      .limit(1);
    expect(result.data).toEqual([{ id: "one" }]);
    expect(unsafe).toHaveBeenCalledWith(
      'select "id", "username" from "auth_accounts" where "username" = $1 order by "created_at" desc limit $2',
      [value, 1],
    );
  });
  it("rejects untrusted identifiers and invalid limits", () => {
    const { client } = fixture();
    expect(() => client.from("users;drop table users")).toThrow("identifier");
    expect(() => client.from("public.users.extra")).toThrow("identifier");
    expect(() => client.from("users").select("id, pg_sleep(9)")).toThrow(
      "identifier",
    );
    expect(() => client.from("users").select().limit(-1)).toThrow("limit");
  });
  it("returns inserted rows with JSON and text-array parameters", async () => {
    const { client, unsafe } = fixture([{ id: 1 }]);
    await client
      .from("sso_oauth_clients")
      .insert({
        client_id: "app",
        metadata: { enabled: true },
        redirect_uris: ["https://example.com/callback"],
      })
      .select("client_id");
    expect(unsafe).toHaveBeenCalledWith(
      'insert into "sso_oauth_clients" ("client_id", "metadata", "redirect_uris") values ($1, $2, $3) returning "client_id"',
      [
        "app",
        { json: { enabled: true } },
        { array: ["https://example.com/callback"] },
      ],
    );
  });
  it("parameterizes mutations and treats null filters as IS NULL", async () => {
    const { client, unsafe } = fixture();
    await client
      .from("auth_accounts")
      .update({ status: "active" })
      .eq("id", "user")
      .select();
    expect(unsafe).toHaveBeenLastCalledWith(
      'update "auth_accounts" set "status" = $1 where "id" = $2 returning *',
      ["active", "user"],
    );
    await client.from("auth_accounts").delete().eq("phone", null).select("id");
    expect(unsafe).toHaveBeenLastCalledWith(
      'delete from "auth_accounts" where "phone" is null returning "id"',
      [],
    );
  });
  it("preserves PostgreSQL errors for the existing duplicate-account handler", async () => {
    const { client, unsafe } = fixture();
    unsafe.mockRejectedValue({ code: "23505", message: "duplicate key" });
    const result = await client
      .from("auth_accounts")
      .insert({ username: "same" })
      .select();
    expect(() =>
      assertRelationalOperationResult(result, {
        table: "auth_accounts",
        operation: "insert",
      }),
    ).toThrow("duplicate key");
    expect(result.error?.code).toBe("23505");
  });
  it("does not execute again when a query is awaited twice", async () => {
    const { client, unsafe } = fixture();
    const query = client.from("user_profiles").select();
    await query;
    await query;
    expect(unsafe).toHaveBeenCalledTimes(1);
  });
  it("reads a count without creating any probe table", async () => {
    const { client, unsafe } = fixture([{ count: 3 }]);
    const result = await client
      .from("user_profiles")
      .select("id", { head: true, count: "exact" })
      .eq("locale", "zh");
    expect(result.count).toBe(3);
    expect(unsafe).toHaveBeenCalledExactlyOnceWith(
      'select count(*)::integer as count from "user_profiles" where "locale" = $1',
      ["zh"],
    );
  });
});
