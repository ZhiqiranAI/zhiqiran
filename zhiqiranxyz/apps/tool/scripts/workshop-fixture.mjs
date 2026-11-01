// Explicit local browser rehearsal only. This preloader is never copied into production images.
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1" ||
  process.env.TOOL_WORKSHOP_REHEARSAL !== "1"
)
  throw Error("WORKSHOP_REHEARSAL_ONLY");
const endpoint = new URL(process.env.TOOL_WORKSHOP_ENDPOINT ?? "");
if (endpoint.hostname !== "127.0.0.1" || endpoint.protocol !== "http:")
  throw Error("WORKSHOP_LOOPBACK_ONLY");
const {
  createToolPersistence,
  createPromptWorker,
  createOpenAITransport,
  workshopConfiguration,
} = await import("../.output/worker/index.mjs");
const driver = await globalThis.__toolFixtureDriver();
const cfg = workshopConfiguration(
  {
    provider: "fixture-provider",
    modelId: "fixture-workshop",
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
await driver.transaction((c) =>
  c.query(
    "UPDATE tool_definitions SET configuration=$1,status='enabled',published=true WHERE id='prompt-optimizer'",
    [JSON.stringify(cfg)],
  ),
);
const store = createToolPersistence(driver);
const transport = createOpenAITransport({
  provider: cfg.provider,
  endpoint: endpoint.href,
  fixtureOrigin: endpoint.origin,
  credential: () => "fixture-workshop-key",
});
const worker = createPromptWorker(
  store,
  cfg,
  transport,
  "workshop-local-worker",
);
let ticking = false;
const timer = setInterval(async () => {
  if (ticking) return;
  ticking = true;
  try {
    await worker.tick();
  } catch (error) {
    console.error("WORKSHOP_FIXTURE_WORKER_ERROR", error.code ?? error.message);
    process.exitCode = 1;
  } finally {
    ticking = false;
  }
}, 80);
process.once("SIGTERM", () => {
  clearInterval(timer);
});

process.on("SIGUSR2", async () => {
  const { writeFileSync } = await import("node:fs");
  const summary = await driver.transaction(async (c) => {
    const runs = (
      await c.query(
        "SELECT state,count(*)::int n FROM xyz_ai_requests WHERE operation<>'sample' GROUP BY state ORDER BY state",
      )
    ).rows;
    const count = async (sql) => Number((await c.query(sql)).rows[0].n);
    return {
      runs,
      attempts: await count("SELECT count(*) n FROM xyz_ai_dispatch_attempts"),
      successes: await count(
        "SELECT count(*) n FROM xyz_ai_requests WHERE success_charged",
      ),
      providerSeats: await count(
        "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
      ),
      costReserved: await count(
        "SELECT COALESCE(sum(cost_reserved),0) n FROM xyz_ai_dispatches",
      ),
      costActual: await count(
        "SELECT COALESCE(sum(cost_actual),0) n FROM xyz_ai_dispatches",
      ),
      comparisons: (
        await c.query(
          "SELECT run_id,assembly_version,spec,spec_digest,comparison,comparison_digest FROM tool_prompt_comparisons ORDER BY created_at,run_id",
        )
      ).rows,
      sourceEdges: await count(
        "SELECT count(*) n FROM tool_resource_dependencies",
      ),
      configuration: cfg,
      realCloudCalls: 0,
      realModelCalls: 0,
    };
  });
  writeFileSync(
    process.env.TOOL_WORKSHOP_REPORT,
    JSON.stringify(summary, null, 2) + "\n",
  );
});
