import { it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  engineBuild,
  engineBuilds,
  loadCore,
  resolveEngine,
} from "../../../packages/prompt-optimizer-adapter/src/core.server.mjs";
import {
  configuration,
  copy,
  type PromptConfiguration,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import {
  decodeRun,
  decodePromptAsset,
  readSchemas,
} from "../../../packages/prompt-optimizer-adapter/src/history.server";
import { type Driver, type Json } from "@zhiqiranxyz/ai-execution";
import { createToolPersistence } from "../src/server/persistence.server";
import {
  createPromptExecutor,
  type FrozenTestPair,
} from "../src/server/prompt-executor.server";
import { createPromptWorker } from "../src/server/prompt-worker.server";
import {
  cfg,
  templates,
  model,
  scripted,
  events,
  prompt,
} from "./prompt-fixtures";
const buildB = Object.values(engineBuilds).find((x) => x.controlledOnly)!;
const configA = cfg();
const bt = copy(templates);
for (const t of Object.values(bt))
  t.content = [
    { role: "system", content: "CONTROLLED-CANDIDATE-B" },
    ...(t.content as Exclude<typeof t.content, string>),
  ];
const configB = configuration(model, bt, 100, false, buildB.buildId);
const pair: FrozenTestPair = {
  contract: "frozen-test-pair-v1",
  A: { operation: "test", systemPrompt: "fixed A", userPrompt: "case A" },
  B: { operation: "test", systemPrompt: "fixed B", userPrompt: "case B" },
};
let pg: PGlite,
  driver: Driver,
  store: ReturnType<typeof createToolPersistence>,
  clock: number;
const sql = async <T = Record<string, unknown>>(q: string, a: unknown[] = []) =>
  (await pg.query<T>(q, a)).rows;
const n = async (q: string, a: unknown[] = []) =>
  Number((await sql<{ n: number }>(q, a))[0].n);
const make = (key: string, owner = "u1", compare = false) =>
  store.runs.create(owner, "prompt-optimizer", {
    idempotencyKey: key,
    operation: compare ? "compare" : "optimize",
    input: (compare ? pair : { ...prompt, prompt: key }) as unknown as Json,
  });
const select = async (next: PromptConfiguration) => {
  const s = await store.engines.inspect();
  return store.engines.switchProfile(next, s);
};
const exec = (t: ReturnType<typeof scripted>, id: string) =>
  createPromptExecutor(store, () => t.transport).execute(id, "worker-upgrade");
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
  clock = Date.parse("2026-11-01T03:00:00Z");
  await pg.exec(
    "TRUNCATE tool_engine_profiles,tool_engine_switch_audit,tool_history_references,tool_delegation_grants,tool_run_events,tool_run_steps,tool_runs,tool_entitlements,tool_definitions,tool_principals,xyz_ai_usage_ledger,xyz_ai_dispatch_attempts,xyz_ai_dispatches,xyz_ai_requests,xyz_ai_policies CASCADE",
  );
  await pg.exec(
    readFileSync(
      new URL("../scripts/fixture-seed.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec("DELETE FROM tool_runs;DELETE FROM xyz_ai_requests;");
  await pg.query("UPDATE tool_principals SET expires_at=$1", [clock + 1e9]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [clock + 1e9]);
  await pg.query(
    "UPDATE tool_definitions SET status='enabled',configuration=$1",
    [JSON.stringify(configA)],
  );
  await pg.exec(
    "UPDATE tool_engine_policy SET dispatch_enabled=true,reason='INITIAL_COMPATIBLE',revision=1",
  );
  store = createToolPersistence(driver, () => clock);
});
it("F1003-CANDIDATES two fixed real core artifacts have distinct bytes, exports and request snapshots without replacing original A", () => {
  expect(buildB.artifactSha256).not.toBe(engineBuild.artifactSha256);
  expect(loadCore().INTERNAL_ENGINE_IDENTITY).toBeUndefined();
  expect(loadCore(buildB.buildId).INTERNAL_ENGINE_IDENTITY).toBe(
    "candidate-b-v1",
  );
  expect(loadCore(buildB.buildId).PromptService).not.toBe(
    loadCore().PromptService,
  );
  expect(configB.adapterVersion).not.toBe(configA.adapterVersion);
  expect(configB.templateVersion).not.toBe(configA.templateVersion);
  expect(() => resolveEngine("latest")).toThrow("ENGINE_BUILD_NOT_REGISTERED");
});
it("F1003-READERS frozen historical run/asset schemas normalize without executable engines or mutation", async () => {
  const base = path.resolve(
    "../../packages/prompt-optimizer-adapter/contracts",
  );
  const manifest = JSON.parse(
    readFileSync(path.join(base, "read-contracts.json"), "utf8"),
  );
  expect(readSchemas).toEqual(manifest.schemas);
  for (const entry of manifest.fixtures) {
    const bytes = readFileSync(path.join(base, entry.file));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(entry.sha256);
    const v = JSON.parse(bytes.toString());
    const before = JSON.stringify(v);
    if (v.schema.startsWith("tool-run")) {
      const view = decodeRun(v, "fixture-owner", "prompt-optimizer");
      expect(view.engineBuild).toBe("historical-build-no-longer-executable");
      expect(view.steps[0].output).toEqual({
        text: "historical prompt {{name}}",
      });
      expect(Object.isFrozen(view.snapshot)).toBe(true);
    } else {
      const view = await decodePromptAsset(v, {
        ownerId: "fixture-owner",
        toolId: "prompt-optimizer",
        currentSourceAccess: async () => true,
      });
      expect(view.versions[0].text).toBe("historical asset {{name}}");
      expect(Object.isFrozen(view.versions)).toBe(true);
    }
    expect(JSON.stringify(v)).toBe(before);
  }
});
it("F1003-READ-AUTH current owner/source/deletion checks and stored content digests survive compatibility reads", async () => {
  const base = path.resolve(
    "../../packages/prompt-optimizer-adapter/contracts/fixtures",
  );
  const asset = JSON.parse(
    readFileSync(path.join(base, "asset-v1.json"), "utf8"),
  );
  const ctx = {
    ownerId: "fixture-owner",
    toolId: "prompt-optimizer",
    currentSourceAccess: async () => true,
  };
  for (const a of [
    { ...asset, deleted: true },
    { ...asset, sourceRevoked: true },
    { ...asset, ownerId: "other" },
  ])
    await expect(decodePromptAsset(a, ctx)).rejects.toThrow(
      "HISTORY_NOT_FOUND",
    );
  await expect(
    decodePromptAsset(asset, {
      ...ctx,
      currentSourceAccess: async () => false,
    }),
  ).rejects.toThrow("HISTORY_NOT_FOUND");
  const run = JSON.parse(readFileSync(path.join(base, "run-v1.json"), "utf8"));
  run.steps[0].output.text = "tampered";
  expect(() => decodeRun(run, "fixture-owner", "prompt-optimizer")).toThrow(
    "HISTORICAL_OUTPUT_DIGEST_MISMATCH",
  );
  expect(() =>
    decodeRun(
      { ...run, schema: "tool-run-v99" },
      "fixture-owner",
      "prompt-optimizer",
    ),
  ).toThrow("HISTORY_SCHEMA_UNSUPPORTED");
});
it("F1003-QUEUED switching creation keeps old queued A eligible only for the old build and adapter", async () => {
  const old = await make("old-A"),
    original = await store.execution.inspect(old.id);
  await select(configB);
  const t = scripted([events()]),
    b = createPromptWorker(store, configB, t.transport, "worker-B");
  expect(await b.tick()).toBe("IDLE");
  await expect(
    store.execution.claim(
      old.id,
      "wrong-adapter",
      configA.engineBuild,
      configB.adapterVersion,
    ),
  ).rejects.toThrow("ADAPTER_MISMATCH");
  expect((await store.execution.inspect(old.id)).state).toBe("queued");
  expect(
    await createPromptWorker(store, configA, t.transport, "worker-A").tick(),
  ).toBe("succeeded");
  const actual = await store.execution.inspect(old.id);
  expect(actual.snapshot).toEqual(original.snapshot);
  expect(actual.queue_deadline).toBe(original.queue_deadline);
  expect(t.calls).toHaveLength(1);
});
it("F1003-PARTIAL restart resumes B under original profile/deadline and never reruns committed A", async () => {
  const run = await make("partial", "u1", true),
    t = scripted([events("answer A"), events("answer B")]);
  let count = 0;
  const crashing = createPromptExecutor(store, () => t.transport, {
    afterStep: async (step) => {
      if (step === "A") {
        count++;
        throw Error("fixture-process-interruption");
      }
    },
  });
  await expect(crashing.execute(run.id, "old-worker")).rejects.toThrow(
    "fixture-process-interruption",
  );
  const before = await store.execution.inspect(run.id);
  const a = (
    await sql<{ output_digest: string; dispatch_id: string }>(
      "SELECT output_digest,dispatch_id FROM tool_run_steps WHERE run_id=$1 AND step='A'",
      [run.id],
    )
  )[0];
  clock += 16001;
  await select(configB);
  expect(
    await createPromptWorker(store, configB, t.transport, "new-B").tick(),
  ).toBe("IDLE");
  expect(
    await createPromptWorker(store, configA, t.transport, "restarted-A").tick(),
  ).toBe("succeeded");
  const after = await store.execution.inspect(run.id);
  expect(after.execution_deadline).toBe(before.execution_deadline);
  expect(after.lease_epoch).toBe(before.lease_epoch + 1);
  expect(t.calls).toHaveLength(2);
  expect(t.calls[1].messages.at(-1)?.content).toBe("case B");
  expect(count).toBe(1);
  expect(
    (
      await sql(
        "SELECT output_digest,dispatch_id FROM tool_run_steps WHERE run_id=$1 AND step='A'",
        [run.id],
      )
    )[0],
  ).toEqual(a);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
  ).toBe(1);
});
it("F1003-ROLLBACK new A requests and queued B coexist after rollback without replacing history or replaying work", async () => {
  await select(configB);
  const queued = await make("queued-B", "u1"),
    frozen = await store.execution.inspect(queued.id);
  await select(configA);
  const t = scripted([events(), events()]);
  expect(
    await createPromptWorker(store, configA, t.transport, "rollback-A").tick(),
  ).toBe("IDLE");
  const newer = await make("new-A", "u2");
  expect(
    await createPromptWorker(store, configA, t.transport, "rollback-A").tick(),
  ).toBe("succeeded");
  expect(
    await createPromptWorker(store, configB, t.transport, "draining-B").tick(),
  ).toBe("succeeded");
  expect((await store.execution.inspect(queued.id)).snapshot).toEqual(
    frozen.snapshot,
  );
  expect((await store.execution.inspect(queued.id)).queue_deadline).toBe(
    frozen.queue_deadline,
  );
  expect(
    (await store.history.readRun("u1", "prompt-optimizer", queued.id))
      .engineBuild,
  ).toBe(buildB.buildId);
  expect(
    (await store.history.readRun("u2", "prompt-optimizer", newer.id))
      .engineBuild,
  ).toBe(engineBuild.buildId);
});
it("F1003-CAS snapshot creation races and stale switches cannot enqueue the wrong active profile or change an idempotent old run", async () => {
  const old = await make("replay"),
    oldRow = await store.execution.inspect(old.id);
  const before = await store.engines.inspect();
  await select(configB);
  await expect(store.engines.switchProfile(configA, before)).rejects.toThrow(
    "ENGINE_CONTROL_REVISION_CONFLICT",
  );
  expect((await make("replay")).id).toBe(old.id);
  expect((await store.execution.inspect(old.id)).snapshot).toEqual(
    oldRow.snapshot,
  );
  await expect(
    store.execution.create({
      ownerId: "u2",
      category: "tool",
      entityId: "prompt-optimizer",
      operation: "optimize",
      idempotencyKey: "stale-create",
      input: prompt as unknown as Json,
      snapshot: configA as unknown as Json,
    }),
  ).rejects.toThrow("ENGINE_CONFIGURATION_CHANGED");
  expect(await n("SELECT count(*) n FROM xyz_ai_requests")).toBe(1);
});
it("F1003-HALT unreadable history blocks upgrade and rollback and commits a dispatch pause without rewriting data", async () => {
  const run = await make("future-schema");
  await pg.query("UPDATE tool_runs SET read_schema=$2 WHERE id=$1", [
    run.id,
    "tool-run-v99",
  ]);
  const before = await store.execution.inspect(run.id);
  expect((await select(configB)).result).toBe("BLOCKED_UNREADABLE_HISTORY");
  expect((await store.engines.inspect()).dispatchEnabled).toBe(false);
  await expect(
    store.execution.claim(
      run.id,
      "worker-A",
      configA.engineBuild,
      configA.adapterVersion,
    ),
  ).rejects.toThrow("ENGINE_DISPATCH_PAUSED");
  await expect(make("new-during-pause", "u2")).rejects.toThrow(
    "ENGINE_DISPATCH_PAUSED",
  );
  await expect(
    store.history.readRun("u1", "prompt-optimizer", run.id),
  ).rejects.toThrow("HISTORY_SCHEMA_UNSUPPORTED");
  expect((await select(configA)).result).toBe("BLOCKED_UNREADABLE_HISTORY");
  expect((await store.execution.inspect(run.id)).snapshot).toEqual(
    before.snapshot,
  );
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(0);
  expect(
    (await store.runs.cancel("u1", "prompt-optimizer", run.id)).state,
  ).toBe("canceled");
});
it("F1003-RETENTION unresolved provider execution blocks retirement while historical readers remain after execution retirement", async () => {
  const t = scripted([events(undefined, { end: false })]),
    run = await make("unknown");
  expect((await exec(t, run.id)).state).toBe("uncertain");
  await select(configB);
  expect(await store.engines.retireExecution(configA)).toMatchObject({
    result: "BLOCKED_EXECUTION_STILL_REQUIRED",
    providerSeats: 1,
    activeRequests: 0,
  });
  const id = (
    await sql<{ id: string }>("SELECT id FROM xyz_ai_dispatch_attempts")
  )[0].id;
  await store.execution.reconcile(id, {
    completion: "canceled",
    receiptId: "fixture-ended",
    providerOperationId: "fixture-ended-op",
    cost: 20,
  });
  expect((await store.engines.retireExecution(configA)).result).toBe(
    "EXECUTION_RETIRED_READERS_RETAINED",
  );
  expect(
    (await store.history.readRun("u1", "prompt-optimizer", run.id)).state,
  ).toBe("uncertain");
  expect(await store.engines.readerRetirementPlan("tool-run-v1")).toMatchObject(
    { result: "READER_RETAINED", storedHistory: 1, readerRemoved: false },
  );
  await expect(select(configA)).rejects.toThrow("ENGINE_EXECUTABLE_RETIRED");
  await store.engines.restoreExecution(configA);
  expect((await select(configA)).result).toBe("SWITCHED_FIXED_PROFILE");
});
it("F1003-BACKUPS execution drain alone cannot retire asset/history readers and unknown external references fail closed", async () => {
  await store.engines.retainReference({
    id: "backup-old",
    schema: "prompt-asset-v0",
    kind: "backup",
    retainUntil: clock + 100,
  });
  expect(
    await store.engines.readerRetirementPlan("prompt-asset-v0"),
  ).toMatchObject({
    result: "READER_RETAINED",
    retainedReferences: 1,
    externalComplete: false,
  });
  await expect(
    store.engines.releaseExpiredReference("backup-old"),
  ).rejects.toThrow("HISTORY_REFERENCE_STILL_RETAINED");
  clock += 101;
  await store.engines.releaseExpiredReference("backup-old");
  expect(
    (await store.engines.readerRetirementPlan("prompt-asset-v0")).result,
  ).toBe("READER_RETAINED");
  const withAuthority = createToolPersistence(driver, () => clock, {
    readerReferences: async () => ({ complete: true, references: 0 }),
  });
  expect(
    await withAuthority.engines.readerRetirementPlan("prompt-asset-v0"),
  ).toMatchObject({
    result: "ELIGIBLE_FOR_REVIEWED_READER_REMOVAL",
    readerRemoved: false,
  });
});
it("F1003-DEADLINES queue expiry and partial A/B execution expiry remain original across switches and recovery", async () => {
  const run = await make("expires", "u1", true),
    t = scripted([events("answer A")]);
  await expect(
    createPromptExecutor(store, () => t.transport, {
      afterStep: async () => {
        throw Error("stop-after-A");
      },
    }).execute(run.id, "worker-old"),
  ).rejects.toThrow("stop-after-A");
  const before = await store.execution.inspect(run.id);
  clock += 120001;
  await select(configB);
  await store.execution.sweep();
  expect(
    await createPromptWorker(store, configA, t.transport, "old-restart").tick(),
  ).toBe("IDLE");
  const after = await store.execution.inspect(run.id);
  expect(after.state).toBe("timed_out");
  expect(after.execution_deadline).toBe(before.execution_deadline);
  expect(t.calls).toHaveLength(1);
  expect(
    (await store.history.readRun("u1", "prompt-optimizer", run.id)).partial,
  ).toBe(true);
});
it("F1003-INTEGRITY frozen inputs and successful A output digest cannot be silently changed for a restarted worker", async () => {
  const run = await make("tampered");
  await pg.query("UPDATE tool_runs SET input=$2 WHERE id=$1", [
    run.id,
    JSON.stringify({ ...prompt, prompt: "changed" }),
  ]);
  const t = scripted([]);
  expect((await exec(t, run.id)).state).toBe("failed");
  expect(t.calls).toHaveLength(0);
  const pairRun = await make("partial-tamper", "u2", true);
  const stream = scripted([events("A")]);
  await expect(
    createPromptExecutor(store, () => stream.transport, {
      afterStep: async () => {
        throw Error("stop");
      },
    }).execute(pairRun.id, "w"),
  ).rejects.toThrow("stop");
  await pg.query(
    "UPDATE tool_run_steps SET output=$2 WHERE run_id=$1 AND step='A'",
    [pairRun.id, JSON.stringify({ text: "changed" })],
  );
  clock += 16001;
  expect((await exec(stream, pairRun.id)).error_code).toBe(
    "STORED_STEP_INTEGRITY",
  );
  expect(stream.calls).toHaveLength(1);
});
it("F1003-REAL-GUARD the controlled B binary cannot become a real provider worker by changing its profile file", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "xyz-controlled-b-"));
  const file = path.join(dir, "profile.json");
  writeFileSync(
    file,
    JSON.stringify({
      workerId: "fake-real-worker",
      configuration: configB,
      endpoint: "https://provider.invalid/v1/chat/completions",
    }),
  );
  try {
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        path.resolve("scripts/fixture-guard.mjs"),
        "scripts/production-worker.mjs",
      ],
      {
        env: {
          PATH: process.env.PATH,
          TOOL_ADAPTER_MODE: "real",
          TOOL_ENGINE_PROFILE: file,
          TOOL_MODEL_API_KEY: "fake-noncredential",
          TOOL_ORIGIN: "https://tools.example.test",
          TOOL_AUTH_ORIGIN: "https://auth.example.test",
          TOOL_CSRF_SECRET: "a".repeat(40),
          TOOL_DELEGATION_SECRET: "b".repeat(40),
          TOOL_DATABASE_URL: "postgres://fixture:fixture@db.invalid/app",
        },
        encoding: "utf8",
      },
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("CONTROLLED_ENGINE_NOT_REAL_ADMITTED");
    expect(result.stderr).not.toContain("TOOL_FIXTURE_NETWORK_DENIED");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it("F1003-CORRUPT-KNOWN-SCHEMA a recognized schema with damaged output still pauses switching and preserves the original version", async () => {
  const t = scripted([events()]),
    run = await make("known-schema");
  expect((await exec(t, run.id)).state).toBe("succeeded");
  await pg.query("UPDATE tool_run_steps SET output=$2 WHERE run_id=$1", [
    run.id,
    JSON.stringify({ text: "damaged" }),
  ]);
  const result = await select(configB);
  expect(result.result).toBe("BLOCKED_UNREADABLE_HISTORY");
  expect(result.issues).toContain("UNREADABLE_RUN:" + run.id);
  expect((await store.engines.inspect()).configuration.engineBuild).toBe(
    engineBuild.buildId,
  );
});
it("F1003-COMPATIBILITY-RESUME an expired explicitly released backup reference can unblock switching without deleting user history", async () => {
  await store.engines.retainReference({
    id: "future-backup",
    schema: "unregistered-reader",
    kind: "backup",
    retainUntil: clock + 100,
  });
  expect((await select(configB)).result).toBe("BLOCKED_UNREADABLE_HISTORY");
  clock += 101;
  await store.engines.releaseExpiredReference("future-backup");
  expect((await select(configB)).result).toBe("SWITCHED_FIXED_PROFILE");
  expect((await store.engines.inspect()).dispatchEnabled).toBe(true);
  expect(await n("SELECT count(*) n FROM tool_history_references")).toBe(1);
});
it("F1003-FORWARD repeatable additive SQL retains legacy read identity and does not clear a compatibility pause", async () => {
  const legacy = new PGlite();
  await legacy.waitReady;
  try {
    for (const f of [
      "../../../packages/ai-execution/db/001-execution.sql",
      "../db/forward/001-tool-runtime.sql",
      "../scripts/fixture-seed.sql",
      "../db/forward/002-control-lifecycle.sql",
    ])
      await legacy.exec(readFileSync(new URL(f, import.meta.url), "utf8"));
    const before = (
      await legacy.query("SELECT id,input,label FROM tool_runs ORDER BY id")
    ).rows;
    const change = readFileSync(
      new URL("../db/forward/003-engine-history.sql", import.meta.url),
      "utf8",
    );
    await legacy.exec(change);
    await legacy.exec(
      "UPDATE tool_engine_policy SET dispatch_enabled=false,reason='KEEP_PAUSED'",
    );
    await legacy.exec(change);
    expect(
      (await legacy.query("SELECT id,input,label FROM tool_runs ORDER BY id"))
        .rows,
    ).toEqual(before);
    expect(
      (await legacy.query("SELECT DISTINCT read_schema FROM tool_runs")).rows,
    ).toEqual([{ read_schema: "tool-run-v0" }]);
    expect(
      (
        await legacy.query(
          "SELECT dispatch_enabled,reason FROM tool_engine_policy",
        )
      ).rows,
    ).toEqual([{ dispatch_enabled: false, reason: "KEEP_PAUSED" }]);
  } finally {
    await legacy.close();
  }
});
it("F1003-ADMISSION real controlled-candidate execution needs exact profile/source/artifact, trusted approval bytes and stage gates", async () => {
  const policy = await import(
    new URL("../scripts/engine-admission-policy.mjs", import.meta.url).href
  );
  const profile = {
      workerId: "candidate-B",
      configuration: configB,
      endpoint: "https://provider.invalid/v1/chat/completions",
    },
    sha = "a".repeat(40);
  const binding = {
    sha,
    engineBuild: buildB.buildId,
    adapterVersion: configB.adapterVersion,
    artifactSha256: buildB.artifactSha256,
    profileDigest: policy.profileDigest(profile),
    readContract: "tool-history-read-v1",
    externalActionsAuthorized: true,
  };
  for (const [stage, gateId, otherGate] of [
    ["I", "L2-G-F", "L2-G-I"],
    ["P", "L2-G-I", "L2-G-P"],
    ["RELEASE", "L2-G-P", "L2-G-F"],
  ]) {
    const gate = { id: gateId, result: "PASS", sha };
    const admission = { ...binding, stage, gates: [gate] };
    const verify = (patch: Partial<typeof admission> = {}, approvedHash?: string) => {
      const bytes = Buffer.from(JSON.stringify({ ...admission, ...patch }));
      const trusted = approvedHash ?? createHash("sha256").update(bytes).digest("hex");
      return policy.validateEngineAdmission(bytes, trusted, profile, buildB, sha, stage);
    };
    expect(verify()).toMatchObject({ stage, sha, engineBuild: buildB.buildId });
    for (const gates of [
      [],
      [{ ...gate, id: otherGate }],
      [{ ...gate, id: "L1-RELEASE" }],
      [{ ...gate, result: "FAIL" }],
      [{ ...gate, sha: "b".repeat(40) }],
    ]) {
      expect(() => verify({ gates })).toThrow("ENGINE_ADMISSION_GATE_NOT_PASSED");
    }
    for (const patch of [
      { stage: "F" },
      { sha: "c".repeat(40) },
      { engineBuild: "wrong-build" },
      { adapterVersion: "wrong-adapter" },
      { artifactSha256: "bad" },
      { profileDigest: "bad" },
      { readContract: "wrong-contract" },
      { externalActionsAuthorized: false },
    ]) {
      expect(() => verify(patch)).toThrow("STALE_OR_INCOMPLETE_ENGINE_ADMISSION");
    }
    expect(() => verify({}, "bad")).toThrow("UNTRUSTED_ENGINE_ADMISSION");
  }
});
it("F1003-RUNNER package selection includes all three nonempty slices and requires source-bound F10-02 without new Gate authorization", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  for (const task of ["L2-F10", "L2-F10-03"])
    expect(policy.parseArguments(["F", "--task", task]).mode).toBe("fixture");
  expect(policy.selectedSubtasks("L2-F10")).toEqual([
    "L2-F10-01",
    "L2-F10-02",
    "L2-F10-03",
  ]);
  const registry = JSON.parse(
      readFileSync("acceptance/prerequisites.json", "utf8"),
    ),
    read = (f: string) => readFileSync(path.resolve("../..", f));
  expect(
    policy.assertPrerequisites(registry, read, () => true, "L2-F10"),
  ).toEqual(["L1-G-F", "L2-F09", "L2-F10-01", "L2-F10-02"]);
  expect(() =>
    policy.assertPrerequisites(
      {
        items: registry.items.filter(
          (x: { task: string }) => x.task !== "L2-F10-02",
        ),
      },
      read,
      () => true,
      "L2-F10-03",
    ),
  ).toThrow("MISSING_PREDECESSOR");
  expect(() => policy.parseArguments(["F", "--task", "L2-F11-04"])).toThrow();
});
it("F1003-UPGRADE-RECORD controlled adoption, fixed patches, independent third-party licenses and I/P handoff are explicit", () => {
  const record = JSON.parse(
    readFileSync(
      "../../packages/prompt-optimizer-adapter/contracts/upgrade-record.json",
      "utf8",
    ),
  );
  expect(record.from.engineBuild).toBe(engineBuild.buildId);
  expect(record.to.engineBuild).toBe(buildB.buildId);
  expect(record.from.upstreamSha).toBe(record.to.upstreamSha);
  expect(record.from.artifactSha256).not.toBe(record.to.artifactSha256);
  expect(record.dependencies.lockChanged).toBe(false);
  expect(record.gate).toBe("NOT_RUN");
  expect(record.to.artifactSha256).toBe(buildB.artifactSha256);
  expect(
    createHash("sha256")
      .update(
        readFileSync(
          "../../packages/prompt-optimizer-adapter/releases/candidate-b/THIRD_PARTY_NOTICES.json",
        ),
      )
      .digest("hex"),
  ).toBe(engineBuild.noticesSha256);
  for (const patch of record.adopted[0].patches)
    expect(
      createHash("sha256")
        .update(readFileSync("../../vendor/prompt-optimizer/" + patch.file))
        .digest("hex"),
    ).toBe(patch.sha256);
});
