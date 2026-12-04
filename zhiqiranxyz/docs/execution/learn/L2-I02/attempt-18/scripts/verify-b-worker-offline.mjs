import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const [checkoutArg, evidenceArg, outputArg] = process.argv.slice(2);
assert.ok(checkoutArg && evidenceArg && outputArg);
const checkout = resolve(checkoutArg);
const evidence = resolve(evidenceArg);
const output = resolve(outputArg);
const packer = fileURLToPath(new URL("b-worker-packet.mjs", import.meta.url));
const packet = join(output, "packet");
const raw = join(output, "raw");
const fakeBin = join(output, "offline-bin");
const marker = join(output, "target-attempts.txt");
const results = [];

mkdirSync(output, { mode: 0o700 });
mkdirSync(raw, { mode: 0o700 });
mkdirSync(fakeBin, { mode: 0o700 });
const blocked = 'printf "%s\\n" "$0 $*" >> "$OFFLINE_OPERATION_MARKER"\nexit 97\n';
for (const name of ["aliyun", "docker", "flock", "psql", "curl", "ssh", "gh"]) {
  writeFileSync(join(fakeBin, name), "#!/bin/sh\n" + blocked, { mode: 0o700 });
}
writeFileSync(join(fakeBin, "node"), `#!/bin/sh
if [ "$1" = "$OFFLINE_PACKET_SCRIPT" ]; then exec "$OFFLINE_NODE_BIN" "$@"; fi
${blocked}`, { mode: 0o700 });
const env = {
  ...process.env,
  PATH: fakeBin + ":" + process.env.PATH,
  OFFLINE_OPERATION_MARKER: marker,
  OFFLINE_PACKET_SCRIPT: packer,
  OFFLINE_NODE_BIN: process.execPath,
};

function check(name, command, args, expectedExit, expectedText) {
  const result = spawnSync(command, args, { env, encoding: "utf8" });
  const log = join(raw, name + ".log");
  const actual = { name, cwd: process.cwd(), command: [command, ...args], exitCode: result.status,
    expectedExit, targetOperationAttempts: existsSync(marker), log };
  writeFileSync(log, JSON.stringify(actual) + "\n--- stdout ---\n" + result.stdout + "\n--- stderr ---\n" + result.stderr);
  results.push(actual);
  assert.equal(result.error, undefined, log);
  assert.equal(actual.targetOperationAttempts, false, log);
  assert.equal(result.status, expectedExit, log);
  assert.ok((result.stdout + result.stderr).includes(expectedText), log);
}

const launchName = "worker-launch.sh";
const controlName = "run-before-enqueue.sh";
const manifestName = "packet-manifest.json";
const admissionName = "engine-b-admission.json";
const profileName = "engine-b-profile.json";
const admission = JSON.parse(readFileSync(join(evidence, admissionName)));
const legacyTail = readFileSync(join(evidence, "rollback-run-r2.sh"), "utf8");
const oldAdmission = legacyTail.match(/^admission_sha=([a-f0-9]{64})$/m)[1];
const oldProfile = legacyTail.match(/^profile_sha=([a-f0-9]{64})$/m)[1];
const changeJson = (p, edit) => {
  const value = JSON.parse(readFileSync(p));
  edit(value);
  writeFileSync(p, JSON.stringify(value, null, 2) + "\n");
};
function badPacket(name, edit, error) {
  const dir = join(output, name);
  cpSync(packet, dir, { recursive: true });
  edit(dir);
  check(name, "/bin/bash", [join(dir, controlName)], 1, error);
}
function badInputs(name, file, edit, error) {
  const dir = join(output, name);
  mkdirSync(join(dir, "admission"), { recursive: true, mode: 0o700 });
  for (const source of [admissionName, profileName, "admission/i02-03-authorization.json", "admission/b-only-requeue-approval.json"]) {
    cpSync(join(evidence, source), join(dir, source));
  }
  changeJson(join(dir, file), edit);
  check(name, process.execPath, [packer, "pack", checkout, dir, join(dir, "packet")], 1, error);
  assert.ok(!existsSync(join(dir, "packet")));
}

