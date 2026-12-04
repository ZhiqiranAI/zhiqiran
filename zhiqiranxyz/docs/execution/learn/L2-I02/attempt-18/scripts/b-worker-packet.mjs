import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const candidateSha = "b0e5a054197ebe8ea67e697155d1380febe3adf1";
const targetId = "ecs:i-uf6i1vsrq19akrpa10el/rds:pgm-uf6hs61s4ln82yw1/zhiqiranxyztest";
const admissionName = "engine-b-admission.json";
const profileName = "engine-b-profile.json";
const workerName = "worker-launch.sh";
const controlName = "run-before-enqueue.sh";
const manifestName = "packet-manifest.json";
const names = [admissionName, profileName];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const read = (dir, name) => readFileSync(join(dir, name));
const quoted = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
const require = (condition, code) => {
  if (!condition) throw Error(code);
};

function time(value) {
  require(typeof value === "string" && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value), "INVALID_AUTHORIZATION_TIME");
  const ms = Date.parse(value);
  require(Number.isFinite(ms), "INVALID_AUTHORIZATION_TIME");
  return ms;
}

async function checkScope(checkout, evidence, inputs) {
  const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8" }).trim();
  require(git("rev-parse", "HEAD") === candidateSha && !git("status", "--porcelain"), "CANDIDATE_CHECKOUT_MISMATCH");
  const approval = JSON.parse(read(evidence, "admission/i02-03-authorization.json"));
  require(approval.stage === "I" && approval.task === "L2-I02-03" &&
    approval.result === "APPROVED" && approval.isolation === "non-production", "STAGE_SCOPE_MISMATCH");
  require(approval.candidateSha === candidateSha, "AUTHORIZATION_CANDIDATE_MISMATCH");
  require(approval.targetId === targetId, "AUTHORIZATION_TARGET_MISMATCH");
  const admissionBytes = inputs[admissionName];
  const admission = JSON.parse(admissionBytes);
  const profile = JSON.parse(inputs[profileName]);
  require(admission.sha === candidateSha, "ADMISSION_CANDIDATE_MISMATCH");
  require(admission.verifiedAgainstTarget === targetId, "ADMISSION_TARGET_MISMATCH");
  const starts = time(admission.startsAt);
  const ends = time(admission.endsAt);
  require(time(approval.startsAt) <= starts && starts < ends && ends <= time(approval.endsAt),
    "ENGINE_WINDOW_OUTSIDE_STAGE_AUTHORIZATION");
  const bApproval = JSON.parse(read(evidence, "admission/b-only-requeue-approval.json"));
  require(bApproval.candidateSha === candidateSha && bApproval.targetId === targetId &&
    bApproval.task === approval.task && bApproval.scenario === "b" &&
    bApproval.maxAdditionalParents === 1 && bApproval.maxAdditionalDispatches === 1 &&
    bApproval.allowResendAfterProviderDispatch === false && bApproval.p01ReservedNormalDispatches === 18,
  "B_AUTHORIZATION_SCOPE_MISMATCH");
  const effectiveStart = Math.max(starts, time(bApproval.startsAt));
  const effectiveEnd = Math.min(ends, time(bApproval.endsAt), time(bApproval.intersectionEndsAt));
  const now = Date.now();
  require(effectiveStart <= now && now < effectiveEnd, "B_AUTHORIZATION_WINDOW_INACTIVE");

  // Reuse only the frozen pure engine policy and manifest. No runtime adapter is loaded.
  const policyPath = pathToFileURL(join(checkout, "apps/tool/scripts/engine-admission-policy.mjs"));
  const buildPath = pathToFileURL(join(checkout, "packages/prompt-optimizer-adapter/src/frozen-candidate-b.server.mjs"));
  const { validateEngineAdmission } = await import(policyPath.href);
  const { manifest: build } = await import(buildPath.href);
  require(build.controlledOnly === true && profile.configuration?.engineBuild === build.buildId &&
    /^i0203-[a-f0-9]{12}-prompt-b$/.test(profile.workerId), "ENGINE_B_PROFILE_BINDING_MISMATCH");
  validateEngineAdmission(admissionBytes, sha256(admissionBytes), profile, build, candidateSha, "I");
  return { candidateSha, targetId, startsAt: new Date(effectiveStart).toISOString(), endsAt: new Date(effectiveEnd).toISOString() };
}

