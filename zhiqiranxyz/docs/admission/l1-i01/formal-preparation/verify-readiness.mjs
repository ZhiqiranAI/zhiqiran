import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { requireMode, selectSuite, validateAdmission } from "../../../../apps/learn/scripts/stage-policy.mjs";

const repo = new URL("../../../../../", import.meta.url);
const packetDir = new URL("../", import.meta.url);
const read = (path, root = packetDir) => readFileSync(new URL(path, root));
const json = (path, root) => JSON.parse(read(path, root));
const sha = (data) => createHash("sha256").update(data).digest("hex");
const packet = json("authorization-request.json");
const plan = json("integration-registration-plan.json");
const draft = json("formal-preparation/oss-sts-probe-draft.json");
const scope = json("formal-preparation/resource-admission-v2.json");
const baseline = packet.candidate.sourceSha;

assert.equal(packet.actualAdmission, "BLOCKED");
assert.equal(plan.baselineCandidateSha, baseline);
assert.equal(plan.status, "PROPOSED_NOT_REGISTERED");
assert.equal(plan.cases.length, 18);
assert.equal(new Set(plan.cases.map((c) => c.id)).size, 18);
assert.ok(plan.cases.every((c) => c.status === "NOT_RUN"));
assert.equal(new Set(plan.registration.files).size, 7);
const missingFiles = plan.registration.files.filter((file) =>
  !existsSync(new URL("zhiqiranxyz/apps/learn/" + file, repo)));
assert.equal(missingFiles.length, 7);
assert.throws(() => selectSuite("I", "L1-I01"), /MISSING_STAGE_ASSERTIONS:L1-I01/);
assert.throws(() => requireMode("I", { LEARN_ADAPTER_MODE: "fixture" }), /STAGE_REQUIRES_EXPLICIT_REAL/);
assert.equal(packet.actions.length, 8);
assert.ok(packet.actions.every((a) => a.approvalStatus === "NOT_GRANTED"));
assert.ok(plan.cases.every((c) => packet.actions.some((a) => a.id === c.approval)));

const gatePath = "zhiqiranxyz/" + packet.candidate.gateFile;
const gateBytes = read(gatePath, repo);
const gate = JSON.parse(gateBytes);
assert.equal(sha(gateBytes), packet.candidate.gateSha256);
assert.equal(gate.sha, baseline);
assert.equal(gate.result, "PASS");

// Isolate a gap in the existing generic policy. These strings are synthetic
// and the policy's return value is never written as a real admission.
const entry = { result: "PASS", sha: baseline, evidence: gatePath, evidenceDigest: sha(gateBytes) };
const synthetic = {
  version: 1, task: "L1-I01", stage: "I", candidateSha: baseline,
  environmentDigest: "synthetic-environment", configDigest: "synthetic-config",
  releaseScope: "synthetic-scope", receipts: { "L1-G-F": entry },
};
assert.equal(validateAdmission("I", "L1-I01", synthetic, {
  sha: baseline, dirty: false, prebuild: true,
  checkEvidence: (id, evidence) => id === gate.id &&
    evidence.evidence === gatePath && evidence.evidenceDigest === sha(gateBytes),
}), synthetic);

const evidenceNames = [
  "developmentOwnerInitializationReceipt", "developmentDatabaseProbeReceipt",
  "localHybridHttpReceipt", "hybridRealDatabaseReceipt",
];
for (const key of evidenceNames) {
  assert.equal(sha(read(packet.attachments[key])), packet.attachments[key + "Sha256"], key);
}
const hybrid = json(packet.attachments.hybridRealDatabaseReceipt);
assert.equal(hybrid.execution.status, "PASS_DEVELOPMENT_HYBRID_HTTP_WITH_AUDIT_RETAINED");
assert.equal(hybrid.execution.postCheck, "PASS_INDEPENDENT_READ_ONLY");
assert.equal(hybrid.execution.after.sampleRows, 0);
assert.equal(hybrid.execution.after.retainedDeliveryGeneration, 6);
assert.equal(hybrid.execution.after.securityCursor, "51");
const checkout = new URL(".artifacts/learn-i01-hybrid/", repo);
assert.equal(execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: fileURLToPath(checkout), encoding: "utf8",
}).trim(), baseline);
for (const [file, hash] of Object.entries(hybrid.codeSha256)) {
  assert.equal(sha(read("zhiqiranxyz/apps/learn/" + file, checkout)), hash, file);
}

