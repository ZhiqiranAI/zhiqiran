import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { checkI01Assertions } from "./i01-admission.mjs";
import { digest, validateTestReport } from "./stage-policy.mjs";

export function runRV04Local({
  app,
  output,
  admission,
  admissionSha256,
  bindings,
}) {
  mkdirSync(output, { recursive: true });
  const receipt = {
    version: 1,
    task: "L1-I02-02",
    stage: "I",
    releaseScope: bindings.releaseScope,
    profile: bindings.profile,
    candidateSha: bindings.candidateSha,
    adapterMode: "fixture",
    result: "FAIL_LOCAL",
    formalResult: "NOT_RUN",
    realCloudCalls: 0,
    assertions: bindings.scope.assertions,
    admissionSha256,
  };
  const save = () =>
    writeFileSync(
      path.join(output, "receipt.json"),
      JSON.stringify(receipt, null, 2) + "\n",
    );
  const reportFile = path.join(output, "vitest.json");
  const eventFile = path.join(output, "events.jsonl");
  const { config, testFile } = bindings.scope.localRunner;
  try {
    const remaining = Date.parse(bindings.runnerStopsAt) - Date.now();
    if (remaining <= 0) throw Error("RV04_WINDOW");
    const child = spawnSync(
      process.execPath,
      [
        "--import=./scripts/fixture-guard.mjs",
        "node_modules/vitest/vitest.mjs",
        "run",
        "--config",
        config,
        "--reporter=json",
        "--outputFile=" + reportFile,
        testFile,
      ],
      {
        cwd: app,
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          TMPDIR: process.env.TMPDIR,
          LEARN_ADAPTER_MODE: "fixture",
          LEARN_LOCAL_FIXTURE: "1",
          RV04_LOCAL_ADMISSION: admission,
          RV04_LOCAL_ADMISSION_SHA256: admissionSha256,
          RV04_EVIDENCE_PATH: eventFile,
          LEARN_DOCUMENT_SLICE: bindings.releaseScope,
        },
        timeout: Math.min(remaining, 60_000),
        encoding: "utf8",
      },
    );
    writeFileSync(
      path.join(output, "test.log"),
      (child.stdout ?? "") + (child.stderr ?? ""),
    );
    if (child.error || child.status !== 0)
      throw Error("RV04_LOCAL_TEST_FAILED");
    const report = JSON.parse(readFileSync(reportFile, "utf8"));
    checkI01Assertions(report, receipt.assertions);
    receipt.testCount = validateTestReport(report, [testFile]);
    const events = readFileSync(eventFile, "utf8")
      .trim()
      .split("\n")
      .map(JSON.parse);
    const phases = events.filter((entry) => entry.event === "phase");
    if (
      phases.map((entry) => entry.id).join(",") !==
        [...receipt.assertions, "CLEANUP_LOCAL"].join(",") ||
      phases.some((entry) => entry.result !== "PASS")
    )
      throw Error("RV04_LOCAL_PHASE_EVIDENCE");
    receipt.evidence = Object.fromEntries(
      ["vitest.json", "events.jsonl", "test.log"].map((name) => [
        name,
        digest(readFileSync(path.join(output, name))),
      ]),
    );
    receipt.result = bindings.releaseScope.endsWith("RV07-CLOSED")
      ? "PASS_RV07_CLOSED_LOCAL_SYNTHETIC" : "PASS_RV04_LOCAL_SYNTHETIC";
    save();
    return receipt;
  } catch (error) {
    receipt.failure = error.message;
    save();
    throw error;
  }
}
