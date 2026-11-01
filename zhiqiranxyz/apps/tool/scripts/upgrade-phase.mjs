import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as r from "../.output/worker/index.mjs";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("UPGRADE_FIXTURE_ONLY");
const [phase, folder, endpoint] = process.argv.slice(2);
if (!folder || new URL(endpoint).hostname !== "127.0.0.1")
  throw Error("FIXTURE_ARGUMENT");
mkdirSync(folder, { recursive: true });
const require = createRequire(import.meta.url),
  { PGlite } = require("@electric-sql/pglite");
const file = path.join(folder, "state.json");
let state =
  phase === "seed"
    ? { clock: Date.parse("2026-11-01T03:00:00Z") }
    : JSON.parse(readFileSync(file));
const pg = new PGlite(path.join(folder, "db"));
await pg.waitReady;
const manifests = Object.values(r.engineBuilds),
  a = manifests.find((x) => !x.controlledOnly),
  b = manifests.find((x) => x.controlledOnly);
assert.equal(r.loadCore(b.buildId).INTERNAL_ENGINE_IDENTITY, "candidate-b-v1");
const model = {
  provider: "fixture-provider",
  modelId: "fixture-upgrade",
  maxOutputTokens: 2048,
  temperature: 0.2,
  price: {
    version: "fixture-price-v1",
    inputMicrosPerMillion: 1000000,
    outputMicrosPerMillion: 2000000,
  },
};
const templates = (marker) => {
  const one = (id, type, content) => ({
    id,
    name: id,
    metadata: { version: "1", lastModified: 0, templateType: type },
    content: [
      { role: "system", content: marker },
      { role: "user", content },
    ],
  });
  return {
    system: one("system-v1", "optimize", "{{{originalPrompt}}}"),
    user: one("user-v1", "userOptimize", "{{{originalPrompt}}}"),
    iterate: one(
      "iterate-v1",
      "iterate",
      "{{{lastOptimizedPrompt}}} {{{iterateInput}}}",
    ),
  };
};
const A = r.createPromptConfiguration(
    model,
    templates("CANDIDATE-A"),
    100,
    false,
    a.buildId,
  ),
  B = r.createPromptConfiguration(
    model,
    templates("CANDIDATE-B"),
    100,
    false,
    b.buildId,
  );
const driver = {
  transaction: (work) =>
    pg.transaction((c) => work({ query: (s, args = []) => c.query(s, args) })),
};
const store = r.createToolPersistence(driver, () => state.clock);
const transport = r.createOpenAITransport({
  provider: model.provider,
  endpoint,
  fixtureOrigin: new URL(endpoint).origin,
  credential: () => "fixture-upgrade-only",
});
const make = (key, owner, operation = "optimize", input) =>
  store.runs.create(owner, "prompt-optimizer", {
    idempotencyKey: key,
    operation,
    input: input ?? { operation: "optimize", mode: "system", prompt: key },
  });
const select = async (cfg) =>
  store.engines.switchProfile(cfg, await store.engines.inspect());
