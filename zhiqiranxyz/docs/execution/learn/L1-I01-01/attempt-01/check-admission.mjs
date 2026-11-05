import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (file) => readFileSync(new URL(file, import.meta.url));
const baseline = JSON.parse(read("candidate-check.json"));
const gateBytes = read("../../L1-G-F/attempt-02/gate.json");
const gate = JSON.parse(gateBytes);
const root = fileURLToPath(new URL("../../../../../../", import.meta.url));
const load = async (sha) => {
  const script = execFileSync("git", ["show", sha + ":zhiqiranxyz/apps/learn/scripts/stage-policy.mjs"], { cwd: root });
  return import("data:text/javascript;base64," + script.toString("base64"));
};
const source = await load(baseline.candidateSha);
const review = await load(baseline.reviewBaseSha);
const task = "L1-I01";
const evidence = { result: gate.result, sha: gate.sha, evidence: "../../L1-G-F/attempt-02/gate.json",
  evidenceDigest: source.digest(gateBytes) };
const admission = {
  version: 1, task, stage: "I", candidateSha: gate.sha,
  environmentDigest: "synthetic-isolated-environment", configDigest: "synthetic-config", releaseScope: "L1-offline-only",
  receipts: { "L1-G-F": evidence },
};
const context = {
  sha: gate.sha, dirty: false, prebuild: true,
  checkEvidence: (id, entry) => {
    const bytes = read(entry.evidence);
    const body = JSON.parse(bytes);
    return body.id === id && body.sha === entry.sha && body.result === entry.result &&
      source.digest(bytes) === entry.evidenceDigest;
  },
};
assert.deepEqual(source.requiredReceipts("I", task), ["L1-G-F"]);
assert.equal(source.validateAdmission("I", task, admission, context), admission);
assert.throws(() => source.validateAdmission("I", task, admission, { ...context, dirty: true }), /CANDIDATE_NOT_ADMITTED/);
assert.throws(() => source.validateAdmission("I", task, { ...admission, candidateSha: baseline.reviewBaseSha },
  { ...context, sha: baseline.reviewBaseSha }), /STALE_ADMISSION_RECEIPT:L1-G-F/);
const corrupted = { ...admission, receipts: { "L1-G-F": { ...evidence, evidenceDigest: "0".repeat(64) } } };
assert.throws(() => source.validateAdmission("I", task, corrupted, context), /INVALID_ADMISSION_EVIDENCE:L1-G-F/);
assert.throws(() => source.validateAdmission("I", task, admission, { ...context, prebuild: false }), /MISSING_IMAGE_DIGEST/);
assert.throws(() => source.requireMode("I", { LEARN_ADAPTER_MODE: "fixture" }), /STAGE_REQUIRES_EXPLICIT_REAL/);
for (const policy of [source, review])
  assert.throws(() => policy.selectSuite("I", task), /MISSING_STAGE_ASSERTIONS:L1-I01/);
console.log(JSON.stringify({
  result: "PASS_LOCAL_POLICY_CHECKS",
  candidateSha: gate.sha, reviewBaseSha: baseline.reviewBaseSha,
  checks: [
    "exact candidate and Gate pass the pure synthetic prebuild prerequisite check",
    "dirty candidate rejected", "Gate reuse at review-base SHA rejected", "tampered Gate digest rejected",
    "actual run without image digest rejected", "fixture mode rejected for I",
    "original candidate I suite missing", "review-base I suite missing",
  ],
  actualAdmissionCreated: false, realCloudCalls: 0,
}, null, 2));
