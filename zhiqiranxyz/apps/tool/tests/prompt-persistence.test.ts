import { it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import {
  digest,
  type Driver,
  type Json,
  type Report,
} from "@zhiqiranxyz/ai-execution";
import { createToolPersistence } from "../src/server/persistence.server";
import { createPromptExecutor } from "../src/server/prompt-executor.server";
import { createPromptWorker } from "../src/server/prompt-worker.server";
import { cfg, events, scripted, prompt } from "./prompt-fixtures";
import type {
  PromptInput,
  EngineTransport,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
let pg: PGlite,
  driver: Driver,
  store: ReturnType<typeof createToolPersistence>,
  clock: number;
const sql = async <T = Record<string, unknown>>(q: string, a: unknown[] = []) =>
  (await pg.query<T>(q, a)).rows;
const n = async (q: string, a: unknown[] = []) =>
  Number((await sql<{ n: number }>(q, a))[0].n);
const create = (key = "key", owner = "u1", input: PromptInput = prompt) =>
  store.runs.create(owner, "prompt-optimizer", {
    operation: input.operation,
    idempotencyKey: key,
    input: input as unknown as Json,
  });
const execute = (
  transport: EngineTransport,
  id: string,
  signal?: AbortSignal,
  onToken?: (text: string) => void,
) =>
  createPromptExecutor(store, () => transport).execute(
    id,
    "worker-f1002",
    signal,
    onToken,
  );
beforeAll(async () => {
  pg = new PGlite();
  await pg.waitReady;
  for (const f of [
    "../../../packages/ai-execution/db/001-execution.sql",
    "../db/forward/001-tool-runtime.sql",
    "../db/forward/002-control-lifecycle.sql",
    "../db/forward/003-engine-history.sql",
    "../db/forward/004-prompt-comparisons.sql",
    "../db/forward/005-prompt-assets.sql",
  ])
    await pg.exec(readFileSync(new URL(f, import.meta.url), "utf8"));
  driver = {
    transaction: (work) =>
      pg.transaction((c) => work({ query: (s, a = []) => c.query(s, a) })),
  };
});
afterAll(async () => pg.close());
beforeEach(async () => {
  clock = Date.parse("2026-11-01T02:00:00Z");
  await pg.exec(
    "TRUNCATE tool_delegation_grants,tool_run_events,tool_run_steps,tool_runs,tool_entitlements,tool_definitions,tool_principals,xyz_ai_usage_ledger,xyz_ai_dispatch_attempts,xyz_ai_dispatches,xyz_ai_requests,xyz_ai_policies CASCADE",
  );
  await pg.exec(
    readFileSync(
      new URL("../scripts/fixture-seed.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec("DELETE FROM tool_runs; DELETE FROM xyz_ai_requests;");
  await pg.query("UPDATE tool_principals SET expires_at=$1", [clock + 1e9]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [clock + 1e9]);
  await pg.query(
    "UPDATE tool_definitions SET status='enabled',configuration=$1",
    [JSON.stringify(cfg())],
  );
  store = createToolPersistence(driver, () => clock);
});
it("F1002-DURABLE actual core optimization and iteration save validated output and provider usage in the shared authoritative transaction", async () => {
  for (const [i, input] of [
    prompt,
    {
      operation: "iterate",
      mode: "user",
      prompt: "original",
      lastPrompt: "last",
      instruction: "shorter",
    } as PromptInput,
  ].entries()) {
    const t = scripted([events()]),
      run = await create("run-" + i, "u1", input),
      r = await execute(t.transport, run.id);
    expect(r.state).toBe("succeeded");
    expect(r.success_charged).toBe(true);
    expect(t.calls).toHaveLength(1);
    expect(
      (await store.runs.read("u1", "prompt-optimizer", run.id)).steps[0].output,
    ).toEqual({ text: "受控改写" });
  }
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(40);
  const ledger = await sql<{
    detail: { transportEvidence: Record<string, unknown> };
  }>("SELECT detail FROM xyz_ai_usage_ledger WHERE kind='provider_receipt'");
  expect(ledger).toHaveLength(2);
  for (const r of ledger)
    expect(r.detail.transportEvidence).toMatchObject({
      requestId: expect.stringMatching(/^request-/),
      finishReason: "stop",
      usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
      usageUnknown: false,
    });
});
it("F1002-DURABLE-REPAIR malformed completed structure creates a second dispatch with its own attempt and links the original digest", async () => {
  const t = scripted([events("not JSON"), events()]),
    run = await create(),
    r = await execute(t.transport, run.id);
  expect(r.state).toBe("succeeded");
  expect(r.retry_used).toBe(true);
  expect(t.calls).toHaveLength(2);
  const dispatches = await sql<{
    id: string;
    repair_of: string;
    purpose: string;
    input_digest: string;
    result_digest: string;
  }>("SELECT * FROM xyz_ai_dispatches");
  const first = dispatches.find((x) => x.purpose === "normal")!,
    repair = dispatches.find((x) => x.purpose === "repair")!;
  expect(repair.repair_of).toBe(first.id);
  expect(repair.input_digest).toBe(first.result_digest);
  expect(t.calls[0].providerKey).not.toBe(t.calls[1].providerKey);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(2);
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(40);
  expect((await create()).id).toBe(run.id);
  await execute(t.transport, run.id);
  expect(t.calls).toHaveLength(2);
});
it("F1002-RETRY-SHARED safe transport recovery then bad structure cannot gain a third attempt or independent format-repair allowance", async () => {
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(cfg(true)),
  ]);
  const t = scripted(
    [
      [
        { type: "sent", physicalAttempt: 1 },
        { type: "recoverable_transport", requestId: "req-safe" },
      ],
      events("bad JSON"),
    ],
    true,
  );
  const run = await create(),
    r = await execute(t.transport, run.id);
  expect(r.state).toBe("failed");
  expect(r.retry_used).toBe(true);
  expect(t.calls).toHaveLength(2);
  expect(t.calls[0].dispatchId).toBe(t.calls[1].dispatchId);
  expect(t.calls[0].providerKey).toBe(t.calls[1].providerKey);
  expect(t.calls[0].attemptId).not.toBe(t.calls[1].attemptId);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatches")).toBe(1);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
});
it("F1002-RETRY-REVERSE structure repair then a recoverable failure exhausts the same budget and remains uncertain with held seat/cost", async () => {
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(cfg(true)),
  ]);
  const t = scripted(
    [
      events("bad JSON"),
      [
        { type: "sent", physicalAttempt: 1 },
        { type: "recoverable_transport", requestId: "req-safe" },
      ],
    ],
    true,
  );
  const run = await create(),
    r = await execute(t.transport, run.id);
  expect(r.state).toBe("uncertain");
  expect(t.calls).toHaveLength(2);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  expect(await n("SELECT sum(cost_reserved) n FROM xyz_ai_dispatches")).toBe(
    100,
  );
});
it("F1002-NONACCEPTANCE confirmed temporary rejection resumes the same dispatch once and records both actual attempts", async () => {
  const t = scripted([
    [
      { type: "sent", physicalAttempt: 1 },
      { type: "not_accepted", temporary: true, requestId: "req-429" },
    ],
    events(),
  ]);
  const r = await execute(t.transport, (await create()).id);
  expect(r.state).toBe("succeeded");
  expect(t.calls).toHaveLength(2);
  expect(t.calls[0].dispatchId).toBe(t.calls[1].dispatchId);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(2);
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(20);
});
it("F1002-UNKNOWN missing terminal proof stops without retry, releases parent success and retains provider execution and maximum cost", async () => {
  const t = scripted([events(undefined, { end: false })]),
    run = await create(),
    r = await execute(t.transport, run.id);
  expect(r.state).toBe("uncertain");
  expect(r.success_reserved).toBe(false);
  expect(r.success_charged).toBe(false);
  expect(t.calls).toHaveLength(1);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  expect(await n("SELECT sum(cost_reserved) n FROM xyz_ai_dispatches")).toBe(
    100,
  );
  expect(
    (await store.runs.read("u1", "prompt-optimizer", run.id)).steps[0].state,
  ).toBe("pending");
});
it("F1002-LATE-USAGE missing usage never becomes zero and a later idempotent receipt settles cost without another success", async () => {
  const t = scripted([events(undefined, { usage: false })]),
    run = await create();
  expect((await execute(t.transport, run.id)).state).toBe("succeeded");
  const dispatch = (
    await sql<{ cost_actual: number | null; cost_reserved: number }>(
      "SELECT * FROM xyz_ai_dispatches",
    )
  )[0];
  expect(dispatch.cost_actual).toBeNull();
  expect(dispatch.cost_reserved).toBe(100);
  const id = (
    await sql<{ id: string }>("SELECT id FROM xyz_ai_dispatch_attempts")
  )[0].id;
  const evidence: Report = {
    completion: "completed",
    quality: "valid",
    receiptId: "late-usage",
    providerOperationId: "operation-" + t.calls[0].dispatchId,
    cost: 20,
    evidence: {
      usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
      requestId: "request-fixture",
    },
  };
  await store.execution.reconcile(id, evidence);
  await store.execution.reconcile(id, evidence);
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(20);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
  ).toBe(1);
});
it("F1002-NO-REPAIR truncation, empty output and dropped variables fail once without structure repair", async () => {
  for (const [i, sequence] of [
    events("partial", { reason: "length" }),
    events('{"prompt":" "}'),
    events('{"prompt":"lost"}'),
  ].entries()) {
    const t = scripted([sequence]),
      run = await create(
        "invalid-" + i,
        "u1",
        i === 2 ? { ...prompt, prompt: "{{name}}" } : prompt,
      );
    expect((await execute(t.transport, run.id)).state).toBe("failed");
    expect(t.calls).toHaveLength(1);
  }
});
it("F1002-CANCELED late complete output settles cost/end evidence but cannot overwrite canceled parent or save success", async () => {
  const stop = new AbortController(),
    t = scripted([events()], false, async () => {
      await store.runs.cancel("u1", "prompt-optimizer", run.id);
      stop.abort();
    });
  const run = await create(),
    r = await execute(t.transport, run.id, stop.signal);
  expect(r.state).toBe("canceled");
  expect(r.success_charged).toBe(false);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  // Explicit later provider end is evidence ingress, not a second attempt or delivery.
  const id = (
    await sql<{ id: string }>("SELECT id FROM xyz_ai_dispatch_attempts")
  )[0].id;
  await store.execution.reconcile(id, {
    completion: "completed",
    quality: "valid",
    receiptId: "late-end",
    providerOperationId: "operation-fixture",
    cost: 20,
    output: { text: "late" },
  });
  expect((await store.execution.inspect(run.id)).state).toBe("canceled");
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
  expect(
    (await store.runs.read("u1", "prompt-optimizer", run.id)).steps[0].state,
  ).toBe("pending");
});
it("F1002-REVOKED authorization changes before save reject delivery but preserve verified provider cost and end evidence", async () => {
  const t = scripted([events()], false, async () => {
      await store.administration.entitlement(
        "u1",
        "prompt-optimizer",
        false,
        clock + 1e9,
      );
    }),
    run = await create();
  const r = await execute(t.transport, run.id);
  expect(r.state).toBe("failed");
  expect(r.error_code).toBe("AUTHORIZATION_REVOKED");
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(20);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
  expect(
    await n("SELECT count(*) n FROM tool_run_steps WHERE state='succeeded'"),
  ).toBe(0);
});
it("F1002-DEADLINE real adapter obeys the original fake-clock deadline before repair and does not reset it", async () => {
  const t = scripted([events("bad JSON")], false, async () => {
      clock += 120000;
    }),
    run = await create();
  const r = await execute(t.transport, run.id);
  expect(r.state).toBe("timed_out");
  expect(t.calls).toHaveLength(1);
  expect(Number(r.execution_deadline) - Number(r.created_at)).toBe(120000);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(1);
});
it("F1002-PREFLIGHT invalid input, foreign operation, version mismatch and exhausted repair budget cannot silently dispatch", async () => {
  const t = scripted([events()]),
    bad = await create("bad-input", "u1", { ...prompt, prompt: " " });
  expect((await execute(t.transport, bad.id)).state).toBe("failed");
  expect(t.calls).toHaveLength(0);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(0);
  const normal = await create("normal"),
    stop = new AbortController();
  stop.abort();
  expect((await execute(t.transport, normal.id, stop.signal)).state).toBe(
    "queued",
  );
  await pg.query("UPDATE xyz_ai_requests SET snapshot=$2 WHERE id=$1", [
    normal.id,
    JSON.stringify({ ...cfg(), adapterVersion: "unknown" }),
  ]);
  await expect(execute(t.transport, normal.id)).rejects.toThrow(
    "ENGINE_SNAPSHOT_MISMATCH",
  );
  const row = (
    await sql<{ snapshot: Json }>(
      "SELECT snapshot FROM xyz_ai_requests WHERE id=$1",
      [normal.id],
    )
  )[0];
  expect(digest(row.snapshot)).not.toBe(digest(cfg() as unknown as Json));
});
it("F1002-REPAIR-GUARDS repair rechecks the budget and permissions before any second actual send", async () => {
  const t = scripted([events("bad JSON")], false, async () => {
    await pg.query("UPDATE xyz_ai_policies SET daily_budget=20");
  });
  const r = await execute(t.transport, (await create()).id);
  expect(r.state).toBe("failed");
  expect(r.error_code).toBe("DAILY_BUDGET");
  expect(t.calls).toHaveLength(1);
});
it("F1002-WORKER fixed-profile worker polls durable work and refuses other snapshots without claiming them", async () => {
  const t = scripted([events()]),
    worker = createPromptWorker(store, cfg(), t.transport, "worker-profile");
  expect(await worker.tick()).toBe("IDLE");
  const run = await create();
  expect(await worker.tick()).toBe("succeeded");
  expect((await store.execution.inspect(run.id)).state).toBe("succeeded");
  const other = await create("other");
  await pg.query("UPDATE xyz_ai_requests SET snapshot=$2 WHERE id=$1", [
    other.id,
    JSON.stringify({ ...cfg(), adapterVersion: "other-profile" }),
  ]);
  expect(await worker.tick()).toBe("IDLE");
  expect((await store.execution.inspect(other.id)).state).toBe("queued");
  expect(t.calls).toHaveLength(1);
});
it("F1002-PROVIDER-CONFLICT one provider operation cannot be attributed to two logical dispatches or deliver the second result", async () => {
  const sequence = events().map((e) =>
    e.type === "end" ? { ...e, operationId: "reused-operation" } : e,
  );
  const first = scripted([sequence]);
  expect(
    (await execute(first.transport, (await create("first")).id)).state,
  ).toBe("succeeded");
  const second = scripted([sequence]);
  expect(
    (await execute(second.transport, (await create("second")).id)).state,
  ).toBe("uncertain");
  expect(second.calls).toHaveLength(1);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
  ).toBe(1);
});
