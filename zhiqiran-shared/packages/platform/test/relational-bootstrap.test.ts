import { describe, expect, it, vi } from "vitest";

import type {
  PlatformRelationalBootstrapReport,
  PlatformRelationalSqlExecutor,
} from "../relational-bootstrap";
import { PlatformRelationalOperationError } from "../relational-types";

describe("platform relational bootstrap", () => {
  it("returns existing when verification succeeds immediately", async () => {
    const { ensurePlatformCloudbasePgSdkCheckTableReady } = await import(
      "../relational-bootstrap"
    );

    const result = await ensurePlatformCloudbasePgSdkCheckTableReady({
      table: "platform_cloudbase_pg_sdk_checks",
      verifyConnection: vi.fn().mockResolvedValue({
        ok: true,
        table: "platform_cloudbase_pg_sdk_checks",
        count: 1,
      }),
    });

    expect(result.bootstrap).toEqual({
      table: "platform_cloudbase_pg_sdk_checks",
      existed: true,
      created: false,
      strategy: "existing",
    } satisfies PlatformRelationalBootstrapReport);
  });

  it("creates the table through manager SQL when verification reports 404", async () => {
    const calls: string[] = [];
    const sqlExecutor: PlatformRelationalSqlExecutor = {
      async execute(sql: string) {
        calls.push(sql);

        if (sql.includes("information_schema.tables")) {
          return {
            Rows: ['{"table_exists":false}'],
          };
        }

        return {
          AffectedRows: 0,
          Rows: null,
        };
      },
    };

    const verifyConnection = vi
      .fn()
      .mockRejectedValueOnce(
        new PlatformRelationalOperationError({
          code: "DB_RESOURCE_NOT_FOUND",
          table: "platform_cloudbase_pg_sdk_checks",
          operation: "verify-connection",
          message: "missing table",
          status: 404,
        }),
      )
      .mockResolvedValueOnce({
        ok: true,
        table: "platform_cloudbase_pg_sdk_checks",
        count: 1,
      });

    const { ensurePlatformCloudbasePgSdkCheckTableReady } = await import(
      "../relational-bootstrap"
    );
    const result = await ensurePlatformCloudbasePgSdkCheckTableReady({
      table: "platform_cloudbase_pg_sdk_checks",
      sqlExecutor,
      verifyConnection,
    });

    expect(calls).toHaveLength(2);
    expect(calls[0]).toContain("information_schema.tables");
    expect(calls[1]).toContain("create table if not exists public.platform_cloudbase_pg_sdk_checks");
    expect(result.bootstrap).toEqual({
      table: "platform_cloudbase_pg_sdk_checks",
      existed: false,
      created: true,
      strategy: "manager-node",
    } satisfies PlatformRelationalBootstrapReport);
  });

  it("throws a clear bootstrap error when table is missing and manager credentials are unavailable", async () => {
    const verifyConnection = vi.fn().mockRejectedValue(
      new PlatformRelationalOperationError({
        code: "DB_RESOURCE_NOT_FOUND",
        table: "platform_cloudbase_pg_sdk_checks",
        operation: "verify-connection",
        message: "missing table",
        status: 404,
      }),
    );

    const { ensurePlatformCloudbasePgSdkCheckTableReady } = await import(
      "../relational-bootstrap"
    );

    await expect(
      ensurePlatformCloudbasePgSdkCheckTableReady({
        table: "platform_cloudbase_pg_sdk_checks",
        config: {
          provider: "cloudbase_pg",
          envId: "env-demo",
          region: null,
          publishableKey: null,
          apiKey: null,
          secretId: null,
          secretKey: null,
          sessionToken: null,
          privateKeyId: null,
          privateKey: null,
          timeoutMs: 15000,
          proxy: null,
        },
        verifyConnection,
      }),
    ).rejects.toMatchObject({
      name: "PlatformRelationalOperationError",
      code: "DB_TABLE_BOOTSTRAP_FAILED",
    });
  });

  it("normalizes manager-node permission failures into bootstrap errors", async () => {
    const { createPlatformRelationalSqlExecutor } = await import("../relational-bootstrap");

    vi.doMock("@cloudbase/manager-node", () => ({
      default: {
        init: vi.fn(() => ({
          database: {
            executePGSql: vi.fn().mockRejectedValue(
              Object.assign(new Error("forbidden"), {
                code: "AuthFailure.UnauthorizedOperation",
                original: {
                  Code: "AuthFailure.UnauthorizedOperation",
                  Message: "missing tcb:DescribeEnvInfo",
                },
              }),
            ),
          },
        })),
      },
    }));

    const executor = await createPlatformRelationalSqlExecutor({
      provider: "cloudbase_pg",
      envId: "env-demo",
      region: "ap-shanghai",
      publishableKey: null,
      apiKey: null,
      secretId: "secret-id",
      secretKey: "secret-key",
      sessionToken: null,
      privateKeyId: null,
      privateKey: null,
      timeoutMs: 15000,
      proxy: null,
    });

    await expect(executor.execute("select 1")).rejects.toMatchObject({
      name: "PlatformRelationalOperationError",
      code: "DB_TABLE_BOOTSTRAP_FAILED",
      details: "missing tcb:DescribeEnvInfo",
    });

    vi.doUnmock("@cloudbase/manager-node");
  });
});
