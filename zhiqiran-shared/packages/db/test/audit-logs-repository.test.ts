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

describe("audit-logs-repository", () => {
  beforeEach(() => {
    sqlCalls.length = 0;
    queuedResults.length = 0;
    getSql.mockClear();
  });

  it("writes audit logs with default values and maps snake_case rows", async () => {
    queuedResults.push([
      {
        id: "audit-1",
        biz_module: "ai-gateway",
        actor_user_id: null,
        action: "dispatch",
        target_type: "teaching-command",
        target_id: null,
        severity: "info",
        payload: {},
        created_at: "2026-06-22T10:00:00.000Z",
      },
    ]);

    const { writeAuditLog } = await import("../repositories/audit-logs-repository");
    const record = await writeAuditLog({
      bizModule: "ai-gateway",
      action: "dispatch",
      targetType: "teaching-command",
    });

    expect(getSql).toHaveBeenCalledTimes(1);
    expect(sqlCalls[0]?.text).toContain("insert into public.audit_logs");
    expect(sqlCalls[0]?.values).toEqual([
      "ai-gateway",
      null,
      "dispatch",
      "teaching-command",
      null,
      "info",
      JSON.stringify({}),
    ]);
    expect(record).toEqual({
      id: "audit-1",
      bizModule: "ai-gateway",
      actorUserId: null,
      action: "dispatch",
      targetType: "teaching-command",
      targetId: null,
      severity: "info",
      payload: {},
      createdAt: "2026-06-22T10:00:00.000Z",
    });
  });

  it("throws when the insert statement returns no row", async () => {
    queuedResults.push([]);

    const { writeAuditLog } = await import("../repositories/audit-logs-repository");

    await expect(
      writeAuditLog({
        bizModule: "ai-gateway",
        action: "dispatch",
        targetType: "teaching-command",
      }),
    ).rejects.toThrow("Failed to write audit log");
  });

  it("lists audit logs with optional filters and maps query rows", async () => {
    queuedResults.push([
      {
        id: "audit-2",
        biz_module: "ai-gateway",
        actor_user_id: "teacher-1",
        action: "reject",
        target_type: "teaching-command",
        target_id: "00000000-0000-0000-0000-000000000123",
        severity: "warn",
        payload: {
          reason: "target mismatch",
        },
        created_at: "2026-06-22T10:10:00.000Z",
      },
    ]);

    const { listAuditLogs } = await import("../repositories/audit-logs-repository");
    const records = await listAuditLogs({
      bizModule: "ai-gateway",
      targetType: "teaching-command",
      targetId: "00000000-0000-0000-0000-000000000123",
      limit: 5,
    });

    expect(sqlCalls[0]?.text).toContain("from public.audit_logs");
    expect(sqlCalls[0]?.values).toEqual([
      "ai-gateway",
      "teaching-command",
      "teaching-command",
      "00000000-0000-0000-0000-000000000123",
      "00000000-0000-0000-0000-000000000123",
      5,
    ]);
    expect(records).toEqual([
      {
        id: "audit-2",
        bizModule: "ai-gateway",
        actorUserId: "teacher-1",
        action: "reject",
        targetType: "teaching-command",
        targetId: "00000000-0000-0000-0000-000000000123",
        severity: "warn",
        payload: {
          reason: "target mismatch",
        },
        createdAt: "2026-06-22T10:10:00.000Z",
      },
    ]);
  });
});