function replaceOnce(source, needle, replacement) {
  require(source.indexOf(needle) !== -1 && source.indexOf(needle) === source.lastIndexOf(needle),
    "UNEXPECTED_LEGACY_SCRIPT_SHAPE");
  return source.replace(needle, replacement);
}

function makeLauncher(evidence, inputs, digests, scope) {
  const ledger = read(evidence, "scoped-ledger.mjs");
  const ledgerName = "scoped-ledger.mjs";
  const actualFiles = { ...inputs, [ledgerName]: ledger };
  const ledgerChecksum = sha256(ledger) + "  " + ledgerName + "\n";
  const decode = Object.entries(actualFiles).map(([name, bytes]) =>
    "printf '%s' " + quoted(gzipSync(bytes).toString("base64")) +
    ' | base64 -d | gzip -d > "$payload/' + name + '"').join("\n");

  let body = read(evidence, "rollback-run-r2.sh").toString("utf8");
  const legacyHashes = body.match(/^admission_sha=[a-f0-9]{64}\nprofile_sha=[a-f0-9]{64}\n/m);
  require(legacyHashes, "UNEXPECTED_LEGACY_SCRIPT_SHAPE");
  body = replaceOnce(body, legacyHashes[0], "");
  body = replaceOnce(body,
    "printf '%s  %s\\n' \"$admission_sha\" engine-b-admission.json \"$profile_sha\" engine-b-profile.json | sha256sum -c --status\n",
    "");
  body = replaceOnce(body, '"$f" "$work/engine-b-data/$f"', '"$payload/$f" "$work/engine-b-data/$f"');
  body = replaceOnce(body, 'done\ncleanup_alt()', 'done\n(check_worker_bytes "$work/engine-b-data")\ncleanup_alt()');
  body = replaceOnce(body, "\n set +e\n", '\n set +e\n rm -rf -- "$payload"\n');

  const header = read(evidence, "ecs-task-header").toString("utf8");
  const targetChecks = replaceOnce(header, "#!/bin/bash\nset -euo pipefail\numask 077\n", "");
  // Packet checks run before the target lock, container probes or worker startup.
  return `#!/bin/bash
set -euo pipefail
umask 077
if (( $# > 1 )) || [[ "\${1:-}" != "" && "\${1:-}" != --validate-only ]]; then exit 2; fi
payload=$(mktemp -d)
trap 'rm -rf -- "$payload"' EXIT
${decode}
admission_sha=${digests[admissionName]}
profile_sha=${digests[profileName]}
check_worker_bytes() {
  cd "$1" && printf '%s  %s\\n' "$admission_sha" ${admissionName} "$profile_sha" ${profileName} | sha256sum -c - >/dev/null 2>&1
}
if ! (check_worker_bytes "$payload" && printf '%s' ${quoted(ledgerChecksum)} | sha256sum -c - >/dev/null 2>&1); then
  printf '%s\\n' WORKER_PAYLOAD_DIGEST_MISMATCH >&2
  exit 1
fi
now=$(date -u +%s)
if (( now < ${Math.ceil(time(scope.startsAt) / 1000)} || now >= ${Math.floor(time(scope.endsAt) / 1000)} )); then
  printf '%s\\n' WORKER_AUTHORIZATION_WINDOW_INACTIVE >&2
  exit 1
fi
if [[ "\${1:-}" = --validate-only ]]; then
  printf '%s\\n' WORKER_PAYLOAD_DIGEST_OK
  exit 0
fi
${targetChecks}
work=/run/zhiqiran-i0203-78421dc4e2fc/worker-packet-${digests[admissionName].slice(0, 16)}-${digests[profileName].slice(0, 16)}
install -d -m 700 "$work"
cd "$work"
install -m 0600 "$payload/${ledgerName}" ${ledgerName}
${body}`;
}

