import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { checkI01Assertions } from "./i01-admission.mjs";
import { digest, selectRV04Suite, validateTestReport } from "./stage-policy.mjs";

export function runRV04Formal({ app, output, admission, admissionSha256, bindings }) {
  const suite = selectRV04Suite(bindings.scope);
  if (bindings.profile !== "FORMAL" || !existsSync(path.join(app, suite.files[0])))
    throw Error("RV04_FORMAL_SUITE");
  const secretFile = process.env.LEARN_RV04_SECRETS;
  if (!secretFile || !path.isAbsolute(secretFile)) throw Error("RV04_SECRETS_REQUIRED");
  const timeout = Math.min(Date.parse(bindings.runnerStopsAt) - Date.now(), suite.timeoutMs);
  if (timeout <= 0) throw Error("RV04_WINDOW");

  mkdirSync(output, { recursive: true, mode: 0o700 });
  if (bindings.config.authCaSha256) {
    const caPath = process.env.LEARN_RV04_TEST_AUTH_CA;
    if (!caPath || !path.isAbsolute(caPath)) throw Error("RV04_TEST_AUTH_CA_PATH");
    const caBytes = readFileSync(caPath);
    if (digest(caBytes) !== bindings.config.authCaSha256) throw Error("RV04_TEST_AUTH_CA_DIGEST");
    writeFileSync(path.join(output, "test-auth-ca.pem"), caBytes, { mode: 0o600 });
  }
  const receipt = {
    version: 1, verificationId: randomUUID(), task: "L1-I02-02", stage: "I",
    releaseScope: bindings.releaseScope, profile: "FORMAL", adapterMode: "real",
    candidateSha: bindings.candidateSha, admissionSha256, runId: bindings.resources.runId,
    result: "FAIL_I_SLICE", cleanup: "EXTERNAL_READBACK_REQUIRED",
    assertions: suite.assertions, testCount: 0,
  };
  const rawReport = path.join(output, "vitest.raw.json");
  const eventsFile = path.join(output, "events.jsonl");
  try {
    const child = spawnSync(process.execPath,
      ["scripts/real-tests.mjs", "I", ...suite.files, "--outputFile=" + rawReport], {
        cwd: app, timeout, killSignal: "SIGTERM", stdio: "ignore",
        env: {
          PATH: process.env.PATH, TMPDIR: process.env.TMPDIR ?? "/tmp",
          LEARN_ADAPTER_MODE: "real", LEARN_VERIFICATION_ID: receipt.verificationId,
          LEARN_RV04_SECRETS: secretFile, LEARN_RV04_ADMISSION: admission,
          LEARN_RV04_ADMISSION_SHA256: admissionSha256, RV04_EVIDENCE_PATH: eventsFile,
          LEARN_DOCUMENT_SLICE: bindings.releaseScope,
          ...(bindings.config.authCaSha256
            ? { NODE_EXTRA_CA_CERTS: path.join(output, "test-auth-ca.pem") } : {}),
        },
      });
    if (child.error || child.status !== 0)
      throw Error(child.error?.code === "ETIMEDOUT" ? "RV04_RUNNER_TIMEOUT" : "RV04_REAL_TEST_FAILED");
    const report = JSON.parse(readFileSync(rawReport, "utf8"));
    checkI01Assertions(report, suite.assertions);
    receipt.testCount = validateTestReport(report, suite.files);
    const events = readFileSync(eventsFile);
    const phases = events.toString().trim().split("\n").map(JSON.parse)
      .filter(e => e.event === "phase");
    if (phases.map(e => e.id).join(",") !== [...suite.assertions, "RUNTIME_CLOSED"].join(",") ||
        phases.some(e => e.result !== "PASS" || e.candidateSha !== bindings.candidateSha ||
          e.admissionSha256 !== admissionSha256 || e.runId !== bindings.resources.runId))
      throw Error("RV04_FORMAL_PHASE_EVIDENCE");
    receipt.evidence = { "events.jsonl": digest(events) };
    receipt.result = "PASS_I_SLICE";
    return receipt;
  } catch (error) {
    receipt.failure = error.message;
    if (existsSync(eventsFile)) receipt.evidence = { "events.jsonl": digest(readFileSync(eventsFile)) };
    throw error;
  } finally {
    rmSync(rawReport, { force: true });
    writeFileSync(path.join(output, "receipt.json"), JSON.stringify(receipt, null, 2) + "\n", { mode: 0o600 });
  }
}
