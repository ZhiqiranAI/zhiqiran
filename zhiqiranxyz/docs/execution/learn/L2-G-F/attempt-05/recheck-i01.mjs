import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const app = path.join(root, "zhiqiranxyz/apps/learn");
const load = (file) => import(pathToFileURL(path.join(app, "scripts", file)));
const { digest, selectSuite, requiredReceipts } = await load("stage-policy.mjs");
const { readRealAdmission } = await load("real-admission.mjs");
const { loadI01Inputs } = await load("i01-policy.mjs");
const [run, newGate, oldGate] = process.argv.slice(2);
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const actual = json(newGate), previous = json(oldGate);
const sha = actual.sha;
assert.equal(sha, execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim());
assert.equal(actual.result, "PASS");
assert.notEqual(previous.sha, sha);
const task = "L2-I01";
const suite = selectSuite("I", task);
const steps = ["01", "02", "03"].map((step) => selectSuite("I", task + "-" + step));
assert.deepEqual(suite.files, steps.flatMap((step) => step.files));
assert.deepEqual(suite.assertions, steps.flatMap((step) => step.assertions));
assert.equal(suite.assertions.length, 7);
assert.deepEqual(requiredReceipts("I", task), ["L2-G-F"]);
assert.deepEqual(requiredReceipts("I", "L3-I01"), ["L3-G-F", "L2-RELEASE"]);
for (const { files, assertions } of steps) {
  const source = readFileSync(path.join(app, files[0]), "utf8");
  for (const assertion of assertions) assert.ok(source.includes('it("' + assertion + " "));
}

const fReport = json(path.join(run, "vitest.json"));
assert.equal(fReport.testResults.some(({ name }) => name.includes("/tests/integration/")), false);
const passed = Object.fromEntries(["i01-local.test.ts", "delivery.test.ts", "runner.test.ts"].map((file) => {
  const results = fReport.testResults.find(({ name }) => name.endsWith("/tests/" + file)).assertionResults;
  assert.ok(results.length && results.every(({ status }) => status === "passed"));
  return [file, results.length];
}));
assert.equal(Object.values(passed).reduce((sum, total) => sum + total, 0), 25);
const authorization = json(path.join(root, "zhiqiranxyz/docs/admission/l2-i01/authorization-request.json"));
assert.equal(authorization.status, "DRAFT_NOT_AUTHORIZED");
assert.equal(authorization.scopes.length, 8);
assert.ok(authorization.scopes.every(({ status }) => status === "NOT_GRANTED"));

const scratch = mkdtempSync(path.join(tmpdir(), "zhiqiran-i01-gate-check-"));
try {
  const file = path.join(scratch, "local-policy-probe.json");
  const ref = (name, bytes) => {
    writeFileSync(path.join(scratch, name), bytes);
    return { file: name, sha256: digest(bytes) };
  };
  const input = {
    version: 1, task, stage: "I", candidateSha: sha,
    environmentDigest: "synthetic-gate-check-only",
    configDigest: "synthetic-gate-check-only",
    releaseScope: "offline-review-without-authorized-target",
    receipts: {},
  };
  function check(gateFile) {
    const f = json(gateFile);
    const evidence = ref("gate.json", readFileSync(gateFile));
    input.receipts["L2-G-F"] = { result: f.result, sha: f.sha,
      evidence: evidence.file, evidenceDigest: evidence.sha256 };
    writeFileSync(file, JSON.stringify(input));
    return readRealAdmission("I", task, file, true, { sha, dirty: false });
  }
  assert.throws(() => check(oldGate), { message: "STALE_ADMISSION_RECEIPT:L2-G-F" });
  const { receipt } = check(newGate);
  assert.equal(receipt.receipts["L2-G-F"].sha, sha);
  assert.throws(() => loadI01Inputs(receipt, scratch, true), { message: "I01_MISSING_EVIDENCE_DIGEST" });
  receipt.i01Target = ref("draft-not-authorized.json", JSON.stringify(authorization));
  assert.throws(() => loadI01Inputs(receipt, scratch, true), { message: "I01_TARGET_NOT_APPROVED" });
  console.log(JSON.stringify({
    sha, result: "PASS_LOCAL_ADMISSION_BOUNDARY",
    sameShaGateEvidence: "VERIFIED",
    staleGateRejected: "STALE_ADMISSION_RECEIPT:L2-G-F",
    missingTargetRejected: "I01_MISSING_EVIDENCE_DIGEST",
    authorizationDraftRejected: "I01_TARGET_NOT_APPROVED",
    i01AssertionsRegistered: suite.assertions,
    affectedFTestsPassed: passed,
    iFilesCollectedInF: 0,
    authorizationsStillNotGranted: authorization.scopes.map(({ id }) => id),
    realAdmissionCreated: false, realIntegration: "NOT_RUN", realCloudCalls: 0,
  }, null, 2));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
