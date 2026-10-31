import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../..");
const read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  sha = (b) => createHash("sha256").update(b).digest("hex");
const gate = json("gate.json"),
  candidate = JSON.parse(readFileSync(path.resolve(here, gate.candidateFile))),
  r = json("candidate-review.json"),
  matrix = json("delivery-matrix.json"),
  atomic = json("atomic-review.json"),
  handoff = json("handoff-review.json"),
  findings = json("finding-resolutions.json"),
  source = json("source-inspection.json");
assert.equal(gate.result, "PASS");
assert.equal(gate.admission, "READY");
assert.equal(gate.reviewStatus, "COMPLETE");
assert.equal(gate.sha, candidate.sourceSha);
assert.equal(gate.sha, "039cd7331af6616e2c1eb9e3745164743489be14");
assert.equal(
  gate.candidateSha256,
  sha(readFileSync(path.resolve(here, gate.candidateFile))),
);
assert.equal(gate.candidateSourceDigest, candidate.sourceDigest);
assert.equal(
  gate.candidateEvidenceSha,
  "a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4",
);
assert.deepEqual(gate.closedFindings, ["GF-001", "GF-002", "GF-003"]);
assert.equal(gate.unresolvedBlockingFindings.length, 0);
assert.equal(findings.newBlockingFindings.length, 0);
assert.ok(findings.findings.every((f) => f.result === "CLOSED_F_REVIEWED"));
assert.equal(source.productionMaintenanceCalls, 1);
assert.equal(source.productionRecoveryCalls, 1);
assert.equal(source.productionPostgresDriverCalls, 1);
for (const ref of source.reviewedFiles)
  assert.equal(
    sha(readFileSync(path.join(root, ref.file))),
    ref.sha256,
    ref.file,
  );
assert.equal(matrix.packages.length, 8);
assert.equal(matrix.subtaskMatrix.length, 24);
assert.ok(matrix.subtaskMatrix.every((x) => x.currentDisposition === "DONE"));
for (const row of matrix.subtaskMatrix)
  for (const ref of [...row.evidence, ...row.implementation])
    assert.equal(
      sha(readFileSync(path.join(root, ref.file))),
      ref.sha256,
      ref.file,
    );
assert.equal(atomic.originalCount, 94);
assert.equal(atomic.rows.length, 94);
assert.equal(atomic.applicableScopedPass, 92);
assert.equal(atomic.partiallyApplicable, 2);
assert.equal(atomic.fullyDeferredNotPassed, 2);
assert.equal(atomic.branches, 209);
assert.equal(atomic.notClaimed94FullPass, true);
assert.equal(handoff.count, 49);
assert.equal(handoff.original41Unchanged, true);
assert.equal(handoff.additions.length, 8);
assert.equal(handoff.teachingCases, 14);
assert.ok(handoff.pending.every((p) => p.status === "NOT_RUN"));
assert.equal(r.inputs, 630);
assert.equal(r.frozenTestCount, 358);
assert.equal(r.currentTargetedTests, 33);
assert.equal(r.newFullSuiteExecuted, false);
const { validateAdmission, selectSuite } =
  await import("../../../../../apps/learn/scripts/stage-policy.mjs");
const receipt = {
  version: 1,
  task: "L1-I01",
  stage: "I",
  candidateSha: gate.sha,
  environmentDigest: "CONTROLLED_POLICY_FIXTURE_ONLY",
  configDigest: "CONTROLLED_POLICY_FIXTURE_ONLY",
  releaseScope: "L1-offline-policy-check-only",
  receipts: {
    "L1-G-F": {
      result: gate.result,
      sha: gate.sha,
      evidence: "gate.json",
      evidenceDigest: sha(read("gate.json")),
    },
  },
};
const context = {
  sha: gate.sha,
  dirty: false,
  prebuild: true,
  checkEvidence: (_id, g) =>
    g.evidence === "gate.json" &&
    g.evidenceDigest === sha(read("gate.json")) &&
    g.sha === gate.sha &&
    g.result === gate.result,
};
validateAdmission("I", "L1-I01", receipt, context);
for (const g of [
  { result: "FAIL", sha: gate.sha, evidence: "../attempt-01/gate.json" },
  {
    result: "PASS",
    sha: "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9",
    evidence: "gate.json",
  },
  { ...receipt.receipts["L1-G-F"], evidenceDigest: "forged" },
])
  assert.throws(() =>
    validateAdmission(
      "I",
      "L1-I01",
      { ...receipt, receipts: { "L1-G-F": g } },
      context,
    ),
  );
assert.throws(() =>
  validateAdmission("I", "L1-I01", receipt, { ...context, dirty: true }),
);
assert.throws(
  () =>
    validateAdmission("I", "L1-I01", receipt, { ...context, prebuild: false }),
  /MISSING_IMAGE_DIGEST/,
);
assert.throws(() => selectSuite("I", "L1-I01"), /MISSING_STAGE_ASSERTIONS/);
assert.throws(() => selectSuite("F", "L2-F09-01"), /MISSING_STAGE_ASSERTIONS/);
const old = json("../attempt-01/gate.json");
assert.equal(old.result, "FAIL");
assert.equal(old.admission, "BLOCKED");
assert.equal(old.sha, "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9");
assert.equal(candidate.gate.result, "NOT_RUN");
assert.equal(gate.otherEightGates, "NOT_RUN");
assert.equal(gate.courseGates, "NOT_RUN");
assert.equal(gate.realCloudCalls, 0);
assert.equal(gate.productionCredentialsUsed, false);
const checks = {
  result: "PASS_REVIEW_EVIDENCE_INTEGRITY_AND_GATE_POLICY",
  gate: "PASS",
  admission: "READY",
  candidateSourceSha: gate.sha,
  candidateSha256: gate.candidateSha256,
  reviewBaseSha: gate.reviewBaseSha,
  closedFindings: 3,
  packagesReviewed: 8,
  subtasksReviewed: 24,
  atomicOriginalRows: 94,
  applicableScopedPass: 92,
  fullyDeferredNotPassed: 2,
  partiallyDeferred: 2,
  pendingNotRun: 49,
  original41Preserved: true,
  teachingCasesNotRun: 14,
  currentTargetedTests: 33,
  newFullSuiteExecuted: false,
  frozenTests: 358,
  oldFailedGatePreserved: true,
  sameSourceGatePrerequisiteAcceptedOnly: true,
  wrongShaFailAndTamperedGateRejected: true,
  noRealAdmissionCreated: true,
  missingIAndFutureTaskSuitesRejected: true,
  realCloudCalls: 0,
  next: "L2-F09-01",
};
writeFileSync(
  path.join(here, "checks.json"),
  JSON.stringify(checks, null, 2) + "\n",
);
console.log(JSON.stringify(checks));
