import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requiredReceipts, validateAdmission } from "../../../../../apps/learn/scripts/stage-policy.mjs";

const gate = JSON.parse(readFileSync(new URL("gate.json", import.meta.url)));
const task = "L2-I01";
const ctx = { sha: gate.sha, dirty: false, prebuild: true };
const candidate = {
  version: 1, stage: "I", task, candidateSha: gate.sha,
  environmentDigest: "synthetic-environment", configDigest: "synthetic-config", releaseScope: "first-batch",
  receipts: { "L2-G-F": { result: gate.result, sha: gate.sha, evidence: "gate.json" } },
};
assert.deepEqual(requiredReceipts("I", task), ["L2-G-F", "L1-RELEASE"]);
assert.throws(() => validateAdmission("I", task, candidate, ctx), /MISSING_ADMISSION_RECEIPT:L2-G-F/);
const onlyF = { ...candidate, receipts: { "L2-G-F": { ...candidate.receipts["L2-G-F"], result: "PASS" } } };
assert.throws(() => validateAdmission("I", task, onlyF, ctx), /MISSING_ADMISSION_RECEIPT:L1-RELEASE/);
assert.throws(() => validateAdmission("I", task, candidate, { ...ctx, sha: "0".repeat(40) }), /CANDIDATE_NOT_ADMITTED/);
console.log(JSON.stringify({
  result: "PASS_ADMISSION_REJECTIONS",
  checks: ["current FAIL rejects L2-I01", "missing L1-RELEASE rejects hypothetical F pass", "foreign candidate rejected"],
  gateResult: gate.result, realCloudCalls: 0,
}, null, 2));
