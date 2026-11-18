import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const [gateFile, priorFile, run] = process.argv.slice(2);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const gate = read(gateFile);
const prior = read(priorFile);
assert.equal(gate.sha, sha);
assert.equal(gate.result, "PASS");
assert.equal(gate.id, "L2-G-F");
assert.notEqual(prior.sha, sha);
const load = (file) => import(pathToFileURL(path.join(root, "zhiqiranxyz/apps/tool/scripts", file)));
const { admitReal } = await load("stage-policy.mjs");
const { profileDigest, validateEngineAdmission } = await load("engine-admission-policy.mjs");
const digest = (data) => createHash("sha256").update(data).digest("hex");
const receiptGate = (id, stage) => ({ id, sha, result: stage === "I" ? gate.result : "PASS" });
const stageGate = { I: "L2-G-F", P: "L2-G-I", RELEASE: "L2-G-P" };
const otherGate = { I: "L2-G-I", P: "L2-G-F", RELEASE: "L2-G-I" };
const negatives = (row, stage) => [
  [],
  [{ ...row, id: "L1-RELEASE" }],
  [{ ...row, id: otherGate[stage] }],
  [{ ...row, result: "FAIL" }],
  [{ ...row, sha: prior.sha }],
];

for (const [stage, task] of [["I", "L2-I02"], ["P", "L2-P01"]]) {
  const selection = { stage, task, mode: "real" };
  const current = receiptGate(stageGate[stage], stage);
  const sourceDigest = "local-policy-probe";
  const check = (gates = [current], override = {}) => {
    const admission = { stage, task, sourceDigest, sha, gates };
    const bytes = Buffer.from(JSON.stringify(admission));
    return admitReal(selection, { sha, sourceDigest, admission, admissionBytes: bytes, externalAuthorization: true,
      suiteFiles: ["local-probe.test.ts"], trustedAdmissionHash: digest(bytes), ...override });
  };
  assert.deepEqual(check(), selection);
  for (const candidate of negatives(current, stage)) {
    assert.throws(() => check(candidate), { message: "STAGE_GATE_NOT_PASSED" });
  }
  assert.throws(() => check(undefined, { externalAuthorization: false }), { message: "EXTERNAL_ACTIONS_NOT_AUTHORIZED" });
  assert.throws(() => check(undefined, { trustedAdmissionHash: "bad" }), { message: "UNTRUSTED_ADMISSION_ARTIFACT" });
  assert.throws(() => check(undefined, { suiteFiles: [] }), { message: "REAL_STAGE_ASSERTIONS_NOT_IMPLEMENTED" });
}

const build = read(path.join(run, "candidate.json")).engines.registered.find((x) => x.controlledOnly);
assert.ok(build);
const profile = { configuration: { adapterVersion: "prompt-adapter-v2-controlled", engineBuild: build.buildId } };
for (const [stage, id] of Object.entries(stageGate)) {
  const current = receiptGate(id, stage);
  const check = (overrides = {}, expectedHash) => {
    const admission = { stage, sha, engineBuild: build.buildId, adapterVersion: profile.configuration.adapterVersion,
      artifactSha256: build.artifactSha256, profileDigest: profileDigest(profile), readContract: "tool-history-read-v1",
      externalActionsAuthorized: true, gates: [current], ...overrides };
    const bytes = Buffer.from(JSON.stringify(admission));
    return validateEngineAdmission(bytes, expectedHash ?? digest(bytes), profile, build, sha, stage);
  };
  assert.equal(check().stage, stage);
  for (const gates of negatives(current, stage)) {
    assert.throws(() => check({ gates }), { message: "ENGINE_ADMISSION_GATE_NOT_PASSED" });
  }
  for (const patch of [{ externalActionsAuthorized: false }, { artifactSha256: "bad" }, { profileDigest: "bad" }, { sha: prior.sha }]) {
    assert.throws(() => check(patch), { message: "STALE_OR_INCOMPLETE_ENGINE_ADMISSION" });
  }
  assert.throws(() => check({}, "bad"), { message: "UNTRUSTED_ENGINE_ADMISSION" });
}

const tool = read(path.join(run, "tool-vitest.json"));
const names = ["stage-runner.test.ts", "engine-upgrade.test.ts"];
const targeted = {};
for (const name of names) {
  const result = tool.testResults.find(({ name: file }) => file.endsWith("/" + name));
  assert.ok(result?.assertionResults.length && result.assertionResults.every((row) => row.status === "passed"));
  targeted[name] = result.assertionResults.length;
}
assert.equal(Object.values(targeted).reduce((sum, n) => sum + n, 0), 25);
assert.equal(tool.testResults.some(({ name }) => name.includes("/tests/integration/") || name.includes("/tests/performance/")), false);
console.log(JSON.stringify({ result: "PASS_LOCAL_TOOL_ADMISSION_BOUNDARY", sha,
  standalone: { I: "L2-G-F", P: "L2-G-I" }, controlledWorker: stageGate,
  acceptedOnlyMatchingL2Gate: true, wrongMissingOldOrFailedGateRejected: true,
  trustedArtifactAndAuthorizationRequired: true, unregisteredRealSuiteRejected: true,
  affectedFTestsPassed: targeted, syntheticPAndReleaseGates: true,
  realIntegration: "NOT_RUN", realCloudCalls: 0 }, null, 2));