let completed = false;
try {
  check("01-pack", process.execPath, [packer, "pack", checkout, evidence, packet], 0, "PASS_OFFLINE_PACKET");
  check("02-controller-correct", "/bin/bash", [join(packet, controlName), "--validate-only"], 0, "WORKER_PAYLOAD_DIGEST_OK");

  badPacket("03-old-hashes", (dir) => changeJson(join(dir, manifestName), (value) => {
    value.files[admissionName] = oldAdmission;
    value.files[profileName] = oldProfile;
  }), "PACKET_DIGEST_MISMATCH:" + admissionName);

  for (const [name, file] of [["04-tampered-admission", admissionName], ["05-tampered-profile", profileName]]) {
    badPacket(name, (dir) => {
      const target = join(dir, file);
      writeFileSync(target, Buffer.concat([readFileSync(target), Buffer.from("\n")]));
    }, "PACKET_DIGEST_MISMATCH:" + file);
  }
  badPacket("06-rehashed-but-different-sidecar", (dir) => {
    const file = join(dir, profileName);
    const altered = Buffer.concat([readFileSync(file), Buffer.from("\n")]);
    writeFileSync(file, altered);
    changeJson(join(dir, manifestName), (value) => {
      value.files[profileName] = createHash("sha256").update(altered).digest("hex");
    });
  }, "PACKET_EMBEDDED_INPUT_MISMATCH");

  const launcher = readFileSync(join(packet, launchName), "utf8");
  const badLauncher = join(output, "launcher-with-legacy-hashes.sh");
  writeFileSync(badLauncher, launcher.replace(/^admission_sha=[a-f0-9]{64}$/m, "admission_sha=" + oldAdmission)
    .replace(/^profile_sha=[a-f0-9]{64}$/m, "profile_sha=" + oldProfile), { mode: 0o700 });
  check("07-launcher-old-hashes", "/bin/bash", [badLauncher], 1, "WORKER_PAYLOAD_DIGEST_MISMATCH");

  const originalProfile = readFileSync(join(packet, profileName));
  const encodedProfile = gzipSync(originalProfile).toString("base64");
  assert.ok(launcher.includes(encodedProfile));
  const modifiedProfile = gzipSync(Buffer.concat([originalProfile, Buffer.from("\n")])).toString("base64");
  const badPayload = join(output, "launcher-with-tampered-payload.sh");
  writeFileSync(badPayload, launcher.replace(encodedProfile, modifiedProfile), { mode: 0o700 });
  check("08-launcher-tampered-payload", "/bin/bash", [badPayload], 1, "WORKER_PAYLOAD_DIGEST_MISMATCH");

  badInputs("09-wrong-candidate", admissionName, (value) => { value.sha = "1".repeat(40); },
    "ADMISSION_CANDIDATE_MISMATCH");
  badInputs("10-wrong-target", admissionName, (value) => { value.verifiedAgainstTarget += "-wrong"; },
    "ADMISSION_TARGET_MISMATCH");
  badInputs("11-outside-stage-window", admissionName, (value) => {
    value.endsAt = new Date(Date.parse(admission.endsAt) + 60000).toISOString();
  }, "ENGINE_WINDOW_OUTSIDE_STAGE_AUTHORIZATION");
  badInputs("12-expired-b-window", "admission/b-only-requeue-approval.json", (value) => {
    value.endsAt = new Date(Date.parse(value.startsAt) + 1).toISOString();
  }, "B_AUTHORIZATION_WINDOW_INACTIVE");
  completed = true;
} finally {
  const receipt = { candidateSha: admission.sha, stage: "OFFLINE_ONLY",
    passed: completed,
    cases: results, targetOperationAttempts: existsSync(marker) };
  writeFileSync(join(output, "verification-results.json"), JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify({ passed: receipt.passed, cases: results.length, targetOperationAttempts: receipt.targetOperationAttempts }));
}
