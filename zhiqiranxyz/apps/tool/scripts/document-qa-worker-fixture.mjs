if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("DOCUMENT_QA_FIXTURE_ONLY");
const runtime = await import("../.output/worker/index.mjs");
const model = {
  provider: "qa-fixture",
  modelId: "deterministic-qa",
  temperature: 0,
  maxOutputTokens: 1024,
  contextWindowTokens: 32768,
  tokenBudgetVersion: "utf8-bytes-v1",
  price: {
    version: "fixture-price-v1",
    inputMicrosPerMillion: 1000000,
    outputMicrosPerMillion: 2000000,
  },
};
const configuration = {
  engineBuild: "qa-extract-v1",
  adapterVersion: runtime.documentQaExecution,
  upstreamCommit: "local",
  templateVersion: "qa-extract-v1",
  modelConfigDigest: runtime.digest(model),
  messageAssemblyVersion: runtime.documentQaExecution,
  schemaVersion: "document-qa-result-v1",
  provider: model.provider,
  safeIdempotency: false,
  priceVersion: model.price.version,
  maxCost: 10,
  model,
};
runtime.assertQaConfiguration(configuration);
const db = await globalThis.__toolFixtureDriver();
try {
  if (process.argv[2] === "configure") {
    await db.transaction((c) =>
      c.query(
        "UPDATE tool_definitions SET configuration=$1::jsonb WHERE id='document-qa'",
        [JSON.stringify(configuration)],
      ),
    );
  } else if (process.argv[2] === "execute") {
    const origin = new URL(process.argv[3]).origin;
    const transport = runtime.createOpenAITransport({
      provider: model.provider,
      endpoint: origin + "/v1/chat/completions",
      fixtureOrigin: origin,
      credential: () => "synthetic-local-only",
    });
    const worker = runtime.createDocumentQaWorker(
      runtime.createToolPersistence(db, Date.now, {
        requireDocumentQa: true,
        documentQaWorker: true,
      }),
      configuration,
      transport,
      runtime.createCourseQaResolver("fixture", {}),
      "document-qa-fixture-worker",
    );
    const states = [await worker.tick(), await worker.tick(), await worker.tick()];
    const settled = await db.transaction(async (c) =>
      (await c.query(`
        SELECT r.id, r.state, r.success_charged, s.output, s.output_digest,
          d.cost_actual::int AS cost, d.cost_reserved::int AS reserved,
          (SELECT count(*)::int FROM xyz_ai_dispatch_attempts a WHERE a.request_id=r.id) AS attempts,
          (SELECT count(*)::int FROM xyz_ai_dispatch_attempts a WHERE a.request_id=r.id AND a.seat_held) AS seats,
          (SELECT jsonb_agg(jsonb_build_object('kind',u.kind,'amount',u.amount) ORDER BY u.receipt_key)
            FROM xyz_ai_usage_ledger u WHERE u.request_id=r.id) AS usage
        FROM xyz_ai_requests r
        JOIN tool_run_steps s ON s.run_id=r.id AND s.step='main'
        JOIN xyz_ai_dispatches d ON d.request_id=r.id
        WHERE r.operation='qa' AND r.entity_id='document-qa'
        ORDER BY r.id,d.id
      `)).rows,
    );
    console.log(JSON.stringify({ pid: process.pid, states, settled }));
  } else throw Error("UNKNOWN_DOCUMENT_QA_FIXTURE_COMMAND");
} finally {
  await db.close();
}