function makeController(evidence, script, checkout) {
  const original = read(evidence, "run-rollback-local-b-once.sh").toString("utf8");
  const anchor = 'approval="$r/admission/b-only-requeue-approval.json"';
  const preflight = `packet=$(cd "$(dirname "$0")" && pwd -P)
if (( $# > 1 )) || [[ "\${1:-}" != "" && "\${1:-}" != --validate-only ]]; then exit 2; fi
node ${quoted(script)} verify ${quoted(checkout)} ${quoted(evidence)} "$packet"
bash "$packet/${workerName}" --validate-only
if [[ "\${1:-}" = --validate-only ]]; then exit 0; fi`;
  return replaceOnce(replaceOnce(original, anchor, preflight + "\n" + anchor),
    '"$r/ecs-rollback-run-r2.sh"', '"$packet/' + workerName + '"');
}

async function main() {
  const [command, checkoutArg, evidenceArg, packetArg, ...extra] = process.argv.slice(2);
  require(["pack", "verify"].includes(command) && checkoutArg && evidenceArg && packetArg && extra.length === 0,
    "USAGE: b-worker-packet.mjs pack|verify CANDIDATE_CHECKOUT ATTEMPT_INPUTS PACKET_DIRECTORY");
  const checkout = resolve(checkoutArg);
  const evidence = resolve(evidenceArg);
  const packet = resolve(packetArg);

  if (command === "pack") {
    const inputs = Object.fromEntries(names.map((name) => [name, read(evidence, name)]));
    const digests = Object.fromEntries(names.map((name) => [name, sha256(inputs[name])]));
    const scope = await checkScope(checkout, evidence, inputs);
    const launcher = makeLauncher(evidence, inputs, digests, scope);
    const controller = makeController(evidence, fileURLToPath(import.meta.url), checkout);
    mkdirSync(packet, { mode: 0o700 });
    for (const name of names) writeFileSync(join(packet, name), inputs[name], { mode: 0o600 });
    writeFileSync(join(packet, workerName), launcher, { mode: 0o700 });
    writeFileSync(join(packet, controlName), controller, { mode: 0o700 });
    writeFileSync(join(packet, manifestName), JSON.stringify({
      ...scope, files: { ...digests, [workerName]: sha256(launcher), [controlName]: sha256(controller) },
    }, null, 2) + "\n", { mode: 0o600 });
  }

  const manifest = JSON.parse(read(packet, manifestName));
  require(manifest.candidateSha === candidateSha && manifest.targetId === targetId, "PACKET_SCOPE_MISMATCH");
  const inputs = {};
  for (const name of [...names, workerName, controlName]) {
    const bytes = read(packet, name);
    require(sha256(bytes) === manifest.files?.[name], "PACKET_DIGEST_MISMATCH:" + name);
    if (names.includes(name)) inputs[name] = bytes;
  }
  const scope = await checkScope(checkout, evidence, inputs);
  require(scope.startsAt === manifest.startsAt && scope.endsAt === manifest.endsAt, "PACKET_WINDOW_MISMATCH");
  const digests = Object.fromEntries(names.map((name) => [name, sha256(inputs[name])]));
  require(sha256(makeLauncher(evidence, inputs, digests, scope)) === manifest.files[workerName], "PACKET_EMBEDDED_INPUT_MISMATCH");
  require(sha256(makeController(evidence, fileURLToPath(import.meta.url), checkout)) === manifest.files[controlName],
    "PACKET_CONTROLLER_MISMATCH");
  console.log(JSON.stringify({ result: "PASS_OFFLINE_PACKET", ...scope, digests: manifest.files }));
}

main().catch((error) => {
  console.error(JSON.stringify({ result: "FAIL_OFFLINE_PACKET", reason: error.message }));
  process.exitCode = 1;
});