const q = (s, args = []) => driver.transaction((c) => c.query(s, args));
const n = async (s) => Number((await q(s)).rows[0].n);
let output;
try {
  if (phase === "seed") {
    for (const sql of [
      "../../../packages/ai-execution/db/001-execution.sql",
      "../db/forward/001-tool-runtime.sql",
      "./fixture-seed.sql",
      "../db/forward/002-control-lifecycle.sql",
      "../db/forward/003-engine-history.sql",
      "../db/forward/004-prompt-comparisons.sql",
    "../db/forward/005-prompt-assets.sql",
    ])
      await pg.exec(readFileSync(new URL(sql, import.meta.url), "utf8"));
    await q("UPDATE tool_principals SET expires_at=$1", [state.clock + 1e9]);
    await q("UPDATE tool_entitlements SET expires_at=$1", [state.clock + 1e9]);
    for (const id of ["u3", "u4", "u5", "u6"]) {
      await q("INSERT INTO tool_principals VALUES($1,true,$2)", [
        id,
        state.clock + 1e9,
      ]);
      await q(
        "INSERT INTO tool_entitlements VALUES($1,'prompt-optimizer',true,$2,1)",
        [id, state.clock + 1e9],
      );
    }
    await q(
      "UPDATE tool_definitions SET status='enabled',configuration=$1 WHERE id='prompt-optimizer'",
      [JSON.stringify(A)],
    );
    const old = await make("old-queued-A", "u1");
    state.oldId = old.id;
    state.oldBefore = await store.execution.inspect(old.id);
    const pair = {
      contract: "frozen-test-pair-v1",
      A: { operation: "test", systemPrompt: "PAIR-A", userPrompt: "case A" },
      B: { operation: "test", systemPrompt: "PAIR-B", userPrompt: "case B" },
    };
    state.pairId = (await make("partial-A-B", "u2", "compare", pair)).id;
    state.legacyBefore = await store.history.readRun(
      "u1",
      "prompt-optimizer",
      "sample-prompt-run",
    );
    assert.equal(state.legacyBefore.sourceSchema, "tool-run-v0");
    output = {
      phase,
      oldId: state.oldId,
      pairId: state.pairId,
      engineA: a.buildId,
      engineB: b.buildId,
      adapterA: A.adapterVersion,
      adapterB: B.adapterVersion,
    };
  } else if (phase === "partial-crash") {
    await r
      .createPromptExecutor(store, () => transport, {
        afterStep: async (step) => {
          if (step === "A") {
            state.partialBefore = await store.execution.inspect(state.pairId);
            state.aOutput = (
              await q(
                "SELECT * FROM tool_run_steps WHERE run_id=$1 AND step='A'",
                [state.pairId],
              )
            ).rows[0];
            await pg.syncToFs();
            writeFileSync(file, JSON.stringify(state));
            console.log(
              JSON.stringify({
                phase,
                readyForKill: true,
                checkpoint: "A_COMMITTED_B_NOT_SENT",
                executionDeadline: state.partialBefore.execution_deadline,
                leaseEpoch: state.partialBefore.lease_epoch,
                attempts: await n(
                  "SELECT count(*) n FROM xyz_ai_dispatch_attempts",
                ),
              }),
            );
            setInterval(() => {}, 1000);
            await new Promise(() => {});
          }
        },
      })
      .execute(state.pairId, "crashing-A");
    throw Error("CRASH_NOT_TRIGGERED");
  } else if (phase === "upgrade") {
    state.clock += 16001;
    assert.equal((await select(B)).result, "SWITCHED_FIXED_PROFILE");
    assert.equal(
      await r.createPromptWorker(store, B, transport, "new-B").tick(),
      "IDLE",
    );
    state.newBId = (await make("new-B", "u3")).id;
    assert.equal(
      await r.createPromptWorker(store, B, transport, "new-B").tick(),
      "succeeded",
    );
    assert.equal(
      (
        await r
          .createPromptExecutor(store, () => transport)
          .execute(state.oldId, "old-A")
      ).state,
      "succeeded",
    );
    assert.equal(
      await r.createPromptWorker(store, A, transport, "restarted-A").tick(),
      "succeeded",
    );
    const pair = await store.execution.inspect(state.pairId),
      old = await store.execution.inspect(state.oldId);
    assert.equal(
      Number(pair.execution_deadline),
      Number(state.partialBefore.execution_deadline),
    );
    assert.equal(pair.lease_epoch, state.partialBefore.lease_epoch + 1);
    assert.deepEqual(old.snapshot, state.oldBefore.snapshot);
    assert.equal(
      Number(old.queue_deadline),
      Number(state.oldBefore.queue_deadline),
    );
    assert.deepEqual(
      (
        await q("SELECT * FROM tool_run_steps WHERE run_id=$1 AND step='A'", [
          state.pairId,
        ])
      ).rows[0],
      state.aOutput,
    );
    assert.equal(
      await n(
        "SELECT count(*) n FROM xyz_ai_dispatches WHERE request_id='" +
          state.pairId +
          "' AND step='A'",
      ),
      1,
    );
    output = {
      phase,
      result: "PASS_OLD_QUEUE_AND_PARTIAL_RESUME",
      pairDeadlineUnchanged: true,
      aNotRepeated: true,
      oldSnapshotUnchanged: true,
      pairAttempts: 2,
      leaseEpoch: pair.lease_epoch,
    };
  } else if (phase === "rollback") {
    state.queuedBId = (await make("queued-before-rollback-B", "u4")).id;
    const before = await store.execution.inspect(state.queuedBId);
    assert.equal((await select(A)).result, "SWITCHED_FIXED_PROFILE");
    assert.equal(
      await r.createPromptWorker(store, A, transport, "rollback-A").tick(),
      "IDLE",
    );
    state.newAId = (await make("new-after-rollback-A", "u5")).id;
    assert.equal(
      await r.createPromptWorker(store, A, transport, "rollback-A").tick(),
      "succeeded",
    );
    assert.equal(
      await r.createPromptWorker(store, B, transport, "draining-B").tick(),
      "succeeded",
    );
    const after = await store.execution.inspect(state.queuedBId);
    assert.deepEqual(after.snapshot, before.snapshot);
    assert.equal(Number(after.queue_deadline), Number(before.queue_deadline));
    assert.equal(
      (await store.history.readRun("u4", "prompt-optimizer", state.queuedBId))
        .engineBuild,
      b.buildId,
    );
    assert.deepEqual(
      await store.history.readRun(
        "u1",
        "prompt-optimizer",
        "sample-prompt-run",
      ),
      state.legacyBefore,
    );
    output = {
      phase,
      result: "PASS_ROLLBACK_AND_B_DRAIN",
      bQueueBindingUnchanged: true,
      bHistoryReadable: true,
      legacyReadUnchanged: true,
    };
  } else if (phase === "unknown-crash") {
    state.unknownId = (await make("unknown-provider-A", "u6")).id;
    writeFileSync(file, JSON.stringify(state));
    let announced = false;
    await r
      .createPromptExecutor(store, () => transport)
      .execute(state.unknownId, "crashing-provider", undefined, () => {
        if (!announced) {
          announced = true;
          void (async () => {
            const attempt = (
              await q(
                "SELECT id FROM xyz_ai_dispatch_attempts WHERE request_id=$1",
                [state.unknownId],
              )
            ).rows[0];
            state.unknownAttempt = attempt.id;
            await pg.syncToFs();
            writeFileSync(file, JSON.stringify(state));
            console.log(
              JSON.stringify({
                phase,
                readyForKill: true,
                checkpoint: "PROVIDER_PENDING",
                attemptId: attempt.id,
                runId: state.unknownId,
              }),
            );
          })();
        }
      });
    throw Error("PROVIDER_CRASH_NOT_TRIGGERED");
  } else if (phase === "recover") {
    state.clock += 16001;
    await store.execution.sweep();
    const row = await store.execution.inspect(state.unknownId);
    assert.equal(row.state, "uncertain");
    assert.equal(row.success_reserved, false);
    assert.equal((await select(B)).result, "SWITCHED_FIXED_PROFILE");
    const blocked = await store.engines.retireExecution(A);
    assert.equal(blocked.providerSeats, 1);
    assert.equal(blocked.result, "BLOCKED_EXECUTION_STILL_REQUIRED");
    assert.equal(
      await r.createPromptWorker(store, A, transport, "recovered-A").tick(),
      "IDLE",
    );
    assert.equal(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts"), 7);
    output = {
      phase,
      result: "PASS_UNKNOWN_NOT_REPLAYED",
      providerSeats: 1,
      costReserved: await n(
        "SELECT sum(cost_reserved) n FROM xyz_ai_dispatches",
      ),
      parentState: row.state,
      attempts: 7,
      executionRetirementBlocked: true,
    };
  } else if (phase === "reconcile") {
    const url = new URL("/fixture-confirm-end", endpoint);
    const response = await fetch(url);
    const proof = await response.json();
    assert.equal(proof.fixtureEnded, true);
    await store.execution.reconcile(state.unknownAttempt, {
      completion: "canceled",
      receiptId: "fixture-end-confirmation",
      providerOperationId: proof.operationId,
      cost: 20,
      evidence: { fixtureOnly: true, cancellationConfirmed: true },
    });
    assert.equal(
      (await store.engines.retireExecution(A)).result,
      "EXECUTION_RETIRED_READERS_RETAINED",
    );
    assert.equal(
      (await store.history.readRun("u2", "prompt-optimizer", state.pairId))
        .state,
      "succeeded",
    );
    const reader = await store.engines.readerRetirementPlan("tool-run-v1");
    assert.equal(reader.result, "READER_RETAINED");
    assert.equal(reader.readerRemoved, false);
    await store.engines.restoreExecution(A);
    assert.equal((await select(A)).result, "SWITCHED_FIXED_PROFILE");
    assert.equal(
      (await store.execution.inspect(state.unknownId)).state,
      "uncertain",
    );
    assert.equal(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts"), 7);
    assert.equal(
      await n(
        "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
      ),
      0,
    );
    output = {
      phase,
      result: "PASS_END_RECONCILIATION_AND_READER_RETENTION",
      providerSeats: 0,
      parentState: "uncertain",
      attempts: 7,
      successes: await n(
        "SELECT count(*) n FROM xyz_ai_requests WHERE success_charged",
      ),
      costActual: await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches"),
      readerRetained: true,
      readersAfterDrain: reader,
      explicitExecutableRestore: true,
    };
  } else throw Error("UNKNOWN_UPGRADE_PHASE");
  await pg.syncToFs();
  writeFileSync(file, JSON.stringify(state));
  console.log(JSON.stringify(output));
} finally {
  await pg.close();
}
