import { beforeEach, describe, expect, it } from "vitest";

import type {
  PlatformRelationalClient,
  PlatformRelationalOperationResult,
  PlatformRelationalQueryBuilder,
  PlatformRelationalSelectBuilder,
} from "../relational-types";

const queue: Array<PlatformRelationalOperationResult<any>> = [];

function createClientMock() {
  return {
    from() {
      const builder: PlatformRelationalQueryBuilder<any> & PlatformRelationalSelectBuilder<any> = {
        then<TResult1 = PlatformRelationalOperationResult<any>, TResult2 = never>(
          onfulfilled?:
            | ((value: PlatformRelationalOperationResult<any>) => TResult1 | PromiseLike<TResult1>)
            | null,
          onrejected?:
            | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
            | null,
        ) {
          const value =
            queue.shift() ?? {
              data: [],
              error: null,
              count: 0,
            };

          return Promise.resolve(value).then(onfulfilled ?? undefined, onrejected ?? undefined);
        },
        select() {
          return builder;
        },
        insert() {
          return {
            select: builder.select,
          };
        },
        update() {
          return {
            eq() {
              return {
                select: builder.select,
              };
            },
          };
        },
        delete() {
          return {
            eq() {
              return {
                select: builder.select,
              };
            },
          };
        },
        eq() {
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
      };

      return builder;
    },
  } satisfies PlatformRelationalClient;
}

describe("platform relational repository", () => {
  beforeEach(() => {
    queue.length = 0;
  });

  it("runs the CRUD verification flow", async () => {
    const client = createClientMock();

    queue.push({ data: null, error: null, count: 1 });
    queue.push({
      data: [
        {
          id: "check-1",
          label: "cloudbase-sdk-connectivity-check",
          status: "pending",
          payload: { phase: "create" },
          source: "cloudbase_js_sdk",
          created_at: "2026-07-05T10:00:00.000Z",
          updated_at: "2026-07-05T10:00:00.000Z",
        },
      ],
      error: null,
    });
    queue.push({
      data: [
        {
          id: "check-1",
          label: "cloudbase-sdk-connectivity-check",
          status: "pending",
          payload: { phase: "create" },
          source: "cloudbase_js_sdk",
          created_at: "2026-07-05T10:00:00.000Z",
          updated_at: "2026-07-05T10:00:00.000Z",
        },
      ],
      error: null,
    });
    queue.push({
      data: [
        {
          id: "check-1",
          label: "cloudbase-sdk-connectivity-check",
          status: "verified",
          payload: { phase: "update" },
          source: "cloudbase_js_sdk",
          created_at: "2026-07-05T10:00:00.000Z",
          updated_at: "2026-07-05T10:01:00.000Z",
        },
      ],
      error: null,
    });
    queue.push({
      data: [
        {
          id: "check-1",
          label: "cloudbase-sdk-connectivity-check",
          status: "verified",
          payload: { phase: "update" },
          source: "cloudbase_js_sdk",
          created_at: "2026-07-05T10:00:00.000Z",
          updated_at: "2026-07-05T10:01:00.000Z",
        },
      ],
      error: null,
    });
    queue.push({
      data: [
        {
          id: "check-1",
          label: "cloudbase-sdk-connectivity-check",
          status: "verified",
          payload: { phase: "update" },
          source: "cloudbase_js_sdk",
          created_at: "2026-07-05T10:00:00.000Z",
          updated_at: "2026-07-05T10:01:00.000Z",
        },
      ],
      error: null,
    });

    const { runPlatformCloudbasePgSdkCrudVerification } = await import(
      "../relational-repository"
    );

    const report = await runPlatformCloudbasePgSdkCrudVerification({ client });

    expect(report.bootstrap).toEqual({
      table: "platform_cloudbase_pg_sdk_checks",
      existed: true,
      created: false,
      strategy: "existing",
    });
    expect(report.connection).toEqual({
      ok: true,
      table: "platform_cloudbase_pg_sdk_checks",
      count: 1,
    });
    expect(report.created.id).toBe("check-1");
    expect(report.updated.status).toBe("verified");
    expect(report.listedCount).toBe(1);
    expect(report.removed.id).toBe("check-1");
  });

  it("throws a normalized permission error when the SDK reports authorization failure", async () => {
    const { assertRelationalOperationResult } = await import("../relational-server");

    try {
      assertRelationalOperationResult(
        {
          data: null,
          error: {
            message: "permission denied for table platform_cloudbase_pg_sdk_checks",
            status: 403,
          },
        },
        {
          operation: "select",
          table: "platform_cloudbase_pg_sdk_checks",
        },
      );
      throw new Error("expected permission failure");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect(error).toMatchObject({
        name: "PlatformRelationalOperationError",
        code: "DB_PERMISSION_DENIED",
      });
    }
  });

  it("throws a normalized timeout error when connection verification times out", async () => {
    const client = createClientMock();
    queue.push({
      data: null,
      error: {
        message: "request timeout while connecting to cloudbase gateway",
      },
    });

    const { verifyPlatformRelationalConnection } = await import("../relational-server");

    await expect(
      verifyPlatformRelationalConnection({ client }),
    ).rejects.toMatchObject({
      name: "PlatformRelationalOperationError",
      code: "DB_CONNECTION_TIMEOUT",
      operation: "verify-connection",
      table: "platform_cloudbase_pg_sdk_checks",
    });
  });

  it("throws a normalized invalid-query error when the SDK reports malformed fields", async () => {
    const { assertRelationalOperationResult } = await import("../relational-server");

    try {
      assertRelationalOperationResult(
        {
          data: null,
          error: {
            message: 'column "status_text" does not exist',
            status: 400,
          },
        },
        {
          operation: "select",
          table: "platform_cloudbase_pg_sdk_checks",
        },
      );
      throw new Error("expected invalid query failure");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect(error).toMatchObject({
        name: "PlatformRelationalOperationError",
        code: "DB_INVALID_QUERY",
      });
    }
  });

  it("throws a resource-not-found error when the SDK returns top-level 404 status", async () => {
    const { assertRelationalOperationResult } = await import("../relational-server");

    try {
      assertRelationalOperationResult(
        {
          data: null,
          error: {},
          status: 404,
          statusText: "Not Found",
        },
        {
          operation: "select",
          table: "platform_cloudbase_pg_sdk_checks",
        },
      );
      throw new Error("expected missing resource failure");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect(error).toMatchObject({
        name: "PlatformRelationalOperationError",
        code: "DB_RESOURCE_NOT_FOUND",
        status: 404,
      });
    }
  });

  it("throws when create returns no rows", async () => {
    const client = createClientMock();
    queue.push({
      data: [],
      error: null,
    });

    const { createPlatformCloudbasePgSdkCheck } = await import(
      "../relational-repository"
    );

    await expect(
      createPlatformCloudbasePgSdkCheck(
        {
          label: "missing-row",
        },
        { client },
      ),
    ).rejects.toThrow("CloudBase PostgreSQL SDK 新增验证记录失败。");
  });
});
