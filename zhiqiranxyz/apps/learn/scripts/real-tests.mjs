import { spawnSync } from "node:child_process";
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
const result = spawnSync(
  process.execPath,
  [
    path.join(
      path.dirname(require.resolve("vitest/package.json")),
      "vitest.mjs",
    ),
    "run",
    "--config",
    "vitest.real.config.ts",
    "--reporter=json",
    ...args,
  ],
  {
    stdio: "inherit",
    env: { ...process.env, LEARN_VERIFICATION_STAGE: stage },
  },
);
process.exit(result.status ?? 1);