assert.equal(draft.status, "DRAFT_NOT_AUTHORIZED");
assert.equal(draft.actualResult, "NOT_RUN");
assert.equal(draft.prefix, `learn/i01/${draft.runId}/`);
assert.equal(draft.ownedPrefix, draft.prefix + "owned/");
const { fixture, cancelledPut, multipartAbort, negativeControl } = draft.objects;
const payload = Buffer.from(fixture.bodyUtf8, "utf8");
assert.equal(fixture.sizeBytes, payload.length);
assert.equal(fixture.sha256, sha(payload));
const [, start, end] = fixture.range.match(/^bytes=(\d+)-(\d+)$/);
assert.equal(payload.subarray(Number(start), Number(end) + 1).toString(), fixture.rangeBodyUtf8);
const ownedKeys = [fixture.key, cancelledPut.key, multipartAbort.key];
assert.equal(new Set(ownedKeys).size, 3);
assert.ok(ownedKeys.every((key) => key.startsWith(draft.ownedPrefix) && !key.includes("..")));
assert.ok(negativeControl.key.startsWith(draft.prefix + "deny/"));
assert.deepEqual(draft.actions["AUTH-DELETE"].allowExactKeys, ownedKeys);
assert.ok(!ownedKeys.includes(negativeControl.key));
assert.ok(Object.values(draft.actions).every((a) => a.approvalStatus === "NOT_GRANTED"));

const activeActions = ["AUTH-RDS", "AUTH-DDL", "AUTH-OSS", "AUTH-DELETE", "AUTH-STS"];
assert.equal(scope.schemaVersion, 2);
assert.ok(["BLOCKED", "READY"].includes(scope.stageAdmission));
const execution = json("formal-preparation/" + scope.formalExecutionReceiptRef);
assert.equal(execution.stageAdmission, scope.stageAdmission);
assert.equal(execution.result, scope.actualIntegration);
assert.ok(["EXECUTED_PARTIAL_NOT_PASSED", "FAIL_I", "PASS_I"].includes(execution.result));
assert.equal(execution.candidateSha, scope.candidate.formalCandidateSha);
assert.equal(execution.gateSha256, scope.candidate.formalGateSha256);
assert.equal(scope.candidate.baselineSha, baseline);
const formalCheckout = new URL(scope.candidate.formalCheckout, repo);
const formalGateBytes = read(scope.candidate.formalGate, repo);
const formalGate = JSON.parse(formalGateBytes);
assert.equal(sha(formalGateBytes), scope.candidate.formalGateSha256);
assert.equal(formalGate.sha, scope.candidate.formalCandidateSha);
assert.equal(formalGate.result, "PASS");
assert.equal(execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: fileURLToPath(formalCheckout), encoding: "utf8",
}).trim(), scope.candidate.formalCandidateSha);
assert.ok(scope.candidate.requiresAffectedFRevalidationAndSameCandidateGate);
assert.equal(scope.resources.rds.databaseName, "zhiqiranxyz");
assert.equal(scope.resources.rds.sslMode, "verify-full");
assert.equal(scope.resources.oss.bucketName, "zhiqiranxyz");
assert.equal(scope.resources.sts.provisioningOwner, scope.responsibility.operator);
assert.deepEqual(scope.removedFromIAdmission, [
  "CENTRAL_APPLICATION_AUTHENTICATION",
  "INDEPENDENT_SECURITY_ARCHIVE_AND_RESTORE",
  "LEARN_APPLICATION_DEPLOYMENT_AND_RELEASE_PIPELINE",
]);
assert.deepEqual(scope.actions.map((a) => a.id), activeActions);
assert.ok(scope.actions.every((a) =>
  a.approvalStatus === "NOT_GRANTED" && a.approvalReceiptRef === null &&
  a.authorizedStartsAt === null && a.authorizedEndsAt === null));
assert.ok(Object.keys(draft.actions).every((id) => activeActions.includes(id)));
assert.deepEqual(scope.cases[0].approvals, activeActions);
const resourceCases = plan.cases.filter((c) => activeActions.includes(c.approval));
assert.deepEqual(scope.cases.slice(1), resourceCases);
assert.ok(scope.cases.every((c) => c.status === "NOT_RUN"));
assert.deepEqual(scope.registration.assertions, scope.cases.map((c) => c.id));
assert.equal(new Set(scope.registration.assertions).size, 11);
assert.deepEqual(scope.registration.files, [...new Set(scope.cases.map((c) => c.file))]);
assert.equal(scope.registration.files.length, 4);
assert.ok(scope.registration.files.every((file) => missingFiles.includes(file)));
assert.equal(scope.registration.registrationState, "REGISTERED_CANDIDATE_BOUND");
const candidateApp = new URL("zhiqiranxyz/apps/learn/", formalCheckout);
const candidatePolicy = await import(new URL("scripts/stage-policy.mjs", candidateApp));
const suite = candidatePolicy.selectSuite("I", "L1-I01");
assert.deepEqual(suite.files, scope.registration.files);
assert.deepEqual(suite.assertions, scope.registration.assertions);
assert.ok(suite.files.every((name) => existsSync(new URL(name, candidateApp))));
assert.ok(!scope.resultContract.perCase.includes("imageManifestDigest"));
assert.deepEqual(Object.keys(execution.caseResults), suite.assertions);
for (const ref of Object.values(execution.evidence).filter((item) => typeof item === "object")) {
  assert.equal(sha(read(ref.path, repo)), ref.sha256, ref.path);
}
const admission = json(execution.evidence.admission.path, repo);
assert.equal(admission.candidateSha, execution.candidateSha);
assert.equal(admission.receipts["L1-G-F"].evidenceDigest, execution.gateSha256);
const reportRef = execution.evidence.formalRunnerReport ?? execution.evidence.databaseReport;
const formalReport = json(reportRef.path, repo);
if (!execution.evidence.formalRunnerReport) assert.equal(formalReport.success, true);
const runnerPasses = formalReport.testResults.flatMap((file) =>
  file.assertionResults.filter((item) => item.status === "passed").map((item) => item.title.split(" ")[0]));
