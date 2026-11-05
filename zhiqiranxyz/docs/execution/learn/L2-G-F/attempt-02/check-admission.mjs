import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digest, requiredReceipts, validateAdmission } from "../../../../../apps/learn/scripts/stage-policy.mjs";

const read = (file) => readFileSync(new URL(file, import.meta.url));
const bytes = read("gate.json");
const gate = JSON.parse(bytes);
const old = JSON.parse(read("../attempt-01/gate.json"));
const task = "L2-I01";
const evidence = { result: gate.result, sha: gate.sha, evidence: "gate.json", evidenceDigest: digest(bytes) };
const candidate = {
  version: 1, stage: "I", task, candidateSha: gate.sha,
  environmentDigest: "synthetic-environment", configDigest: "synthetic-config", releaseScope: "first-batch",
  receipts: { "L2-G-F": evidence },
};
const ctx = {
  sha: gate.sha, dirty: false, prebuild: true,
  checkEvidence: (id, entry) => {
    const body = read(entry.evidence);
    const receipt = JSON.parse(body);
    return entry.evidenceDigest === digest(body) && receipt.id === id &&
      receipt.result === entry.result && receipt.sha === entry.sha;
  },
};
assert.deepEqual(requiredReceipts("I", task), ["L2-G-F", "L1-RELEASE"]);
assert.throws(() => validateAdmission("I", task, candidate, ctx), /MISSING_ADMISSION_RECEIPT:L1-RELEASE/);
const rejected = { ...candidate, receipts: { "L2-G-F": { result: old.result, sha: old.sha, evidence: "../attempt-01/gate.json" } } };
assert.throws(() => validateAdmission("I", task, rejected, ctx), /MISSING_ADMISSION_RECEIPT:L2-G-F/);
const tampered = { ...candidate, receipts: { "L2-G-F": { ...evidence, evidenceDigest: "0".repeat(64) } } };
assert.throws(() => validateAdmission("I", task, tampered, ctx), /INVALID_ADMISSION_EVIDENCE:L2-G-F/);
assert.throws(() => validateAdmission("I", task, { ...candidate, candidateSha: old.sha }, { ...ctx, sha: old.sha }),
  /STALE_ADMISSION_RECEIPT:L2-G-F/);
console.log(JSON.stringify({
  result: "PASS_ADMISSION_REJECTIONS",
  checks: ["valid new F Gate still requires actual L1-RELEASE", "old FAIL rejected", "tampered receipt rejected", "new PASS cannot admit an older SHA"],
  gateSha: gate.sha, gateResult: gate.result, actualAdmissionCreated: false, realCloudCalls: 0,
}, null, 2));
