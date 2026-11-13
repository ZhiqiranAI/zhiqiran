import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { rootCertificates } from "node:tls";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { readRV04Admission, rv07ClosedScope } from "../scripts/i0202-rv04-admission.mjs";
import {
  app,
  candidateSha,
  profile,
  releaseScope,
  materialPacket,
} from "../acceptance/i0202-rv04/synthetic-packet.mjs";

function execute(
  t,
  fault,
  {
    validateOnly = true,
    localRun = false,
    mode = "fixture",
    packetProfile = profile,
    packetScope = releaseScope,
  } = {},
) {
  const directory = mkdtempSync(path.join(tmpdir(), "rv04-admission-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const admission = materialPacket(directory, fault, packetProfile, undefined, packetScope);
  const args = [
    "--import=./scripts/fixture-guard.mjs",
    "scripts/verify.mjs",
    "I",
    "--task",
    "L1-I02-02",
    ...(validateOnly ? ["--validate-only"] : []),
    ...(localRun ? ["--local-run"] : []),
    "--admission",
    admission,
  ];
  return spawnSync(process.execPath, args, {
    cwd: app,
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      TMPDIR: process.env.TMPDIR ?? "/tmp",
      LEARN_ADAPTER_MODE: mode,
      ...(mode === "fixture" ? { LEARN_LOCAL_FIXTURE: "1" } : {}),
    },
  });
}

test("synthetic positive only validates the packet offline on the exact SHA", (t) => {
  const result = execute(t);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    result: "ADMISSION_VALIDATED_NOT_RUN",
    task: "L1-I02-02",
    stage: "I",
    releaseScope,
    candidateSha,
    profile,
    formalResult: "NOT_RUN",
  });
});

test("local execution rejects a formal profile before collecting tests", (t) => {
  const result = execute(t, undefined, {
    validateOnly: false,
    localRun: true,
    mode: "real",
    packetProfile: "FORMAL",
  });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(
    JSON.parse(result.stderr).code,
    "RV04_EXECUTION_PROFILE",
  );
});

test("local execution and validate-only are mutually exclusive", (t) => {
  const result = execute(t, undefined, { localRun: true });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).code, "RV04_LOCAL_RUN_SELECTOR");
});

const rejects = [
  ["unsigned-license", "RV04_LICENSE_UNSIGNED_OR_OUT_OF_SCOPE"],
  ["missing-signoff", "RV04_LICENSE_UNSIGNED"],
  ["pdf", "RV04_FILE_DIGEST"],
  ["source", "RV04_SOURCE_DIGEST"],
  ["license-digest", "RV04_LICENSE_SOURCE_DIGEST"],
  ["candidate", "RV04_CANDIDATE"],
  ["missing-window", "RV04_WINDOW"],
  ["local-e98", "RV04_F_GATE"],
  ["local-same-sha", "RV04_F_GATE"],
  ["job", "RV04_PACKAGE_KEYS"],
];
for (const [fault, code] of rejects)
  test(`rejects ${fault}`, (t) => {
    const result = execute(t, fault);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(JSON.parse(result.stderr), {
      result: "FAIL_CLOSED",
      stage: "I",
      code,
      receiptDirectory: null,
    });
    assert.equal(result.stdout, "");
  });

test("synthetic execution requires the explicit local runner flag", (t) => {
  const result = execute(t, undefined, { validateOnly: false });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(
    JSON.parse(result.stderr).code,
    "RV04_EXECUTION_PROFILE",
  );
});

test("synthetic packet cannot be used with real adapter mode", (t) => {
  const result = execute(t, undefined, { mode: "real" });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).code, "RV04_MODE");
});

test("formal profile rejects the e98b0e1 local gate", (t) => {
  const result = execute(t, "local-e98", {
    mode: "real",
    packetProfile: "FORMAL",
  });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).code, "RV04_F_GATE");
});

test("formal profile rejects a synthetic same-SHA gate with formal scope", (t) => {
  const result = execute(t, undefined, {
    mode: "real",
    packetProfile: "FORMAL",
  });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(result.stderr).code, "RV04_F_GATE");
});

// Exercise the FORMAL packet contract without starting the runner. Only the
// freeze check is injected. The actual CLI still rejects this fake F bundle.
function formalContract(t, fault, packetScope = releaseScope) {
  const dir = mkdtempSync(path.join(tmpdir(), "rv04-formal-contract-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const admission = materialPacket(dir, fault, "FORMAL", { ca: rootCertificates[0] }, packetScope);
  const receipt = JSON.parse(readFileSync(admission));
  return { admission, receipt, sha: candidateSha, dirty: false,
    env: { LEARN_ADAPTER_MODE: "real" }, validateOnly: false,
    verifyFrozen(bundle) {
      const c = JSON.parse(readFileSync(path.join(bundle, "l1-candidate.json")));
      return { result: "PASS_FROZEN_SOURCE_AND_EVIDENCE_ONLY",
        sourceSha: c.sourceSha, sourceDigest: c.sourceDigest };
    },
  };
}
test("offline FORMAL shape binds the distinct teacher probe and nine exact keys", (t) => {
  const packet = readRV04Admission(formalContract(t));
  assert.equal(packet.profile, "FORMAL");
  assert.equal(packet.teacher.version, "teacher");
  assert.equal(new Set(packet.allKeys).size, 9);
  assert.equal(packet.formalResult, "NOT_RUN");
  assert.throws(() => readRV04Admission({ ...formalContract(t), verifyFrozen() {
    throw Error("FROZEN_SCOPE_CHANGED");
  } }), /FROZEN_SCOPE_CHANGED/);
});
for (const [fault, code] of [
  ["teacher-duplicates-a", "RV04_TEACHER_FILE"],
  ["teacher-unsigned", "RV04_TEACHER_LICENSE"],
  ["teacher-worker-readable", "RV04_OSS_ROLE_BINDINGS"],
]) {
  test("offline FORMAL shape rejects " + fault, (t) => {
    assert.throws(() => readRV04Admission(formalContract(t, fault)), { message: code });
  });
}

test("RV07-CLOSED validates separately on the same SHA", (t) => {
  const result = execute(t, undefined, { packetScope: rv07ClosedScope });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).releaseScope, rv07ClosedScope);
  assert.equal(JSON.parse(result.stdout).formalResult, "NOT_RUN");
  const packet = readRV04Admission(formalContract(t, undefined, rv07ClosedScope));
  assert.equal(packet.releaseScope, rv07ClosedScope);
  assert.equal(packet.resources.database, "learn_i0202_rv07_closed");
  assert.equal(packet.allKeys.length, 9);
});

for (const fault of ["sibling-gate", "local-same-sha", "sibling-db"]) {
  test("RV07-CLOSED rejects " + fault, (t) => {
    assert.throws(
      () => readRV04Admission(formalContract(t, fault, rv07ClosedScope)),
      { message: fault === "sibling-db" ? "RV04_RESOURCES" : "RV04_F_GATE" },
    );
  });
}
