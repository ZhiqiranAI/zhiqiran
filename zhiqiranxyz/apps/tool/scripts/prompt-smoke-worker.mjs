import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as runtime from "../.output/worker/index.mjs";
const require = createRequire(import.meta.url),
  { PGlite } = require("@electric-sql/pglite");
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("FIXTURE_REQUIRED");
const endpoint = new URL(process.argv[2]);
if (endpoint.hostname !== "127.0.0.1" || endpoint.protocol !== "http:")
  throw Error("LOOPBACK_ONLY");
const pg = new PGlite();
await pg.waitReady;
const model = {
  provider: "fixture-provider",
  modelId: "fixture-f1002",
  maxOutputTokens: 2048,
  temperature: 0.2,
  price: {
    version: "fixture-price-v1",
    inputMicrosPerMillion: 1000000,
    outputMicrosPerMillion: 2000000,
  },
};
const template = (id, content, type) => ({
  id,
  name: id,
  content,
  metadata: { version: "1", lastModified: 0, templateType: type },
});
const templates = {
  system: template(
    "system-v1",
    [{ role: "user", content: "{{{originalPrompt}}}" }],
    "optimize",
  ),
  user: template(
    "user-v1",
    [{ role: "user", content: "{{{originalPrompt}}}" }],
    "userOptimize",
  ),
  iterate: template(
    "iterate-v1",
    [
      {
        role: "user",
        content: "{{{lastOptimizedPrompt}}}\n{{{iterateInput}}}",
      },
    ],
    "iterate",
  ),
};
const cfg = runtime.createPromptConfiguration(model, templates, 100);
try {
  for (const path of [
    "../../../packages/ai-execution/db/001-execution.sql",
    "../db/forward/001-tool-runtime.sql",
    "../db/forward/002-control-lifecycle.sql",
    "../db/forward/003-engine-history.sql",
    "../db/forward/004-prompt-comparisons.sql",
    "../db/forward/005-prompt-assets.sql",
    "./fixture-seed.sql",
  ])
    await pg.exec(readFileSync(new URL(path, import.meta.url), "utf8"));
  await pg.exec("DELETE FROM tool_runs; DELETE FROM xyz_ai_requests;");
  await pg.query(
    "UPDATE tool_definitions SET status='enabled',configuration=$1",
    [JSON.stringify(cfg)],
  );
  const driver = {
    transaction: (work) =>
      pg.transaction((c) => work({ query: (s, a = []) => c.query(s, a) })),
  };
  const store = runtime.createToolPersistence(driver);
  let credentialReads = 0;
  const transport = runtime.createOpenAITransport({
    provider: model.provider,
    endpoint: endpoint.href,
    fixtureOrigin: endpoint.origin,
    credential: () => {
      credentialReads++;
      return "fixture-wire-key-f1002";
    },
  });
  const executor = runtime.createPromptExecutor(store, () => transport);
  const make = (input) =>
    store.runs.create("u1", "prompt-optimizer", {
      idempotencyKey: input.prompt,
      operation: input.operation,
      input,
    });
  const normal = await make({
    operation: "optimize",
    mode: "system",
    prompt: "smoke-normal",
  });
  assert.equal(
    (
      await runtime
        .createPromptWorker(store, cfg, transport, "worker-fixed-http")
        .tick()
    ).valueOf(),
    "succeeded",
  );
  const iter = await make({
    operation: "iterate",
    mode: "user",
    prompt: "smoke-iterate",
    lastPrompt: "smoke-repair",
    instruction: "fix format",
  });
  assert.equal(
    (await executor.execute(iter.id, "worker-http")).state,
    "succeeded",
  );
  const canceled = await make({
      operation: "optimize",
      mode: "system",
      prompt: "smoke-cancel",
    }),
    stop = new AbortController();
  assert.equal(
    (
      await executor.execute(canceled.id, "worker-http", stop.signal, () =>
        stop.abort(),
      )
    ).state,
    "canceled",
  );
  const test = await runtime.createRequestEngine(cfg, transport).attempt(
    { operation: "test", systemPrompt: "fixed", userPrompt: "smoke-test" },
    {
      attemptId: "probe-test-attempt",
      dispatchId: "probe-test-dispatch",
      providerKey: "probe-test-key",
    },
    new AbortController().signal,
  );
  assert.equal(test.report.quality, "valid");
  assert.deepEqual(test.report.output, { text: "受控测试回答" });
  const n = async (sql) => Number((await pg.query(sql)).rows[0].n);
  assert.equal(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts"), 4);
  assert.equal(await n("SELECT count(*) n FROM xyz_ai_dispatches"), 4);
  assert.equal(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
    2,
  );
  assert.equal(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
    1,
  );
  assert.equal(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches"), 60);
  assert.equal(
    await n("SELECT sum(cost_reserved) n FROM xyz_ai_dispatches"),
    100,
  );
  assert.equal(credentialReads, 5);
  const receipt = {
    result: "PASS_F1002_BUILT_WORKER_CONTROLLED",
    verificationId: process.env.TOOL_VERIFICATION_ID ?? "standalone",
    node: process.version,
    coreReal: true,
    transport: "actual loopback HTTP/SSE; no SDK",
    durableRuns: 3,
    successes: 2,
    attempts: 4,
    dispatches: 4,
    actualCost: 60,
    unknownCostReserved: 100,
    heldProviderSeats: 1,
    directCoreTestProbe: 1,
    directProbeIsUserRun: false,
    credentialReads,
    realCloudCalls: 0,
    realModelCalls: 0,
    runIds: [normal.id, iter.id, canceled.id],
  };
  writeFileSync(process.argv[3], JSON.stringify(receipt, null, 2) + "\n");
} finally {
  await pg.close();
}
