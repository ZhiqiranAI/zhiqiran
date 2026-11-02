import { validateProduction } from "./production-policy.mjs";
import { assertToolNode } from "./runtime-policy.mjs";
import { validateEngineAdmission } from "./engine-admission-policy.mjs";
assertToolNode();
validateProduction(process.env);
// Explicit real startup only. No .env discovery, auto-DDL, seeding or probe fallback.
if (!process.env.TOOL_ENGINE_PROFILE)
  throw Error("TOOL_ENGINE_PROFILE_REQUIRED");
const { readFileSync } = await import("node:fs");
const profile = JSON.parse(
  readFileSync(process.env.TOOL_ENGINE_PROFILE, "utf8"),
);
if (
  !profile ||
  Object.keys(profile).sort().join() !== "configuration,endpoint,workerId"
)
  throw Error("INVALID_ENGINE_PROFILE");
if (
  !process.env.TOOL_MODEL_API_KEY ||
  /[\r\n]/.test(process.env.TOOL_MODEL_API_KEY)
)
  throw Error("MODEL_CREDENTIAL_REQUIRED");
if (
  (String(profile.configuration?.engineBuild).startsWith("po-controlled-b-") ||
    profile.configuration?.adapterVersion === "prompt-adapter-v2-controlled") &&
  (!process.env.TOOL_ENGINE_ADMISSION_FILE ||
    !process.env.TOOL_ENGINE_ADMISSION_SHA256)
)
  throw Error("CONTROLLED_ENGINE_NOT_REAL_ADMITTED");
const runtime = await import("../.output/worker/index.mjs");
const transport = runtime.createOpenAITransport({
  provider: profile.configuration.provider,
  endpoint: profile.endpoint,
  credential: () => process.env.TOOL_MODEL_API_KEY ?? "",
});
// Validate every fixed profile field before opening a database connection.
const qa = profile.configuration.adapterVersion === runtime.documentQaExecution;
if (qa) {
  runtime.assertQaConfiguration(profile.configuration);
  if (
    profile.configuration.provider === "qa-fixture" ||
    profile.configuration.upstreamCommit === "local"
  )
    throw Error("FIXTURE_QA_PROFILE_FORBIDDEN");
} else runtime.createRequestEngine(profile.configuration, transport);
if (runtime.engineBuilds[profile.configuration.engineBuild]?.controlledOnly) {
  validateEngineAdmission(
    readFileSync(process.env.TOOL_ENGINE_ADMISSION_FILE),
    process.env.TOOL_ENGINE_ADMISSION_SHA256,
    profile,
    runtime.engineBuilds[profile.configuration.engineBuild],
    process.env.TOOL_SOURCE_SHA,
    process.env.TOOL_RUNTIME_STAGE,
  );
}
if (!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119}$/.test(profile.workerId ?? ""))
  throw Error("INVALID_WORKER_ID");
const driver = await runtime.createPostgresDriver(process.env);
const worker = qa
  ? runtime.createDocumentQaWorker(
      runtime.createToolPersistence(driver, Date.now, {
        requireDocumentQa: true,
        documentQaWorker: true,
      }),
      profile.configuration,
      transport,
      runtime.createCourseQaResolver("real", process.env),
      profile.workerId,
    )
  : runtime.createPromptWorker(
      runtime.createToolPersistence(driver),
      profile.configuration,
      transport,
      profile.workerId,
    );
const stop = new AbortController();
const close = () => stop.abort();
process.once("SIGTERM", close);
process.once("SIGINT", close);
try {
  while (!stop.signal.aborted) {
    await worker.tick(stop.signal);
    if (!stop.signal.aborted)
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          stop.signal.removeEventListener("abort", done);
          resolve();
        };
        const timer = setTimeout(done, 1000);
        stop.signal.addEventListener("abort", done, { once: true });
      });
  }
} finally {
  process.removeListener("SIGTERM", close);
  process.removeListener("SIGINT", close);
  await driver.close();
}
