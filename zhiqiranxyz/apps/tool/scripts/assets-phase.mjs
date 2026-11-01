import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import * as r from "../.output/worker/index.mjs";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("ASSETS_PHASE_FIXTURE_ONLY");
const [phase, folder, endpoint] = process.argv.slice(2);
if (
  !folder ||
  new URL(endpoint).hostname !== "127.0.0.1" ||
  new URL(endpoint).protocol !== "http:"
)
  throw Error("ASSET_LOOPBACK_ONLY");
mkdirSync(folder, { recursive: true });
const file = path.join(folder, "state.json"),
  state =
    phase === "seed"
      ? { clock: Date.parse("2026-11-01T06:00:00Z") }
      : JSON.parse(readFileSync(file));
const pg = new PGlite(path.join(folder, "db"));
await pg.waitReady;
const driver = {
    transaction: (work) =>
      pg.transaction((c) =>
        work({ query: (sql, args = []) => c.query(sql, args) }),
      ),
  },
  store = r.createToolPersistence(driver, () => state.clock);
const model = {
  provider: "fixture-provider",
  modelId: "fixture-assets-process",
  maxOutputTokens: 4096,
  temperature: 0.2,
  contextWindowTokens: 131072,
  tokenBudgetVersion: "utf8-bytes-v1",
  price: {
    version: "fixture-price-v1",
    inputMicrosPerMillion: 1000000,
    outputMicrosPerMillion: 2000000,
  },
};
const builds = Object.values(r.engineBuilds),
  A = r.workshopConfiguration(
    model,
    100,
    builds.find((x) => !x.controlledOnly).buildId,
  ),
  B = r.workshopConfiguration(
    model,
    100,
    builds.find((x) => x.controlledOnly).buildId,
  );
assert.equal(
  r.loadCore(B.engineBuild).INTERNAL_ENGINE_IDENTITY,
  "candidate-b-v1",
);
const transport = r.createOpenAITransport({
  provider: model.provider,
  endpoint,
  fixtureOrigin: new URL(endpoint).origin,
  credential: () => "fixture-assets-process-key",
});
const q = (sql, args = []) => pg.query(sql, args),
  n = async (sql) => Number((await q(sql)).rows[0].n),
  executor = () => r.createPromptExecutor(store, () => transport);
const create = (owner, key, input) =>
    store.workshop.create(owner, {
      operation: input.operation,
      idempotencyKey: key,
      input,
    }),
  select = async (cfg) =>
    store.engines.switchProfile(cfg, await store.engines.inspect());
