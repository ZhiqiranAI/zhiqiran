import { it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { digest, type Driver, type Json } from "@zhiqiranxyz/ai-execution";
import {
  assembleComparison,
  validateCompareInput,
} from "../../../packages/prompt-optimizer-adapter/src/comparison.server";
import {
  comparisonAssemblyVersion,
  comparisonSeparator,
  comparisonSystem,
  type CompareInput,
} from "../../../packages/prompt-optimizer-adapter/src/comparison-contract";
import {
  configuration,
  asJson,
  type TransportEvent,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { workshopConfiguration } from "../src/server/workshop.server";
import { createToolPersistence } from "../src/server/persistence.server";
import { createPromptExecutor } from "../src/server/prompt-executor.server";
import { model, templates, events, scripted } from "./prompt-fixtures";
const approved = {
  ...model,
  maxOutputTokens: 4096,
  contextWindowTokens: 131072,
  tokenBudgetVersion: "utf8-bytes-v1" as const,
};
const cfg = () => workshopConfiguration(approved, 100);
const source = (
  mode: "system" | "user" = "system",
  originalPrompt = "原版 {{name}}",
  optimizedPrompt = "改写 {{name}}",
) => ({ id: "source", revision: 1, mode, originalPrompt, optimizedPrompt });
const request = (
  testInput = "同一案例",
  variables: Record<string, string> = { name: "literal {{opaque}} $& <tag>" },
): CompareInput => ({
  operation: "compare",
  sourceRunId: "source",
  testInput,
  variables,
});
let pg: PGlite,
  driver: Driver,
  store: ReturnType<typeof createToolPersistence>,
  clock: number;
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
  clock = Date.parse("2026-11-01T06:00:00Z");
  await pg.exec(
    "TRUNCATE tool_prompt_comparisons,tool_delegation_grants,tool_run_events,tool_run_steps,tool_runs,tool_entitlements,tool_definitions,tool_principals,tool_lifecycle_resources,tool_resource_dependencies,tool_engine_profiles,tool_engine_switch_audit,tool_history_references,xyz_ai_usage_ledger,xyz_ai_dispatch_attempts,xyz_ai_dispatches,xyz_ai_requests,xyz_ai_policies CASCADE",
  );
  await pg.exec(
    readFileSync(
      new URL("../scripts/fixture-seed.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    readFileSync(
      new URL("../scripts/fixture-seed-03.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    "DELETE FROM tool_run_steps;DELETE FROM tool_resource_dependencies;DELETE FROM tool_lifecycle_resources;DELETE FROM tool_runs;DELETE FROM xyz_ai_requests;",
  );
  await pg.query(
    "UPDATE tool_definitions SET configuration=$1,status='enabled',published=true WHERE id='prompt-optimizer'",
    [JSON.stringify(cfg())],
  );
  await pg.query("UPDATE tool_principals SET expires_at=$1", [clock + 1e9]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [clock + 1e9]);
  await pg.exec("UPDATE tool_engine_policy SET dispatch_enabled=true");
  store = createToolPersistence(driver, () => clock);
});
const rows = async <T = Record<string, unknown>>(
  sql: string,
  args: unknown[] = [],
) => (await pg.query<T>(sql, args)).rows;
const n = async (sql: string, args: unknown[] = []) =>
  Number((await rows<{ n: number }>(sql, args))[0].n);
async function savedSource(
  mode: "system" | "user" = "system",
  original = "原版 {{name}}",
  optimized = "改写 {{name}}",
  owner = "u1",
) {
  const run = await store.workshop.create(owner, {
    operation: "optimize",
    idempotencyKey: "source-" + owner,
    input: asJson({ operation: "optimize", mode, prompt: original }),
  });
  await createPromptExecutor(
    store,
    () => scripted([events(JSON.stringify({ prompt: optimized }))]).transport,
  ).execute(run.id, "source-worker");
  return run.id;
}
const create = (
  sourceRunId: string,
  testInput = "同一案例",
  variables: Record<string, string> = { name: "literal {{opaque}} $& <tag>" },
  key = "compare",
  owner = "u1",
) =>
  store.workshop.create(owner, {
    operation: "compare",
    idempotencyKey: key,
    input: asJson({ operation: "compare", sourceRunId, testInput, variables }),
  });
const execute = (
  id: string,
  t: ReturnType<typeof scripted>,
  afterStep?: (step: string) => Promise<void>,
) =>
  createPromptExecutor(store, () => t.transport, { afterStep }).execute(
    id,
    "comparison-worker",
  );
const rejected: TransportEvent[] = [
  { type: "sent", physicalAttempt: 1 },
  { type: "not_accepted", temporary: true, requestId: "not-accepted" },
];
it("F1102-SYSTEM system comparison changes only the expanded system body and preserves one identical literal case", async () => {
  const spec = await assembleComparison(
    cfg(),
    request("case {{name}}"),
    source(),
  );
  expect(spec.A.systemPrompt).toBe("原版 literal {{opaque}} $& <tag>");
  expect(spec.B.systemPrompt).toBe("改写 literal {{opaque}} $& <tag>");
  expect(spec.A.userPrompt).toBe("case {{name}}");
  expect(spec.B.userPrompt).toBe(spec.A.userPrompt);
  expect(spec.A.literalMessages).toBe(true);
  expect(spec.contract).toBe(comparisonAssemblyVersion);
});
it("F1102-USER user comparison freezes system and JSON case suffix including explicit empty and injection-like cases", async () => {
  for (const test of ["", '"}\n--- {{name}} <script> $&']) {
    const spec = await assembleComparison(cfg(), request(test), source("user"));
    expect(spec.A.systemPrompt).toBe(comparisonSystem);
    expect(spec.B.systemPrompt).toBe(comparisonSystem);
    expect(spec.A.userPrompt).toBe(
      "原版 literal {{opaque}} $& <tag>" +
        comparisonSeparator +
        JSON.stringify(test),
    );
    expect(spec.B.userPrompt).toBe(
      "改写 literal {{opaque}} $& <tag>" +
        comparisonSeparator +
        JSON.stringify(test),
    );
  }
});
it("F1102-CASE explicit input is mandatory system whitespace is rejected and user empty case is not silently generated", async () => {
  expect(() =>
    validateCompareInput({ operation: "compare", sourceRunId: "source" }),
  ).toThrow();
  for (const test of ["", " \n\t"])
    await expect(
      assembleComparison(cfg(), request(test), source()),
    ).rejects.toMatchObject({ code: "COMPARISON_CASE_REQUIRED" });
  expect(
    (await assembleComparison(cfg(), request(""), source("user"))).testInput,
  ).toBe("");
});
it("F1102-VARIABLES values replace once literally while missing malformed or empty expanded bodies fail before queueing", async () => {
  await expect(
    assembleComparison(cfg(), request("case", {}), source()),
  ).rejects.toMatchObject({ code: "MISSING_VARIABLE_VALUE" });
  await expect(
    assembleComparison(
      cfg(),
      request("case", { name: "" }),
      source("user", "{{name}}", "{{name}}"),
    ),
  ).rejects.toMatchObject({ code: "EMPTY_EXPANDED_PROMPT" });
  await expect(
    assembleComparison(
      cfg(),
      request(),
      source("system", "{{name}}", "{{other}}"),
    ),
  ).rejects.toMatchObject({ code: "COMPARISON_VARIABLE_SET_MISMATCH" });
  expect(() =>
    validateCompareInput({ ...request(), variables: { "bad\nkey": "x" } }),
  ).toThrow();
});
it("F1102-BOUNDS Unicode case and variable boundaries plus bounded expansion reject oversized messages without materializing huge replacements", async () => {
  const user = source("user", "plain", "revised");
  await expect(
    assembleComparison(cfg(), request("😀".repeat(8000), {}), user),
  ).resolves.toBeTruthy();
  await expect(
    assembleComparison(cfg(), request("😀".repeat(8001), {}), user),
  ).rejects.toThrow();
  await expect(
    assembleComparison(
      cfg(),
      request("case", { name: "😀".repeat(20001) }),
      source(),
    ),
  ).rejects.toThrow();
  await expect(
    assembleComparison(
      cfg(),
      request("case", { name: "x".repeat(20000) }),
      source("user", "{{name}}".repeat(2000), "{{name}}"),
    ),
  ).rejects.toMatchObject({ code: "MODEL_CONTEXT_LIMIT" });
});
it("F1102-WIRE actual core wire messages match both frozen digests and one identical model snapshot without recursive replacement", async () => {
  const id = await savedSource(),
    run = await create(id);
  const t = scripted([events("answer A"), events("answer B")]);
  const result = await execute(run.id, t);
  expect(result.state).toBe("succeeded");
  const spec = await store.workshop.comparisonSpec("u1", run.id);
  expect(t.calls).toHaveLength(2);
  for (const [i, step] of (["A", "B"] as const).entries()) {
    expect(digest(asJson(t.calls[i].messages))).toBe(spec.messagesDigest[step]);
    expect(t.calls[i].messages).toEqual([
      { role: "system", content: spec[step].systemPrompt },
      { role: "user", content: spec[step].userPrompt },
    ]);
    expect(t.calls[i].model).toEqual(approved);
  }
  expect(t.calls[0].model).toEqual(t.calls[1].model);
});
it("F1102-ATOMIC both steps and immutable comparison record commit with exactly one successful parent charge and two costs", async () => {
  const sourceId = await savedSource(),
    run = await create(sourceId);
  await execute(run.id, scripted([events("A"), events("B")]));
  const read = await store.workshop.read("u1", run.id);
  expect(read.comparison?.completed).toBe(true);
  expect(read.run.state).toBe("succeeded");
  expect((await store.execution.inspect(run.id)).success_charged).toBe(true);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(2);
  expect(
    await n(
      "SELECT sum(cost_actual) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(40);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE request_id=$1 AND kind='success_commit'",
      [run.id],
    ),
  ).toBe(1);
  expect(
    (
      await rows<{ comparison: Json; comparison_digest: string }>(
        "SELECT * FROM tool_prompt_comparisons WHERE run_id=$1",
        [run.id],
      )
    )[0].comparison_digest,
  ).toBe(read.comparison?.recordDigest);
});
it("F1102-PARTIAL B truncation keeps committed A and real costs but no comparison record or successful quota charge", async () => {
  const run = await create(await savedSource());
  const t = scripted([
    events("A"),
    events("B truncated", { reason: "length" }),
  ]);
  await execute(run.id, t);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "failed", partial: true });
  expect(read.run.steps.map((s) => s.state)).toEqual(["succeeded", "pending"]);
  expect(read.run.steps[0].output).toEqual({ text: "A" });
  expect(read.comparison?.completed).toBe(false);
  expect((await store.execution.inspect(run.id)).success_charged).toBe(false);
  await execute(run.id, t);
  expect(t.calls).toHaveLength(2);
  expect(
    await n(
      "SELECT sum(cost_actual) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(40);
});
it("F1102-A-FAIL empty A stops before B and cannot count a comparison success or invoke format repair", async () => {
  const run = await create(await savedSource());
  const t = scripted([events(" ")]);
  await execute(run.id, t);
  expect(t.calls).toHaveLength(1);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "failed", partial: false });
  expect(read.comparison?.completed).toBe(false);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatches WHERE request_id=$1 AND purpose='repair'",
      [run.id],
    ),
  ).toBe(0);
});
it("F1102-RETRY only one confirmed-unaccepted B recovery reuses dispatch and provider key and permits at most three attempts", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A"), rejected, events("B")]);
  const result = await execute(run.id, t);
  expect(result).toMatchObject({ state: "succeeded", retry_used: true });
  expect(t.calls).toHaveLength(3);
  expect(t.calls[1].dispatchId).toBe(t.calls[2].dispatchId);
  expect(t.calls[1].providerKey).toBe(t.calls[2].providerKey);
  expect(t.calls[1].attemptId).not.toBe(t.calls[2].attemptId);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatches WHERE request_id=$1", [
      run.id,
    ]),
  ).toBe(2);
});
it("F1102-SHARED-RETRY A safe transport recovery consumes the shared extra chance so B cannot add another retry", async () => {
  const id = await savedSource();
  const config = { ...cfg(), safeIdempotency: true };
  await pg.query(
    "UPDATE tool_definitions SET configuration=$1 WHERE id='prompt-optimizer'",
    [JSON.stringify(config)],
  );
  const run = await create(id);
  const lost: TransportEvent[] = [
    { type: "sent", physicalAttempt: 1 },
    { type: "recoverable_transport", requestId: "recoverable" },
  ];
  const t = scripted([lost, events("A"), rejected], true);
  await execute(run.id, t);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "failed", partial: true });
  expect(t.calls).toHaveLength(3);
  expect(t.calls[0].dispatchId).toBe(t.calls[1].dispatchId);
  expect((await store.execution.inspect(run.id)).retry_used).toBe(true);
});
it("F1102-UNKNOWN unknown B stops without replay and retains provider seat cost and A while releasing user success reservation", async () => {
  const run = await create(await savedSource());
  const t = scripted([
    events("A"),
    [
      { type: "sent", physicalAttempt: 1 },
      { type: "delta", text: "unknown partial" },
    ],
  ]);
  await execute(run.id, t);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "uncertain", partial: true });
  expect(read.run.steps[1].output).toBeNull();
  await execute(run.id, t);
  expect(t.calls).toHaveLength(2);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1 AND seat_held",
      [run.id],
    ),
  ).toBe(1);
  expect(
    await n(
      "SELECT sum(cost_reserved) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(100);
  expect((await store.execution.inspect(run.id)).success_reserved).toBe(false);
});
it("F1102-RESTART restart after committed A resumes only B with frozen messages source versions and original deadline", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A"), events("B")]);
  await expect(
    execute(run.id, t, async (step) => {
      if (step === "A") throw Error("fixture-crash");
    }),
  ).rejects.toThrow("fixture-crash");
  const before = await store.execution.inspect(run.id),
    spec = await store.workshop.comparisonSpec("u1", run.id);
  clock += 16000;
  store = createToolPersistence(driver, () => clock);
  await execute(run.id, t);
  const after = await store.execution.inspect(run.id);
  expect(after.state).toBe("succeeded");
  expect(after.execution_deadline).toBe(before.execution_deadline);
  expect(after.lease_epoch).toBeGreaterThan(before.lease_epoch);
  expect(t.calls).toHaveLength(2);
  expect(await store.workshop.comparisonSpec("u1", run.id)).toEqual(spec);
});
it("F1102-DEADLINE all steps share the first 120 seconds and expiry after A prevents B rather than resetting the deadline", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A"), events("B")]);
  const result = await execute(run.id, t, async (step) => {
    if (step === "A") clock += 120000;
  });
  expect(result.state).toBe("timed_out");
  expect(t.calls).toHaveLength(1);
  expect((await store.workshop.read("u1", run.id)).run.partial).toBe(true);
  expect(result.success_charged).toBe(false);
});
it("F1102-LATE late B completion settles actual cost but cannot deliver B or revive a timed-out comparison", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A"), events("B")], false, async () => {
    if (t.calls.length === 2) clock += 120000;
  });
  await execute(run.id, t);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "timed_out", partial: true });
  expect(read.run.steps[1].output).toBeNull();
  expect(read.comparison?.completed).toBe(false);
  expect(
    await n(
      "SELECT sum(cost_actual) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(40);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1 AND seat_held",
      [run.id],
    ),
  ).toBe(0);
});
it("F1102-QUEUED queue timeout is separate and expires a frozen comparison without dispatch", async () => {
  const run = await create(await savedSource());
  clock += 120000;
  await store.execution.sweep();
  const t = scripted([]);
  await execute(run.id, t);
  expect(t.calls).toHaveLength(0);
  expect((await store.execution.inspect(run.id)).state).toBe("timed_out");
});
it("F1102-CANCEL cancellation after A preserves the partial answer and never sends B or charges successful quota", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A")]);
  await execute(run.id, t, async (step) => {
    if (step === "A") await store.runs.cancel("u1", "prompt-optimizer", run.id);
  });
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "canceled", partial: true });
  expect(read.comparison?.completed).toBe(false);
  expect(t.calls).toHaveLength(1);
  expect((await store.execution.inspect(run.id)).success_charged).toBe(false);
});
it("F1102-ACCESS source ownership current lifecycle and source revisions remain authoritative for creation dispatch and reads", async () => {
  const id = await savedSource();
  await expect(
    create(id, "case", { name: "v" }, "other", "u2"),
  ).rejects.toMatchObject({ status: 404 });
  const run = await create(id),
    node = await store.lifecycle.read("u1", "prompt-optimizer", id);
  const deleted = await store.lifecycle.remove(
    "u1",
    "prompt-optimizer",
    id,
    node.revision,
  );
  const t = scripted([]);
  await execute(run.id, t);
  expect(t.calls).toHaveLength(0);
  await expect(store.workshop.read("u1", run.id)).rejects.toThrow();
  await store.lifecycle.restore("u1", "prompt-optimizer", id, deleted.revision);
  await expect(store.workshop.read("u1", run.id)).rejects.toThrow();
});
it("F1102-SPEC frozen wire spec digest detects corruption before any comparison dispatch", async () => {
  const run = await create(await savedSource());
  await pg.query(
    "UPDATE tool_prompt_comparisons SET spec=jsonb_set(spec,'{A,userPrompt}','\"tampered\"') WHERE run_id=$1",
    [run.id],
  );
  const t = scripted([]);
  await execute(run.id, t);
  expect(t.calls).toHaveLength(0);
  await expect(store.workshop.read("u1", run.id)).rejects.toThrow();
});
it("F1102-CONDITIONS wrong wire digest cannot save a valid-looking answer or consume a successful comparison charge", async () => {
  const run = await create(await savedSource());
  const config = cfg(),
    lease = await store.execution.claim(
      run.id,
      "manual",
      config.engineBuild,
      config.adapterVersion,
    ),
    intent = await store.execution.prepare(lease, {
      step: "A",
      mode: "normal",
    });
  await expect(
    store.execution.record(lease, intent.attemptId, {
      receiptId: "wrong",
      completion: "completed",
      providerOperationId: "wrong-wire",
      cost: 20,
      quality: "valid",
      output: { text: "forged" },
      evidence: { messagesDigest: "wrong" },
    }),
  ).rejects.toMatchObject({ code: "COMPARISON_CONDITIONS_MISMATCH" });
  expect(
    await n(
      "SELECT count(*) n FROM tool_run_steps WHERE run_id=$1 AND state='succeeded'",
      [run.id],
    ),
  ).toBe(0);
  expect((await store.execution.inspect(run.id)).success_charged).toBe(false);
});
it("F1102-PERSIST-FAIL failed comparison persistence rolls back B and success charging and recovery stays conservative", async () => {
  const run = await create(await savedSource());
  await pg.exec(
    "CREATE FUNCTION fail_comparison_fixture() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture comparison write failure'; END $$; CREATE TRIGGER fail_comparison_fixture BEFORE UPDATE ON tool_prompt_comparisons FOR EACH ROW WHEN (NEW.comparison IS NOT NULL) EXECUTE FUNCTION fail_comparison_fixture();",
  );
  try {
    const t = scripted([events("A"), events("B")]);
    await expect(execute(run.id, t)).rejects.toThrow();
    expect((await store.execution.inspect(run.id)).success_charged).toBe(false);
    expect(
      (
        await rows<{ comparison: Json | null }>(
          "SELECT comparison FROM tool_prompt_comparisons WHERE run_id=$1",
          [run.id],
        )
      )[0].comparison,
    ).toBeNull();
    clock += 16000;
    await store.execution.sweep();
    expect((await store.execution.inspect(run.id)).state).toBe("uncertain");
    expect((await store.workshop.read("u1", run.id)).run.partial).toBe(true);
  } finally {
    await pg.exec(
      "DROP TRIGGER fail_comparison_fixture ON tool_prompt_comparisons;DROP FUNCTION fail_comparison_fixture();",
    );
  }
});
it("F1102-FORWARD repeatable additive SQL preserves frozen specs and completed comparison records", async () => {
  const run = await create(await savedSource());
  await execute(run.id, scripted([events("A"), events("B")]));
  const before = await rows(
    "SELECT * FROM tool_prompt_comparisons WHERE run_id=$1",
    [run.id],
  );
  await pg.exec(
    readFileSync(
      new URL("../db/forward/004-prompt-comparisons.sql", import.meta.url),
      "utf8",
    ),
  );
  expect(
    await rows("SELECT * FROM tool_prompt_comparisons WHERE run_id=$1", [
      run.id,
    ]),
  ).toEqual(before);
  expect((await store.workshop.read("u1", run.id)).comparison?.completed).toBe(
    true,
  );
});
it("F1102-PROFILE old assembly profiles cannot initiate business comparison and new profile rejects uncontrolled fields", async () => {
  const id = await savedSource();
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(configuration(approved, templates, 100)),
  ]);
  await expect(create(id)).rejects.toMatchObject({
    code: "COMPARISON_PROFILE_NOT_CONFIGURED",
  });
  expect(() =>
    validateCompareInput({ ...request(), modelId: "override" }),
  ).toThrow();
  expect(() =>
    validateCompareInput({ ...request(), A: { systemPrompt: "override" } }),
  ).toThrow();
});
it("F1102-IDEMPOTENT duplicate or confirmed comparison submission binds one parent spec and rejects changed case data", async () => {
  const id = await savedSource(),
    a = await create(id);
  await pg.query(
    "UPDATE tool_definitions SET configuration=$1 WHERE id='prompt-optimizer'",
    [
      JSON.stringify(
        workshopConfiguration({ ...approved, temperature: 0.9 }, 100),
      ),
    ],
  );
  expect((await create(id)).id).toBe(a.id);
  await expect(create(id, "different")).rejects.toMatchObject({
    code: "IDEMPOTENCY_CONFLICT",
  });
  expect(await n("SELECT count(*) n FROM tool_prompt_comparisons")).toBe(1);
  const t = scripted([events("A"), events("B")]);
  await execute(a.id, t);
  expect(t.calls.every((call) => call.model.temperature === 0.2)).toBe(true);
});
it("F1102-BUDGET every B dispatch rechecks global budget and can fail partial without refunding A cost", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A")]);
  await execute(run.id, t, async (step) => {
    if (step === "A")
      await pg.exec("UPDATE xyz_ai_policies SET daily_budget=40");
  });
  expect(t.calls).toHaveLength(1);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "failed", partial: true });
  expect(
    await n(
      "SELECT sum(cost_actual) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(20);
});
it("F1102-CANCEL-LATE B response after cancellation can settle cost but cannot deliver B or complete the comparison", async () => {
  const run = await create(await savedSource());
  const t = scripted([events("A"), events("B")], false, async () => {
    if (t.calls.length === 2)
      await store.runs.cancel("u1", "prompt-optimizer", run.id);
  });
  await execute(run.id, t);
  const read = await store.workshop.read("u1", run.id);
  expect(read.run).toMatchObject({ state: "canceled", partial: true });
  expect(read.run.steps[1].output).toBeNull();
  expect(read.comparison?.completed).toBe(false);
  expect(
    await n(
      "SELECT sum(cost_actual) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(40);
});
it("F1102-RECORD-INTEGRITY corrupted completed comparison records are rejected even when both answer steps remain valid", async () => {
  const run = await create(await savedSource());
  await execute(run.id, scripted([events("A"), events("B")]));
  await pg.query(
    "UPDATE tool_prompt_comparisons SET comparison=jsonb_set(comparison,'{qualityAssessment}','\"FAKE_PASS\"') WHERE run_id=$1",
    [run.id],
  );
  await expect(store.workshop.read("u1", run.id)).rejects.toMatchObject({
    code: "STORED_COMPARISON_INTEGRITY",
  });
});
it("F1102-HTTP actual authenticated compare creation rejects browser profile controls CSRF cross-user and cross-tool IDs", async () => {
  const { createRuntime } = await import("../src/server/runtime.server");
  const { readConfig } = await import("../src/server/auth.server");
  const id = await savedSource("system", "HTTP original", "HTTP revised");
  const runtime = createRuntime(
    readConfig({ TOOL_ORIGIN: "http://127.0.0.1:3040" }),
    {
      ports: store.ports,
      runs: store.runs,
      workshop: store.workshop,
      store: store.grants,
    },
  );
  const token = runtime.authority!.login("u1");
  const headers = {
    cookie: "zr_xyz_session=" + token,
    origin: "http://127.0.0.1:3040",
    "content-type": "application/json",
  };
  const session = await (
    await runtime.api(
      new Request("http://127.0.0.1:3040/api/auth/session", { headers }),
    )
  ).json();
  const secured = { ...headers, "x-csrf-token": session.data.csrfToken };
  const path = "http://127.0.0.1:3040/api/prompt-workshop/runs",
    payload = {
      operation: "compare",
      idempotencyKey: "http",
      input: {
        operation: "compare",
        sourceRunId: id,
        testInput: "case",
        variables: {},
      },
    };
  expect(
    (
      await runtime.api(
        new Request(path, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        new Request(path, {
          method: "POST",
          headers: secured,
          body: JSON.stringify({
            ...payload,
            input: { ...payload.input, modelId: "override" },
          }),
        }),
      )
    ).status,
  ).toBe(400);
  const response = await runtime.api(
    new Request(path, {
      method: "POST",
      headers: secured,
      body: JSON.stringify(payload),
    }),
  );
  expect(response.status).toBe(202);
  const run = (await response.json()).data;
  expect(
    (
      await runtime.api(
        new Request(
          "http://127.0.0.1:3040/api/runs/" +
            run.id +
            "?expectedToolId=document-qa",
          { headers: secured },
        ),
      )
    ).status,
  ).toBe(404);
  expect(await n("SELECT count(*) n FROM tool_prompt_comparisons")).toBe(1);
});
it("F1102-RUNNER comparison needs the source-bound F1101 predecessor and cannot promote real Gates", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(policy.parseArguments(["F", "--task", "L2-F11-02"]).mode).toBe(
    "fixture",
  );
  for (const task of ["L2-F11-04"])
    expect(() => policy.parseArguments(["F", "--task", task])).toThrow();
  const registry = JSON.parse(
    readFileSync(
      new URL("../acceptance/prerequisites.json", import.meta.url),
      "utf8",
    ),
  );
  const read = (f: string) =>
    readFileSync(new URL("../../../" + f, import.meta.url));
  expect(
    policy.assertPrerequisites(registry, read, () => true, "L2-F11-02"),
  ).toEqual(["L1-G-F", "L2-F09", "L2-F10", "L2-F11-01"]);
  expect(() =>
    policy.assertPrerequisites(
      {
        items: registry.items.filter(
          (r: { task: string }) => r.task !== "L2-F11-01",
        ),
      },
      read,
      () => true,
      "L2-F11-02",
    ),
  ).toThrow("MISSING_PREDECESSOR");
});
it("F1102-PURGE eligible run cleanup erases private comparison bodies but preserves audit hashes and never treats tombstones as unreadable history", async () => {
  const sourceId = await savedSource(),
    run = await create(sourceId);
  await execute(run.id, scripted([events("A"), events("B")]));
  const before = (
    await rows<{ spec_digest: string; comparison_digest: string }>(
      "SELECT * FROM tool_prompt_comparisons WHERE run_id=$1",
      [run.id],
    )
  )[0];
  store = createToolPersistence(driver, () => clock, {
    externalReferencesClear: async () => true,
    readerReferences: async () => ({ complete: true, references: 0 }),
  });
  const comp = await store.lifecycle.read("u1", "prompt-optimizer", run.id),
    parent = await store.lifecycle.read("u1", "prompt-optimizer", sourceId);
  const compDeleted = await store.lifecycle.remove(
      "u1",
      "prompt-optimizer",
      run.id,
      comp.revision,
    ),
    sourceDeleted = await store.lifecycle.remove(
      "u1",
      "prompt-optimizer",
      sourceId,
      parent.revision,
    );
  clock += 31 * 86400000;
  await expect(
    store.lifecycle.purge(sourceId, sourceDeleted.revision),
  ).rejects.toMatchObject({ code: "RESOURCE_REFERENCES_UNCONFIRMED" });
  await store.lifecycle.purge(run.id, compDeleted.revision);
  await store.lifecycle.purge(sourceId, sourceDeleted.revision);
  const after = (
    await rows<{
      spec: Json;
      comparison: Json | null;
      spec_digest: string;
      comparison_digest: string;
      purged: boolean;
    }>("SELECT * FROM tool_prompt_comparisons WHERE run_id=$1", [run.id])
  )[0];
  expect(after).toMatchObject({
    spec: {},
    comparison: null,
    purged: true,
    spec_digest: before.spec_digest,
    comparison_digest: before.comparison_digest,
  });
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatches WHERE request_id=$1", [
      run.id,
    ]),
  ).toBe(2);
  expect(
    await n(
      "SELECT sum(cost_actual) n FROM xyz_ai_dispatches WHERE request_id=$1",
      [run.id],
    ),
  ).toBe(40);
  await expect(store.workshop.read("u1", run.id)).rejects.toMatchObject({
    status: 404,
  });
  const state = await store.engines.inspect();
  expect((await store.engines.switchProfile(cfg(), state)).result).toBe(
    "SWITCHED_FIXED_PROFILE",
  );
  expect(await store.engines.readerRetirementPlan("tool-run-v1")).toMatchObject(
    { storedHistory: 0, readerRemoved: false },
  );
});
