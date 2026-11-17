import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { i01DevelopmentScope, loadI01DevelopmentTarget } from "./i01-policy.mjs";
import { readRealAdmission } from "./real-admission.mjs";

const workspaces = {
  learn: {
    "tests/online-retirement.test.ts": ["L2I01DEV-ORIGINAL"],
    "tests/auth.test.ts": [
      "uses the actual central session/logout paths",
      "protects direct API calls; login roundtrip, logout and revocation",
    ],
    "tests/jobs.test.ts": ["fences stale leases", "rechecks source and account/delegation"],
  },
  tool: {
    "tests/framework.test.ts": ["F0901-LOGOUT"],
    "tests/worker.test.ts": [
      "F0901-WORKER independent contract worker",
      "F0901-WORKER expired/revoked/foreign owner",
      "F0901-WORKER shutdown stops new claims",
    ],
  },
};
const guard = fileURLToPath(new URL("./fixture-guard.mjs", import.meta.url));

function validateReport(report, files) {
  if (report.success !== true || report.numFailedTests || report.numTodoTests ||
      report.testResults?.length !== Object.keys(files).length)
    throw new Error("I01_DEVELOPMENT_INCOMPLETE_REPORT");
  let count = 0;
  for (const [file, prefixes] of Object.entries(files)) {
    const result = report.testResults.find(({ name }) => name.replaceAll("\\", "/").endsWith("/" + file));
    const assertions = result?.assertionResults ?? [];
    for (const prefix of prefixes) {
      const matches = assertions.filter(({ title }) => title?.startsWith(prefix));
      if (matches.length !== 1 || matches[0].status !== "passed")
        throw new Error("I01_DEVELOPMENT_ASSERTION_NOT_PASSED:" + prefix);
      count++;
    }
    if (assertions.filter(({ status }) => status === "passed").length !== prefixes.length)
      throw new Error("I01_DEVELOPMENT_UNEXPECTED_ASSERTION:" + file);
  }
  if (report.numPassedTests !== count) throw new Error("I01_DEVELOPMENT_INCOMPLETE_REPORT");
  return count;
}

export function verifyI01Development(admission, checkout, validateOnly) {
  // The development scope uses the same candidate and Gate check as I before a deployment artifact exists.
  const { receipt, root } = readRealAdmission("I", "L2-I01", admission, true, checkout);
  loadI01DevelopmentTarget(receipt, root);
  const result = {
    task: "L2-I01", stage: "I", releaseScope: i01DevelopmentScope, sha: receipt.candidateSha,
    gateDigest: receipt.receipts["L2-G-F"].evidenceDigest,
    result: "ADMISSION_VALIDATED_NOT_RUN", realIntegration: "NOT_RUN", rdsChecks: "NOT_RUN",
  };
  if (validateOnly) return result;
  const directory = mkdtempSync(path.join(tmpdir(), "learn-i01-development-"));
  try {
    const tests = {};
    for (const [workspace, files] of Object.entries(workspaces)) {
      const packageFile = new URL("../../" + workspace + "/package.json", import.meta.url);
      const cwd = path.dirname(fileURLToPath(packageFile));
      const require = createRequire(packageFile);
      const vitest = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");
      const pattern = Object.values(files).flat()
        .map((prefix) => prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
      const report = path.join(directory, workspace + ".json");
      const child = spawnSync(process.execPath, [
        "--import", guard, vitest, "run", "--config", "vitest.config.ts", "--project", "server",
        "--reporter=default", "--reporter=json", "--outputFile=" + report,
        "--testNamePattern", pattern, ...Object.keys(files),
      ], {
        cwd, stdio: "inherit", timeout: 180_000,
        env: { PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, LEARN_ADAPTER_MODE: "fixture", TOOL_ADAPTER_MODE: "fixture" },
      });
      if (child.error || child.status !== 0) throw new Error("I01_DEVELOPMENT_TEST_FAILED:" + workspace);
      tests[workspace] = validateReport(JSON.parse(readFileSync(report, "utf8")), files);
    }
    return { ...result, result: "PASS_I01_DEVELOPMENT_LOCAL", tests };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
