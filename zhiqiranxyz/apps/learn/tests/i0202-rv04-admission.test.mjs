import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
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
  } = {},
) {
  const directory = mkdtempSync(path.join(tmpdir(), "rv04-admission-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const admission = materialPacket(directory, fault, packetProfile);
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
    "RV04_REAL_RUNNER_NOT_REGISTERED",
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

test("execution without validate-only stays unavailable", (t) => {
  const result = execute(t, undefined, { validateOnly: false });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(
    JSON.parse(result.stderr).code,
    "RV04_REAL_RUNNER_NOT_REGISTERED",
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