assert.deepEqual(runnerPasses.sort(), Object.entries(execution.caseResults)
  .filter(([, state]) => state === "PASS").map(([id]) => id).sort());
assert.match(read(execution.evidence.databaseCleanup.path, repo).toString(),
  /PASS_NO_TEST_ROWS_EIGHT_NOLOGIN_BIDIRECTIONAL_ACL/);
if (execution.evidence.formalRunnerReceipt) {
  const formalReceipt = json(execution.evidence.formalRunnerReceipt.path, repo);
  assert.equal(formalReceipt.sha, execution.candidateSha);
  assert.equal(formalReceipt.task, "L1-I01");
  assert.equal(formalReceipt.stage, "I");
  assert.equal(formalReceipt.dirty, false);
  assert.equal(formalReceipt.result, execution.completeStageRunnerResult);
} else {
  assert.equal(execution.completeStageRunnerResult, "NOT_RUN");
}
if (execution.result === "PASS_I") {
  assert.equal(execution.completeStageRunnerResult, "PASS_I");
  assert.ok(execution.evidence.formalRunnerReceipt && execution.evidence.formalRunnerReport);
  assert.equal(formalReport.success, true);
  assert.equal(runnerPasses.length, suite.assertions.length);
}
if (execution.boundedReplay) {
  const replay = json(execution.evidence.boundedRunnerReport.path, repo);
  const observed = Object.fromEntries(replay.testResults.flatMap((file) =>
    file.assertionResults.map((item) => [item.title.split(" ")[0], item.status])));
  assert.equal(execution.boundedReplay.candidateSha, execution.candidateSha);
  assert.equal(execution.boundedReplay.testTimeoutMs, 30_000);
  assert.equal(replay.numTotalTests, suite.assertions.length);
  assert.deepEqual(Object.keys(observed).sort(), [...suite.assertions].sort());
  assert.deepEqual(observed, execution.boundedReplay.caseResults);
  assert.ok(Object.values(observed).every((status) => ["passed", "failed"].includes(status)));
}
if (scope.stageAdmission === "READY") {
  assert.equal(execution.result, "PASS_I");
  assert.equal(execution.cleanup.temporaryRamAttachment, "DETACHED_AUTHORIZATION_TABLE_EMPTY");
  assert.equal(execution.cleanup.oss, "PASS_TWO_OWNED_KEYS_DELETED_FOUR_KEYS_ABSENT");
  assert.deepEqual(execution.cleanup.saeRunningInstances, {
    "learn-i01-read": 0,
    learni01ossops: 0,
  });
}

console.log(JSON.stringify({
  result: "PASS_OFFLINE_PREPARATION_ONLY",
  baseline,
  priorDevelopment: {
    result: hybrid.execution.status, sampleRows: 0, retainedDeliveryGeneration: 6,
    sourceEvidenceFilesVerified: evidenceNames.length,
  },
  formalScope: {
    registeredAssertions: scope.cases.length, registeredFiles: scope.registration.files.length,
    runnerPasses: runnerPasses.length, caseResults: execution.caseResults,
    runTemplateActions: activeActions, excludedFromAdmission: scope.removedFromIAdmission,
    provisioningState: scope.resources.sts.state,
  },
  priorScope: {
    filesMissing: missingFiles.length, plannedAssertions: plan.cases.length,
    ungrantedFormalActions: packet.actions.map((a) => a.id),
    acceptsSyntheticPrebuildReceiptWithoutPerActionApproval: true,
  },
  draftScope: { prefix: draft.prefix, ownedKeys, negativeControlKey: negativeControl.key },
  realCloudCalls: 0,
  actualAdmission: execution.stageAdmission,
  actualIntegration: execution.result,
}, null, 2));
