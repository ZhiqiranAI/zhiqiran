import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import * as runtime from "../.output/worker/index.mjs";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("COMPARISON_PHASE_FIXTURE_ONLY");
const [phase, folder, endpoint] = process.argv.slice(2);
if (
  !folder ||
  new URL(endpoint).hostname !== "127.0.0.1" ||
  new URL(endpoint).protocol !== "http:"
)
  throw Error("COMPARISON_LOOPBACK_ONLY");
mkdirSync(folder, { recursive: true });
const stateFile = path.join(folder, "state.json");
const state =
  phase === "seed"
    ? { clock: Date.parse("2026-11-01T06:00:00Z") }
    : JSON.parse(readFileSync(stateFile));
const pg = new PGlite(path.join(folder, "db"));
await pg.waitReady;
const driver = {
  transaction: (work) =>
    pg.transaction((c) =>
      work({ query: (sql, args = []) => c.query(sql, args) }),
    ),
};
const cfg = runtime.workshopConfiguration(
  {
    provider: "fixture-provider",
    modelId: "fixture-comparison-process",
    maxOutputTokens: 4096,
    temperature: 0.2,
    contextWindowTokens: 131072,
    tokenBudgetVersion: "utf8-bytes-v1",
    price: {
      version: "fixture-price-v1",
      inputMicrosPerMillion: 1000000,
      outputMicrosPerMillion: 2000000,
    },
  },
  100,
);
const store = runtime.createToolPersistence(driver, () => state.clock),
  transport = runtime.createOpenAITransport({
    provider: "fixture-provider",
    endpoint,
    fixtureOrigin: new URL(endpoint).origin,
    credential: () => "fixture-comparison-process-key",
  });
const query = (sql, args = []) => pg.query(sql, args);
const count = async (sql, args = []) =>
  Number((await query(sql, args)).rows[0].n);
try {
  if (phase === "seed") {
    for (const f of [
      "../../../packages/ai-execution/db/001-execution.sql",
      "../db/forward/001-tool-runtime.sql",
      "../db/forward/002-control-lifecycle.sql",
      "../db/forward/003-engine-history.sql",
      "../db/forward/004-prompt-comparisons.sql",
    "../db/forward/005-prompt-assets.sql",
      "./fixture-seed.sql",
      "./fixture-seed-03.sql",
    ])
      await pg.exec(readFileSync(new URL(f, import.meta.url), "utf8"));
    await query("UPDATE tool_principals SET expires_at=$1", [
      state.clock + 1e9,
    ]);
    await query("UPDATE tool_entitlements SET expires_at=$1", [
      state.clock + 1e9,
    ]);
    await query(
      "UPDATE tool_definitions SET configuration=$1,status='enabled',published=true WHERE id='prompt-optimizer'",
      [JSON.stringify(cfg)],
    );
    const original = await store.workshop.create("u1", {
      operation: "optimize",
      idempotencyKey: "persistent-source",
      input: {
        operation: "optimize",
        mode: "system",
        prompt: "PROCESS original {{name}}",
      },
    });
    assert.equal(
      (
        await runtime
          .createPromptExecutor(store, () => transport)
          .execute(original.id, "source-worker")
      ).state,
      "succeeded",
    );
    const run = await store.workshop.create("u1", {
      operation: "compare",
      idempotencyKey: "persistent-comparison",
      input: {
        operation: "compare",
        sourceRunId: original.id,
        testInput: "PROCESS case",
        variables: { name: "value {{opaque}}" },
      },
    });
    Object.assign(state, {
      id: run.id,
      sourceId: original.id,
      spec: await store.workshop.comparisonSpec("u1", run.id),
    });
    await pg.syncToFs();
    writeFileSync(stateFile, JSON.stringify(state));
    console.log(
      JSON.stringify({
        sourceId: original.id,
        id: run.id,
        assemblyVersion: cfg.messageAssemblyVersion,
      }),
    );
  } else if (phase === "crash-after-A") {
    const executor = runtime.createPromptExecutor(store, () => transport, {
      afterStep: async (step) => {
        assert.equal(step, "A");
        state.before = await store.execution.inspect(state.id);
        state.a = (
          await query(
            "SELECT * FROM tool_run_steps WHERE run_id=$1 AND step='A'",
            [state.id],
          )
        ).rows[0];
        assert.equal(
          await count(
            "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1",
            [state.id],
          ),
          1,
        );
        await pg.syncToFs();
        writeFileSync(stateFile, JSON.stringify(state));
        console.log(
          JSON.stringify({
            readyForKill: true,
            checkpoint: "BUSINESS_A_COMMITTED_B_NOT_SENT",
            deadline: Number(state.before.execution_deadline),
          }),
        );
        await new Promise(() => {});
      },
    });
    await executor.execute(state.id, "crashing-business-worker");
    throw Error("EXPECTED_PARENT_SIGKILL");
  } else if (phase === "resume-B") {
    state.clock += 16000;
    const r = await runtime
      .createPromptExecutor(store, () => transport)
      .execute(state.id, "restarted-business-worker");
    assert.equal(r.state, "succeeded");
    assert.equal(
      Number(r.execution_deadline),
      Number(state.before.execution_deadline),
    );
    assert.ok(r.lease_epoch > state.before.lease_epoch);
    assert.deepEqual(
      (
        await query(
          "SELECT * FROM tool_run_steps WHERE run_id=$1 AND step='A'",
          [state.id],
        )
      ).rows[0],
      state.a,
    );
    assert.deepEqual(
      await store.workshop.comparisonSpec("u1", state.id),
      state.spec,
    );
    const read = await store.workshop.read("u1", state.id);
    assert.equal(read.comparison.completed, true);
    assert.equal(
      await count(
        "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1",
        [state.id],
      ),
      2,
    );
    assert.equal(
      await count(
        "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE request_id=$1 AND kind='success_commit'",
        [state.id],
      ),
      1,
    );
    state.result = read;
    await pg.syncToFs();
    writeFileSync(stateFile, JSON.stringify(state));
    console.log(
      JSON.stringify({
        result: "PASS_F1102_BUSINESS_RESTART",
        aNotRepeated: true,
        deadlineUnchanged: true,
        specUnchanged: true,
        comparisonPersisted: true,
        attempts: 2,
        comparisonSuccessCharges: 1,
        totalSuccesses: await count(
          "SELECT count(*) n FROM xyz_ai_requests WHERE success_charged",
        ),
        providerSeats: await count(
          "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
        ),
        costActual: await count(
          "SELECT COALESCE(sum(cost_actual),0) n FROM xyz_ai_dispatches",
        ),
      }),
    );
  } else throw Error("UNKNOWN_PHASE");
} finally {
  await pg.close();
}
