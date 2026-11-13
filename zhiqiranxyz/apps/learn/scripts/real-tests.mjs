import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { requireMode } from "./stage-policy.mjs";
const stage = process.argv[2];
requireMode(stage, process.env);
if (!["I", "P"].includes(stage)) throw new Error("REAL_SUITE_STAGE_REQUIRED");
const args = process.argv.slice(3);
const files = args.filter((a) => !a.startsWith("--"));
const prefix = stage === "I" ? "tests/integration/" : "tests/performance/";
if (
  !files.length ||
  files.some((f) => !f.startsWith(prefix) || f.includes(".."))
)
  throw new Error("INVALID_REAL_SUITE");
const require = createRequire(import.meta.url);
const rv04 = process.env.LEARN_RV04_ADMISSION;
if (rv04 && (stage !== "I" || files.length !== 1 ||
    files[0] !== "tests/integration/l1-i02-02-rv04.test.ts"))
  throw Error("RV04_FORMAL_SUITE");
const env = rv04
  ? { ...Object.fromEntries([
      "PATH", "HOME", "TMPDIR", "LANG", "LEARN_RV04_ADMISSION",
      "LEARN_RV04_ADMISSION_SHA256", "LEARN_RV04_SECRETS",
      "RV04_EVIDENCE_PATH", "NODE_EXTRA_CA_CERTS", "LEARN_DOCUMENT_SLICE", "LEARN_ADAPTER_MODE", "LEARN_VERIFICATION_ID"
    ].filter(k => process.env[k] !== undefined).map(k => [k, process.env[k]])),
      // Inert defaults for the imported Web singleton. The admitted scenario
      // constructs its own Web instance and passes its verified auth configuration.
      LEARN_ORIGIN: "https://127.0.0.1:3020", LEARN_AUTH_ORIGIN: "https://127.0.0.1:3021",
      LEARN_CSRF_SECRET: randomBytes(32).toString("hex"), LEARN_FILE_PREVIEW_DISABLED: "true" }
  : process.env.LEARN_I0202_ADMISSION
  ? { ...Object.fromEntries(["PATH", "HOME", "TMPDIR", "LANG", "LEARN_I0202_ADMISSION", "LEARN_I0202_LEDGER", "LEARN_I0202_PREVIEW_DIAGNOSTICS", "LEARN_VERIFICATION_ID", "LEARN_ADAPTER_MODE"]
      .filter((key) => process.env[key] !== undefined).map((key) => [key, process.env[key]])),
      LEARN_ORIGIN: "https://127.0.0.1:3020", LEARN_AUTH_ORIGIN: "https://127.0.0.1:3021", LEARN_CSRF_SECRET: randomBytes(32).toString("hex") }
  : process.env.LEARN_I01_ADMISSION
  ? Object.fromEntries(["PATH", "HOME", "TMPDIR", "LANG", "LEARN_I01_ADMISSION",
      "LEARN_VERIFICATION_ID", "LEARN_ADAPTER_MODE"]
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]))
  : process.env;
const vitest = [
  path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs"),
  "run",
  "--config",
  "vitest.real.config.ts",
  "--reporter=json",
  ...args,
];
const options = { stdio: "inherit", env: { ...env, LEARN_VERIFICATION_STAGE: stage } };
if (rv04 || process.env.LEARN_I0202_ADMISSION) {
  const runner = spawn(process.execPath, vitest, { ...options, detached: true });
  function stop(signal) {
    try {
      // The parent verification timeout applies to Vitest and its workers.
      if (runner.pid) process.kill(-runner.pid, "SIGKILL");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
    process.exit(signal === "SIGINT" ? 130 : 143);
  }
  process.once("SIGTERM", () => stop("SIGTERM"));
  process.once("SIGINT", () => stop("SIGINT"));
  runner.once("error", () => { process.exitCode = 1; });
  runner.once("exit", (status) => { process.exitCode = status ?? 1; });
} else {
  const result = spawnSync(process.execPath, vitest, options);
  process.exit(result.status ?? 1);
}
