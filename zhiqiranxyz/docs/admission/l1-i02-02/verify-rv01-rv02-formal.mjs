import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const scope = "L1-I02-02/RV01-RV02";
const profile = "ISOLATED_HTTPS_REAL_TEST_SSO";
const present = (value) => typeof value === "string" && value.trim().length > 0;

function readBoundFile(ref, label) {
  assert.ok(present(ref?.path) && /^[a-f0-9]{64}$/.test(ref.sha256), `${label}: missing file binding`);
  const file = path.resolve(here, ref.path);
  assert.ok(lstatSync(file).isFile(), `${label}: expected a regular file`);
  const bytes = readFileSync(file);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), ref.sha256, `${label}: digest mismatch`);
  return { file, bytes };
}

function httpsOrigin(value, label) {
  assert.ok(present(value), `${label}: missing origin`);
  const url = new URL(value);
  assert.ok(url.protocol === "https:" && url.origin === value && url.hostname !== "localhost" &&
    !url.hostname.endsWith(".localhost") && !/^127\./.test(url.hostname) &&
    !["0.0.0.0", "[::]", "[::1]"].includes(url.hostname), `${label}: non-loopback HTTPS origin required`);
  return url.origin;
}

function validateApproval(registration) {
  const bound = readBoundFile(registration.formalApproval, "Independent approval");
  const approval = JSON.parse(bound.bytes);
  assert.equal(approval.decision, "APPROVED");
  assert.equal(approval.scope, scope);
  assert.equal(approval.profile, profile);
  assert.equal(approval.candidateSha, registration.candidateSha);
  assert.equal(approval.fGateSha256, registration.fGate.sha256);
  assert.deepEqual(approval.assertions, ["PRE", "RV01", "RV02"]);
  assert.ok(present(approval.approvedBy) && present(approval.runId), "Approval signer and run ID required");
  assert.equal(httpsOrigin(approval.target?.learnOrigin, "Learn"), registration.approvedLearnHttpsOrigin);
  assert.equal(approval.target?.environment, "ISOLATED_NONPRODUCTION");
  assert.equal(approval.target?.previewEnabled, false);
  readBoundFile(approval.target?.deploymentEvidence, "Target ownership, deployed SHA and TLS evidence");
  assert.equal(registration.authSsoApproval, "APPROVED");
  httpsOrigin(approval.sso?.origin, "Test SSO");
  assert.ok(present(approval.sso?.tenant) && present(approval.sso?.credentialRef), "Test SSO tenant and secret reference required");
  readBoundFile(approval.sso?.authorization, "Test SSO and callback/logout authorization");
  readBoundFile(approval.resources, "Approved accounts, two synthetic classes and D06 R01 resources");
  readBoundFile(approval.cleanup, "Exact cleanup scope and cleanup owner");
  const driver = readBoundFile(approval.driver, "Reviewed target-specific browser driver");

  assert.deepEqual(approval.window, registration.independentWindow, "Window differs from registration");
  const times = ["startsAt", "stopTestsAt", "cleanupBy"].map((key) => {
    const value = approval.window?.[key];
    assert.ok(present(value) && /(?:Z|[+-]\d{2}:\d{2})$/.test(value), `Window ${key}: explicit time zone required`);
    const time = Date.parse(value);
    assert.ok(Number.isFinite(time), `Window ${key}: invalid timestamp`);
    return time;
  });
  const [startsAt, stopTestsAt, cleanupBy] = times;
  const now = Date.now();
  assert.ok(startsAt <= now && now < stopTestsAt && stopTestsAt < cleanupBy, "No active test window with time reserved for cleanup");
  return { admission: bound.file, driver: driver.file, runId: approval.runId, stopTestsAt, cleanupBy };
}

function runPhase(phase, deadline, execution, checkout) {
  const timeout = deadline - Date.now();
  assert.ok(timeout > 0 && timeout <= 2_147_483_647, `${phase}: outside the approved window`);
  const run = spawnSync(process.execPath, [execution.driver, phase, execution.admission], {
    cwd: checkout,
    stdio: "inherit",
    timeout,
    killSignal: "SIGKILL",
  });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, `${phase}: driver failed${run.signal ? ` (${run.signal})` : ""}`);
}

function main() {
  const [checkout, mode, ...extra] = process.argv.slice(2);
  assert.ok(checkout && ["--validate-only", "--execute"].includes(mode) && extra.length === 0,
    "Usage: node verify-rv01-rv02-formal.mjs <candidate-checkout> --validate-only|--execute");
  const { rv01Rv02: registration } = JSON.parse(readFileSync(path.join(here, "registration.json"), "utf8"));
  assert.equal(registration.scope, scope);
  assert.equal(registration.formalRunner.profile, profile);
  assert.equal(registration.fGate.result, "PASS");
  readBoundFile({ path: registration.fGate.receipt, sha256: registration.fGate.sha256 }, "F Gate");
  const verified = JSON.parse(execFileSync(process.execPath, [path.join(here, registration.fGate.validator),
    path.resolve(checkout), "--check-gate"], { encoding: "utf8" }));
  assert.equal(verified.result, "PASS_SCOPED_F_GATE_VERIFIED");
  assert.equal(verified.scope, scope);
  assert.equal(verified.candidateSha, registration.candidateSha);

  if (registration.formalAdmission !== "APPROVED" || !registration.formalApproval) {
    console.error(JSON.stringify({ scope, candidateSha: verified.candidateSha, fGate: "PASS",
      result: "BLOCKED_NOT_ADMITTED", actualIntegration: "NOT_RUN", restoredPageLeakAssertion: "NOT_RUN", l1Gi: "NOT_RUN" }));
    process.exitCode = 1;
    return;
  }

  const execution = validateApproval(registration);
  if (mode === "--validate-only") {
    console.log(JSON.stringify({ scope, result: "ADMISSION_VALIDATED_NOT_RUN", runId: execution.runId }));
    return;
  }

  const errors = [];
  for (const [phase, deadline] of [["--run", execution.stopTestsAt], ["--cleanup", execution.cleanupBy]]) {
    try {
      runPhase(phase, deadline, execution, checkout);
    } catch (error) {
      errors.push(`${phase}: ${error.message}`);
    }
  }
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(JSON.stringify({ scope, result: "DRIVER_RETURNED_EVIDENCE_REVIEW_REQUIRED", runId: execution.runId }));
}

try {
  main();
} catch (error) {
  console.error(`${scope}: ${error.message}`);
  process.exitCode = 1;
}
