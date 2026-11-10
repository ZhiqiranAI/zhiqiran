import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { digest } from "./stage-policy.mjs";

export const i01Database = {
  host: "pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com", port: 5432,
  name: "zhiqiranxyz", development: "zhiqiranxyztest",
};
export const i01Cloud = {
  region: "cn-shanghai", bucket: "zhiqiranxyz",
  prefix: "learn/i01/l1-i01-20261110-01/",
  readApp: "9bdbb445-f272-4d35-a2ce-909832659f5d",
  opsApp: "f6ad9de5-640c-4ca4-98e5-e942127f5d7b",
};
export const i01Actions = ["AUTH-RDS", "AUTH-DDL", "AUTH-OSS", "AUTH-DELETE", "AUTH-STS"];
const hex = /^[a-f0-9]{64}$/;

export function validateI01(manifest, env, sha, now = Date.now()) {
  assert.ok(env.LEARN_ADAPTER_MODE === "real" && !env.LEARN_LOCAL_FIXTURE, "I01_REAL_MODE_REQUIRED");
  assert.equal(manifest?.candidateSha, sha, "I01_WRONG_CANDIDATE");
  assert.match(manifest.runId, /^[a-f0-9]{24}$/);
  assert.deepEqual(manifest.database, i01Database, "I01_DATABASE_SCOPE");
  assert.deepEqual(manifest.cloud, i01Cloud, "I01_CLOUD_SCOPE");
  const start = Date.parse(manifest.startsAt), end = Date.parse(manifest.endsAt);
  assert.ok(start <= now && now < end && end - start <= 4 * 60 * 60 * 1000, "I01_WINDOW");
  assert.deepEqual(Object.keys(manifest.actions ?? {}).sort(), [...i01Actions].sort(), "I01_ACTION_SET");
  for (const action of i01Actions) {
    const entry = manifest.actions[action];
    assert.ok(entry.approved === true && entry.candidateSha === sha &&
      Date.parse(entry.startsAt) === start && Date.parse(entry.endsAt) === end &&
      hex.test(entry.receiptDigest), "I01_ACTION_SCOPE:" + action);
  }
  for (const key of ["caDigest", "wrongCaDigest", "rolesDigest", "stateDigest", "probeDigest"])
    assert.match(manifest[key], hex);
  return manifest;
}

export function readI01({ admission, sha, env, verifyFrozen, now }) {
  const base = path.dirname(path.resolve(admission));
  const file = (name) => path.resolve(base, name);
  const read = (name, hash) => {
    const bytes = readFileSync(file(name));
    assert.equal(digest(bytes), hash, "I01_EVIDENCE_DIGEST");
    return bytes;
  };
  const receipt = JSON.parse(readFileSync(admission, "utf8"));
  const manifest = validateI01(JSON.parse(read(receipt.i01.manifest, receipt.configDigest)), env, sha, now);
  const gateRef = receipt.receipts["L1-G-F"];
  const gate = JSON.parse(read(gateRef.evidence, gateRef.evidenceDigest));
  assert.equal(gate.sha, sha, "I01_GATE_SHA");
  assert.equal(gate.result, "PASS", "I01_GATE_RESULT");
  const bundle = file(gate.bundle);
  read(path.join(bundle, "l1-candidate.json"), gate.candidateSha256);
  assert.equal(verifyFrozen(bundle).sourceSha, sha, "I01_FROZEN_SHA");
  assert.equal(JSON.parse(readFileSync(path.join(bundle, "receipt.json"), "utf8")).dirty, false, "I01_DIRTY_F_RUN");
  for (const action of i01Actions) {
    const entry = manifest.actions[action];
    const proof = JSON.parse(read(entry.receipt, entry.receiptDigest));
    assert.deepEqual(proof, { action, candidateSha: sha, runId: manifest.runId,
      startsAt: manifest.startsAt, endsAt: manifest.endsAt,
      scopeDigest: digest(JSON.stringify({ database: manifest.database, cloud: manifest.cloud,
        caDigest: manifest.caDigest, rolesDigest: manifest.rolesDigest,
        stateDigest: manifest.stateDigest, probeDigest: manifest.probeDigest })) }, "I01_APPROVAL_EVIDENCE");
  }
  read(manifest.state, manifest.stateDigest);
  read(manifest.roles, manifest.rolesDigest);
  read(manifest.probe, manifest.probeDigest);
  const frozenProbe = fileURLToPath(new URL("./i01-sae/formal_probe.py", import.meta.url));
  assert.equal(digest(readFileSync(frozenProbe)), manifest.probeDigest, "I01_PROBE_NOT_FROZEN");
  read(manifest.ca, manifest.caDigest);
  read(manifest.wrongCa, manifest.wrongCaDigest);
  const secrets = file(manifest.secrets);
  assert.ok(statSync(secrets).isFile() && (statSync(secrets).mode & 0o777) === 0o600, "I01_SECRET_FILE_MODE");
  return { manifest, file, receipt };
}

export function checkI01Assertions(report, ids) {
  const observed = report.testResults.flatMap((file) =>
    file.assertionResults.map((test) => [test.title.split(" ")[0], test.status]));
  assert.deepEqual(observed.map(([id]) => id).sort(), [...ids].sort(), "I01_ASSERTION_SET");
  assert.ok(observed.every(([, status]) => status === "passed"), "I01_ASSERTION_FAILURE");
}