const assetSave = (key, text, extra = {}) => ({
  idempotencyKey: key,
  name: "持久资产 " + key,
  tags: ["controlled"],
  mode: "system",
  text,
  variables: { name: "value {{opaque}}" },
  ...extra,
});
async function reopen() {
  assert.deepEqual(
    (await store.assets.read("u1", state.manual.id, state.manual.versionId))
      .selected,
    state.manualBefore,
  );
  assert.deepEqual(
    (await store.assets.read("u1", state.derived.id)).selected,
    state.derivedBefore,
  );
  assert.deepEqual(
    await store.history.readRun("u1", "prompt-optimizer", "sample-prompt-run"),
    state.legacy,
  );
  assert.equal(
    (await store.history.detail("u1", state.source1)).run.state,
    "succeeded",
  );
}
let output;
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
    await q("UPDATE tool_principals SET expires_at=$1", [state.clock + 1e9]);
    await q("UPDATE tool_entitlements SET expires_at=$1", [state.clock + 1e9]);
    await q(
      "UPDATE tool_definitions SET configuration=$1,status='enabled',published=true WHERE id='prompt-optimizer'",
      [JSON.stringify(A)],
    );
    for (const owner of ["u1", "u2"]) {
      const run = await create(owner, "source-" + owner, {
        operation: "optimize",
        mode: "system",
        prompt: "PROCESS original {{name}}",
        variables: { name: "value {{opaque}}" },
      });
      assert.equal(
        (await executor().execute(run.id, "source-" + owner)).state,
        "succeeded",
      );
      state[owner === "u1" ? "source1" : "source2"] = run.id;
    }
    state.manual = await store.assets.create(
      "u1",
      assetSave("manual", "PROCESS original {{name}}"),
    );
    state.manualBefore = (
      await store.assets.read("u1", state.manual.id)
    ).selected;
    await store.assets.version("u1", state.manual.id, {
      ...assetSave("manual-v2", "PROCESS manual revised {{name}}"),
      baseRevision: 1,
      baseVersionId: state.manual.versionId,
    });
    state.derived = await store.assets.create(
      "u1",
      assetSave("derived", "PROCESS revised {{name}}", {
        sourceRunId: state.source1,
      }),
    );
    state.derivedBefore = (
      await store.assets.read("u1", state.derived.id)
    ).selected;
    state.old = (
      await create("u1", "old-asset-A", {
        operation: "optimize",
        mode: "system",
        prompt: state.manualBefore.text,
        variables: state.manualBefore.variables,
        assetRef: state.manualBefore.reference,
      })
    ).id;
    state.cmp = (
      await create("u2", "cmp-A", {
        operation: "compare",
        sourceRunId: state.source2,
        testInput: "PROCESS case",
        variables: { name: "value {{opaque}}" },
      })
    ).id;
    state.spec = await store.workshop.comparisonSpec("u2", state.cmp);
    state.legacy = await store.history.readRun(
      "u1",
      "prompt-optimizer",
      "sample-prompt-run",
    );
    output = {
      phase,
      engineA: A.engineBuild,
      engineB: B.engineBuild,
      assetVersion: state.manual.versionId,
      legacySchema: state.legacy.sourceSchema,
    };
  } else if (phase === "crash-after-A") {
    await r
      .createPromptExecutor(store, () => transport, {
        afterStep: async (step) => {
          assert.equal(step, "A");
          state.before = await store.execution.inspect(state.cmp);
          state.a = (
            await q(
              "SELECT * FROM tool_run_steps WHERE run_id=$1 AND step='A'",
              [state.cmp],
            )
          ).rows[0];
          await pg.syncToFs();
          writeFileSync(file, JSON.stringify(state));
          console.log(
            JSON.stringify({
              phase,
              readyForKill: true,
              checkpoint: "A_COMMITTED_B_NOT_SENT",
              deadline: state.before.execution_deadline,
            }),
          );
          setInterval(() => {}, 1000);
          await new Promise(() => {});
        },
      })
      .execute(state.cmp, "crash-A");
    throw Error("EXPECTED_KILL");
  } else if (phase === "upgrade") {
    state.clock += 16001;
    assert.equal((await select(B)).result, "SWITCHED_FIXED_PROFILE");
    assert.equal(
      await r
        .createPromptWorker(store, B, transport, "B-cannot-steal-A")
        .tick(),
      "IDLE",
    );
    await reopen();
    assert.equal(
      (await executor().execute(state.old, "drain-old-A")).state,
      "succeeded",
    );
    assert.equal(
      await r.createPromptWorker(store, A, transport, "resume-A-only-B").tick(),
      "succeeded",
    );
    const resumed = await store.execution.inspect(state.cmp);
    assert.equal(
      Number(resumed.execution_deadline),
      Number(state.before.execution_deadline),
    );
    assert(resumed.lease_epoch > state.before.lease_epoch);
    assert.deepEqual(
      (
        await q("SELECT * FROM tool_run_steps WHERE run_id=$1 AND step='A'", [
          state.cmp,
        ])
      ).rows[0],
      state.a,
    );
    assert.deepEqual(
      await store.workshop.comparisonSpec("u2", state.cmp),
      state.spec,
    );
    assert.equal(
      (await store.workshop.read("u2", state.cmp)).comparison.completed,
      true,
    );
    state.b = (
      await create("u1", "new-B", {
        operation: "optimize",
        mode: "system",
        prompt: "PROCESS original {{name}}",
        variables: { name: "value {{opaque}}" },
      })
    ).id;
    assert.equal(
      await r.createPromptWorker(store, B, transport, "new-B").tick(),
      "succeeded",
    );
    state.queuedB = (
      await create("u2", "queued-B", {
        operation: "optimize",
        mode: "system",
        prompt: "PROCESS original {{name}}",
        variables: { name: "value {{opaque}}" },
      })
    ).id;
    await reopen();
    output = {
      phase,
      actualAssetsReopened: true,
      oldQueuedA: "succeeded",
      businessComparison: "succeeded",
      aNotRepeated: true,
      deadlineUnchanged: true,
      specUnchanged: true,
      BExecutableIdentity: r.loadCore(B.engineBuild).INTERNAL_ENGINE_IDENTITY,
    };
  } else if (phase === "rollback") {
    assert.equal((await select(A)).result, "SWITCHED_FIXED_PROFILE");
    assert.equal(
      await r
        .createPromptWorker(store, A, transport, "A-cannot-steal-B")
        .tick(),
      "IDLE",
    );
    await reopen();
    state.rollback = (
      await create("u1", "rollback-A", {
        operation: "optimize",
        mode: "system",
        prompt: "PROCESS original {{name}}",
        variables: { name: "value {{opaque}}" },
      })
    ).id;
    assert.equal(
      await r.createPromptWorker(store, A, transport, "rollback-A").tick(),
      "succeeded",
    );
    assert.equal(
      await r.createPromptWorker(store, B, transport, "drain-queued-B").tick(),
      "succeeded",
    );
    await reopen();
    assert.equal(
      (await store.history.detail("u1", state.old)).versions.engineBuild,
      A.engineBuild,
    );
    assert.equal(
      (await store.history.detail("u1", state.b)).versions.engineBuild,
      B.engineBuild,
    );
    assert.equal(
      (await store.execution.inspect(state.queuedB)).snapshot.engineBuild,
      B.engineBuild,
    );
    output = {
      phase,
      actualAssetsReopened: true,
      oldAndNewHistoriesReadable: true,
      queuedBDrainedAfterRollback: true,
      totalSuccesses: await n(
        "SELECT count(*) n FROM xyz_ai_requests WHERE success_charged",
      ),
      providerSeats: await n(
        "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
      ),
      costActual: await n(
        "SELECT COALESCE(sum(cost_actual),0) n FROM xyz_ai_dispatches",
      ),
    };
  } else if (phase === "lifecycle") {
    await store.lifecycle.remove("u1", "prompt-optimizer", state.manual.id, 1);
    await assert.rejects(
      () => store.assets.read("u1", state.manual.id),
      /NOT_FOUND/,
    );
    await store.lifecycle.restore("u1", "prompt-optimizer", state.manual.id, 2);
    assert.equal(
      (await store.assets.read("u1", state.manual.id)).versions.length,
      2,
    );
    await assert.rejects(
      () => store.assets.reference("u1", state.manualBefore.reference),
      /PROMPT_REFERENCE_CHANGED/,
    );
    await assert.rejects(
      () => store.history.detail("u1", state.old),
      /NOT_FOUND/,
    );
    await store.lifecycle.remove("u1", "prompt-optimizer", state.source1, 1);
    await assert.rejects(
      () => store.assets.read("u1", state.derived.id),
      /NOT_FOUND/,
    );
    await store.lifecycle.restore("u1", "prompt-optimizer", state.source1, 2);
    await assert.rejects(
      () => store.assets.read("u1", state.derived.id),
      /NOT_FOUND/,
    );
    output = {
      phase,
      restoreDoesNotReviveOldReferences: true,
      sourceWithdrawalTransitive: true,
    };
  } else throw Error("UNKNOWN_PHASE");
  await pg.syncToFs();
  writeFileSync(file, JSON.stringify(state));
  console.log(JSON.stringify(output));
} finally {
  await pg.close();
}
