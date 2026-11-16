import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digest, requiredReceipts, selectSuite, validateAdmission }
  from "../../../../../apps/learn/scripts/stage-policy.mjs";

const paths = {
  "current-review": new URL("./gate.json", import.meta.url),
  "historical-review": new URL("../attempt-02/gate.json", import.meta.url),
};
const bytes = (name) => readFileSync(paths[name]);
const current = JSON.parse(bytes("current-review"));
const old = JSON.parse(bytes("historical-review"));
const task = "L2-I01";

// In-memory policy checks with placeholders. They do not create an admission receipt.
const mkReceipt = (name, gate) => ({
  version: 1,
  stage: "I",
  task,
  candidateSha: current.sha,
  environmentDigest: "local-policy-fixture",
  configDigest: "local-policy-fixture",
  releaseScope: "local-policy-fixture",
  receipts: {
    [current.id]: {
      result: gate.result, sha: gate.sha, evidence: name, evidenceDigest: digest(bytes(name)),
    },
  },
});
const context = {
  sha: current.sha,
  dirty: false,
  prebuild: true,
  checkEvidence: (id, gate) => {
    const body = bytes(gate.evidence);
    const record = JSON.parse(body);
    return gate.evidenceDigest === digest(body) &&
      record.id === id && record.result === gate.result && record.sha === gate.sha;
  },
};
const reject = (call, expected) => {
  assert.throws(call, { message: expected });
  return expected;
};

const checks = {
  currentGate: reject(() => validateAdmission("I", task, mkReceipt("current-review", current), context),
    "MISSING_ADMISSION_RECEIPT:L2-G-F"),
  historicalGate: reject(() => validateAdmission("I", task, mkReceipt("historical-review", old), context),
    "STALE_ADMISSION_RECEIPT:L2-G-F"),
  stageRequiredReceipts: requiredReceipts("I", task),
  suites: {},
};
assert.deepEqual(checks.stageRequiredReceipts, ["L2-G-F"]);
for (const name of [task, ...["01", "02", "03"].map((step) => task + "-" + step)])
  checks.suites[name] = reject(() => selectSuite("I", name), "MISSING_STAGE_ASSERTIONS:" + name);
console.log(JSON.stringify({
  result: "PASS_LOCAL_EXPECTED_REJECTIONS",
  sha: current.sha,
  gateResult: current.result,
  checks,
  actualAdmissionCreated: false,
  realCloudCalls: 0,
}, null, 2));
