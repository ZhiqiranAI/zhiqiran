import { validateProduction } from "./production-policy.mjs";
import { assertToolNode } from "./runtime-policy.mjs";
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
const runtime = await import("../.output/worker/index.mjs");
const transport = runtime.createOpenAITransport({
  provider: profile.configuration.provider,
  endpoint: profile.endpoint,
  credential: () => process.env.TOOL_MODEL_API_KEY ?? "",
});
// Validate every fixed profile field before opening a database connection.
runtime.createRequestEngine(profile.configuration, transport);
if (!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119}$/.test(profile.workerId ?? ""))
  throw Error("INVALID_WORKER_ID");
const driver = await runtime.createPostgresDriver(process.env);
const worker = runtime.createPromptWorker(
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
