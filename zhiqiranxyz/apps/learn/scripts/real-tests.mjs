import { groups } from "./online-stage-groups.mjs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { requireMode, selectSuite, validateTestReport } from "./stage-policy.mjs";
import { validateProduction } from "./production-policy.mjs";
import { readRealAdmission } from "./real-admission.mjs";
import { isL2I01, loadI01Inputs, validateI01Runtime } from "./i01-policy.mjs";

const [stage, task, admission, output, ...extra] = process.argv.slice(2);
if (!["I", "P", "RELEASE"].includes(stage)) throw new Error("REAL_SUITE_STAGE_REQUIRED");
requireMode(stage, process.env, task);
if (!task || !admission || !output || extra.length) throw new Error("INVALID_REAL_SUITE");
const suite = selectSuite(stage, task);
const { receipt, root } = readRealAdmission(stage, task, admission);
if (stage === "I" && isL2I01(task)) {
  const { target } = loadI01Inputs(receipt, root);
  validateI01Runtime(target, process.env);
} else if (!groups[task]) validateProduction(process.env);
const require = createRequire(import.meta.url);
const result = spawnSync(process.execPath, [
  path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs"),
  "run", "--config", "vitest.real.config.ts", "--reporter=json",
  ...suite.files, "--outputFile=" + path.resolve(output),
], {
  stdio: "inherit",
  env: {
    ...process.env,
    LEARN_VERIFICATION_STAGE: stage,
    LEARN_REAL_TEST_TASK: task,
    LEARN_REAL_TEST_ADMISSION_FILE: path.resolve(admission),
  },
});
if (result.status !== 0) process.exit(result.status ?? 1);
validateTestReport(JSON.parse(readFileSync(output, "utf8")), suite.files, suite.assertions);
