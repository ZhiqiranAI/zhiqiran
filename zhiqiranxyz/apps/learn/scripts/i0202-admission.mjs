import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";

export const taskI0202 = "L1-I02-02";
const packet = new URL("../acceptance/i0202/", import.meta.url);
const bytes = (name) => readFileSync(new URL(name, packet));
const digest = (value) => createHash("sha256").update(value).digest("hex");
export const scopeI0202 = JSON.parse(bytes("scope.json"));
export const assertionsI0202 = Object.freeze({
  A: ["L1I0202-PRE", "L1I0202-RV01", "L1I0202-RV02", "L1I0202-RV07"],
  B: ["L1I0202-PRE", "L1I0202-RV03", "L1I0202-RV04", "L1I0202-RV05"],
  C: ["L1I0202-PRE", "L1I0202-RV08", "L1I0202-RV06", "L1I0202-RV09"],
});
const previousDigest = "695fe3bfbc16c947585c543f2225e0607c3b735c764fd40ef03340f40b89bde7";
const previousRunnerDigest = "be12f8c20cd76d422b0a0057ff482eb630ade01af0c01b6eca5b4077403e5ef6";

export function checkI0202Window(m, now = Date.now()) {
  const start = Date.parse(m.startsAt), end = Date.parse(m.endsAt), stop = Date.parse(m.runnerStopsAt);
  assert.ok(start <= now && now < stop && stop <= end - 20 * 60_000 && end - start <= 60 * 60_000, "I0202_WINDOW");
  return stop;
}

export function readI0202({ admission, sha, env, verifyFrozen, isAncestor, now = Date.now() }) {
  assert.ok(env.LEARN_ADAPTER_MODE === "real" && !env.LEARN_LOCAL_FIXTURE, "I0202_MODE");
  const file = (name) => path.resolve(path.dirname(admission), name);
  const json = (name, hash) => {
    const contents = readFileSync(file(name));
    assert.equal(digest(contents), hash, "I0202_DIGEST");
    return JSON.parse(contents);
  };
  const receipt = JSON.parse(readFileSync(admission, "utf8"));
  assert.ok(receipt.version === 1 && receipt.task === taskI0202 && receipt.stage === "I" && receipt.candidateSha === sha, "I0202_SHA");
  assert.ok(isAncestor(scopeI0202.referenceCandidateSha, sha), "I0202_BASELINE");
  const m = json(receipt.i0202.manifest, receipt.configDigest);
  const batch = scopeI0202.batches.find((b) => b.batch === m.batch);
  assert.ok(batch && m.candidateSha === sha && receipt.releaseScope === `${taskI0202}/${batch.batch}`, "I0202_BATCH");
  const scopeSha256 = digest(bytes("scope.json"));
  const plan = JSON.parse(bytes("plan.json"));
  for (const [name, hash] of Object.entries(plan.files))
    assert.equal(digest(bytes(name)), hash, "I0202_PLAN_FILE");
  assert.equal(m.planSha256, digest(bytes("plan.json")), "I0202_PLAN");
  assert.equal(receipt.environmentDigest, digest(JSON.stringify({ scopeSha256, batch: m.batch })), "I0202_ENVIRONMENT");
  checkI0202Window(m, now);
  assert.deepEqual(json(m.approval, m.approvalSha256), {
    result: "APPROVED", task: taskI0202, candidateSha: sha, batch: m.batch,
    startsAt: m.startsAt, endsAt: m.endsAt, runnerStopsAt: m.runnerStopsAt,
    planSha256: m.planSha256, scopeSha256, actions: scopeI0202.approvalActions,
  }, "I0202_APPROVAL");
  const pre = json(m.preflight, m.preflightSha256);
  assert.deepEqual(pre, { batch: m.batch, result: "PASS_APPROVED_SCOPE_READONLY",
    database: batch.database, bucket: scopeI0202.bucket, versioning: "DISABLED", initialAbsent: batch.keys }, "I0202_PREFLIGHT_RECEIPT");
  const prev = json(m.previous, previousDigest);
  const old = json(m.previousRunner, previousRunnerDigest);
  assert.ok(prev.task === "L1-I02-01" && prev.candidateSha === scopeI0202.referenceCandidateSha && prev.taskStatus === "DONE" && prev.stages.A4 === "PASS_I" && prev.stages.A5 === "PASS" &&
    old.task === "L1-I02-01" && old.sha === prev.candidateSha && old.result === "PASS_I" && old.testCount === 2 && prev.formalRuns.some((r) => r.verificationId === old.verificationId), "I0202_PREDECESSOR");
  const gateRef = receipt.receipts["L1-G-F"];
  const gate = json(gateRef.evidence, gateRef.evidenceDigest);
  assert.ok(gate.id === "L1-G-F" && gate.scope === taskI0202 && gate.result === "PASS" && gate.sha === sha, "I0202_GATE");
  const bundle = file(gate.bundle);
  const localBundleDigest = receipt.i0202.localBundleDigest;
  assert.equal(digest(readFileSync(path.join(bundle, "l1-candidate.json"))), localBundleDigest, "I0202_F_DIGEST");
  assert.equal(verifyFrozen(bundle).sourceSha, sha, "I0202_F_SHA");
  const i01Ref = receipt.receipts["L1-I01"];
  const i01 = json(i01Ref.evidence, i01Ref.evidenceDigest);
  assert.deepEqual(i01, { id: "L1-I01", result: "DONE", sha, batch: m.batch,
    environmentDigest: receipt.environmentDigest, configDigest: receipt.configDigest, localBundleDigest,
    resourceVerification: pre.result, predecessorSha256: previousDigest }, "I0202_I01_SCOPE");
  const ca = readFileSync(file(m.ca));
  assert.equal(digest(ca), m.caSha256, "I0202_CA");
  const secrets = file(m.secrets);
  const stat = lstatSync(secrets);
  assert.ok(stat.isFile() && (stat.mode & 0o777) === 0o600 && stat.uid === process.getuid(), "I0202_SECRETS_MODE");
  return { manifest: m, batch, ca, secrets };
}
