import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";

export const taskI02 = "L1-I02-01";
export const i02Scope = Object.freeze({
  database: "learn_i0201_01",
  host: "pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com",
  owner: "learn_i0201_owner",
  web: "learn_i0201_web",
  worker: "learn_i0201_worker",
  bucket: "zhiqiranxyz",
  region: "oss-cn-shanghai",
  endpoint: "https://oss-cn-shanghai.aliyuncs.com",
  originalKey: "learn/i02/l1-i02-01-01/original.txt",
  zipKey: "learn/i02/l1-i02-01-01/result.zip",
});
export const i02Assertions = ["L1I0201-PRE", "L1I0201-JOURNEY"];
const actions = ["RDS_PREFLIGHT", "SCRATCH_INIT_AND_SEED", "EXACT_OSS", "BUSINESS_AND_ROLLBACK", "CLEANUP"];
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function checkI02Window(manifest, now = Date.now()) {
  const start = Date.parse(manifest.startsAt);
  const end = Date.parse(manifest.endsAt);
  assert.ok(start <= now && now < end && end - start <= 3600_000, "I0201_WINDOW");
}

export function readI02({ admission, sha, env, verifyFrozen, now = Date.now() }) {
  assert.ok(env.LEARN_ADAPTER_MODE === "real" && !env.LEARN_LOCAL_FIXTURE, "I0201_MODE");
  const file = (name) => path.resolve(path.dirname(admission), name);
  const receipt = JSON.parse(readFileSync(admission, "utf8"));
  assert.ok(receipt.task === taskI02 && receipt.stage === "I" && receipt.candidateSha === sha, "I0201_SHA");
  const json = (name, sha256) => {
    const bytes = readFileSync(file(name));
    assert.equal(digest(bytes), sha256, "I0201_DIGEST");
    return JSON.parse(bytes);
  };
  const manifest = json(receipt.i02.manifest, receipt.configDigest);
  assert.deepEqual(manifest.scope, i02Scope, "I0201_RESOURCE_SCOPE");
  assert.equal(manifest.candidateSha, sha, "I0201_MANIFEST_SHA");
  checkI02Window(manifest, now);
  assert.match(manifest.sqlPlanSha256, /^[a-f0-9]{64}$/, "I0201_SQL_PLAN_DIGEST");
  const approval = json(manifest.approval, manifest.approvalSha256);
  assert.deepEqual(approval, {
    result: "APPROVED", candidateSha: sha, startsAt: manifest.startsAt,
    endsAt: manifest.endsAt, scopeSha256: receipt.environmentDigest,
    sqlPlanSha256: manifest.sqlPlanSha256, actions,
  }, "I0201_APPROVAL");
  assert.equal(digest(JSON.stringify(i02Scope)), receipt.environmentDigest, "I0201_SCOPE_DIGEST");
  const gateRef = receipt.receipts["L1-G-F"];
  const gate = json(gateRef.evidence, gateRef.evidenceDigest);
  assert.ok(gate.id === "L1-G-F" && gate.result === "PASS" && gate.sha === sha &&
    gate.scope === taskI02, "I0201_GATE");
  const bundle = file(gate.bundle);
  assert.equal(digest(readFileSync(path.join(bundle, "l1-candidate.json"))), receipt.i02.localBundleDigest,
    "I0201_BUNDLE_DIGEST");
  assert.equal(verifyFrozen(bundle).sourceSha, sha, "I0201_FROZEN_SHA");
  const i01Ref = receipt.receipts["L1-I01"];
  const i01 = json(i01Ref.evidence, i01Ref.evidenceDigest);
  assert.ok(i01.id === "L1-I01" && i01.result === "DONE" && i01.sha === sha &&
    i01.environmentDigest === receipt.environmentDigest && i01.configDigest === receipt.configDigest &&
    i01.localBundleDigest === receipt.i02.localBundleDigest &&
    i01.historicalCandidateSha === "884a85bec72050d94a1e1c4df195fac63feb79df" &&
    i01.historicalRunnerSha256 === "6b42ca8141526d4a12c5504937c724a557209e3280c67ac386451eaf2259ff78" &&
    i01.resourceVerification === "PASS_APPROVED_SCOPE_READONLY" &&
    i01.bucketVersioning === "DISABLED" && i01.outputAbsent === true, "I0201_I01_SCOPE_RECHECK");
  const ca = readFileSync(file(manifest.ca));
  assert.equal(digest(ca), manifest.caSha256, "I0201_CA_DIGEST");
  const secrets = file(manifest.secrets);
  const stat = lstatSync(secrets);
  assert.ok(stat.isFile() && (stat.mode & 0o777) === 0o600, "I0201_SECRETS_MODE");
  return { manifest, ca, secrets };
}
