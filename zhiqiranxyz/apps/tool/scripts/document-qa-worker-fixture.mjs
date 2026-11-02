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
    inputMicrosPerMillion: 0,
    outputMicrosPerMillion: 0,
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
  maxCost: 1,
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
    console.log(
      JSON.stringify({
        states: [await worker.tick(), await worker.tick(), await worker.tick()],
      }),
    );
  } else throw Error("UNKNOWN_DOCUMENT_QA_FIXTURE_COMMAND");
} finally {
  await db.close();
}
