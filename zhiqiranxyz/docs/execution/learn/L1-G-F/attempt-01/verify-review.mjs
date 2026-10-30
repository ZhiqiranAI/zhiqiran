import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  sha = (b) => createHash("sha256").update(b).digest("hex"),
  json = (f) => JSON.parse(readFileSync(path.join(here, f))),
  gate = json("gate.json"),
  findings = json("findings.json"),
  source = json("source-inspection.json"),
  repro = json("archive-gap-reproduction.json"),
  matrix = json("delivery-matrix.json"),
  atomic = json("atomic-f-index.json"),
  handoff = json("handoff-review.json");
const { validateAdmission } =
  await import("../../../../../apps/learn/scripts/stage-policy.mjs");
assert.equal(gate.id, "L1-G-F");
assert.equal(gate.sha, "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9");
assert.equal(gate.result, "FAIL");
assert.equal(gate.admission, "BLOCKED");
assert.equal(gate.reviewStatus, "COMPLETE");
assert.equal(gate.candidateDisposition, "REJECTED_FOR_G_F");
assert.equal(findings.findings.length, 3);
assert.equal(repro.checks.length, 2);
assert.ok(
  repro.checks.every(
    (c) =>
      c.unwiredResult === "SECURITY_ARCHIVE_REQUIRED" &&
      c.transactionRolledBack &&
      c.explicitLocalInjection === "PASS" &&
      c.archivePersisted,
  ),
);
assert.equal(repro.realDatabaseCalls, 0);
assert.equal(repro.realCloudCalls, 0);
assert.equal(source.productionMaintenanceCalls, 0);
assert.equal(source.productionRecoveryCalls, 0);
assert.equal(source.productionArchiveConstructionCalls, 0);
assert.equal(matrix.packages.length, 8);
assert.equal(matrix.subtaskMatrix.length, 24);
assert.equal(atomic.rows, 94);
assert.equal(atomic.definitions.length, 94);
assert.equal(new Set(atomic.definitions.map((r) => r.assertionId)).size, 94);
assert.equal(atomic.perAtomicPassCount, null);
assert.equal(handoff.count, 41);
assert.equal(handoff.teachingCases, 14);
for (const row of matrix.subtaskMatrix)
  for (const ref of [...row.evidence, ...row.implementation])
    assert.equal(
      sha(readFileSync(path.join(root, ref.file))),
      ref.sha256,
      ref.file,
    );
for (const ref of source.reviewedSourceFiles)
  assert.equal(
    sha(readFileSync(path.join(root, ref.file))),
    ref.sha256,
    ref.file,
  );
assert.equal(
  sha(readFileSync(path.join(root, handoff.originalPendingFile))),
  handoff.originalPendingSha256,
);
assert.equal(
  JSON.parse(readFileSync(path.join(root, handoff.originalPendingFile))).filter(
    (p) => p.status !== "NOT_RUN",
  ).length,
  0,
);
const candidate = path.join(
  root,
  "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/runner",
);
const frozen = JSON.parse(
  execFileSync(
    process.execPath,
    [
      path.join(root, "zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs"),
      candidate,
    ],
    { encoding: "utf8" },
  ),
);
assert.equal(frozen.sourceSha, gate.sha);
assert.equal(frozen.sourceDigest, gate.candidateSourceDigest);
assert.equal(frozen.gate, "NOT_RUN");
assert.equal(
  sha(readFileSync(path.join(candidate, "l1-candidate.json"))),
  gate.candidateSha256,
);
const admission = {
  version: 1,
  task: "L1-I01",
  stage: "I",
  candidateSha: gate.sha,
  environmentDigest: "local-policy-only",
  configDigest: "local-policy-only",
  releaseScope: "L1",
  receipts: {
    "L1-G-F": { result: gate.result, sha: gate.sha, evidence: "gate.json" },
  },
};
assert.throws(
  () =>
    validateAdmission("I", "L1-I01", admission, {
      sha: gate.sha,
      dirty: false,
      prebuild: true,
    }),
  /MISSING_ADMISSION_RECEIPT:L1-G-F/,
);
const review = {
  result: "PASS_REVIEW_EVIDENCE_INTEGRITY_ONLY",
  gate: "FAIL",
  admission: "BLOCKED",
  sourceSha: gate.sha,
  sourceUnchanged: true,
  findings: 3,
  packagesReviewed: 8,
  subtasksReviewed: 24,
  originalL1FDefinitions: 94,
  atomicAllPassClaimed: false,
  localSqlOperationsReproduced: 2,
  explicitArchiveControls: 2,
  historicalTests: 335,
  newFullSuiteExecuted: false,
  pendingPreserved: 41,
  realTeachingNotRun: 14,
  failedGateRefusesIAdmission: true,
  realCloudCalls: 0,
  nextExecutableTask: "L1-F08-01 repair",
};
writeFileSync(
  path.join(here, "checks.json"),
  JSON.stringify(review, null, 2) + "\n",
);
console.log(JSON.stringify(review));
