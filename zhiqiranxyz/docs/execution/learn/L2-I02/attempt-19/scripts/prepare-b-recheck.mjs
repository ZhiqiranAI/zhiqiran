import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [projectArg, startsArg, endsArg] = process.argv.slice(2);
assert(projectArg && startsArg && endsArg && process.argv.length === 5,
  "USAGE: prepare-b-recheck.mjs PROJECT APPROVED_START_ISO APPROVED_END_ISO");
const project = resolve(projectArg);
const target = join(project, ".artifacts/i02-01-candidate-20261129/main-b0e5a05");
const historical = join(target, "recovery-20261130");
const fresh = join(target, "recovery-attempt-19");
const frozen = join(target, "frozen/zhiqiranxyz");
const dir = fileURLToPath(new URL(".", import.meta.url));
const packer = join(dir, "b-worker-packet.mjs");
const read = (name) => readFileSync(join(historical, name), "utf8");
const json = (input) => JSON.parse(input);
const seal = (value) => createHash("sha256").update(value).digest("hex");
const quote = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
const git = (...args) => execFileSync("git", ["-C", frozen, ...args], { encoding: "utf8" }).trim();
function time(value) {
  assert.match(value, /T.*(?:Z|[+-]\d\d:\d\d)$/);
  const parsed = Date.parse(value);
  assert(Number.isFinite(parsed));
  return parsed;
}
const iso = (value) => new Date(value).toISOString();
const before = json(read("admission/b-only-requeue-approval.json"));
const stage = json(read("admission/i02-03-authorization.json"));
const prior = json(readFileSync(join(project, "zhiqiranxyz/docs/execution/learn/L2-I02/attempt-17/evidence-index.json")));
const sha = "b0e5a054197ebe8ea67e697155d1380febe3adf1";
assert.equal(git("rev-parse", "HEAD"), sha);
assert.equal(git("status", "--porcelain"), "");
assert.equal(stage.candidateSha, sha);
assert.equal(stage.targetId, before.targetId);
assert.equal(prior.targetId, stage.targetId);
const start = time(startsArg);
const end = time(endsArg);
const effectiveEnd = Math.min(end, time(stage.endsAt));
const ecsWindow = json(readFileSync(join(target, "window.json")));
assert.equal(ecsWindow.targetId, stage.targetId);
assert.equal(ecsWindow.candidateSha, sha);
assert(start >= time(ecsWindow.startsAt) && effectiveEnd <= time(ecsWindow.endsAt));
assert(start > time(before.startsAt) && start >= time(stage.startsAt) &&
  start <= Date.now() && Date.now() < effectiveEnd);

const readback = join(target, "i0203-b-r2-failure-output.log");
const approvedReadback = prior.evidence.find(({ path }) => path.endsWith("/i0203-b-r2-failure-output.log"));
assert.equal(seal(readFileSync(readback)), approvedReadback.sha256);
const logs = readFileSync(readback, "utf8").split("\n").filter((line) => line.startsWith("{")).map(json);
const ledger = logs.find((line) => line.requests);
assert.deepEqual(ledger.database, { db: "zhiqiranxyztest", tls: true });
const byName = (name) => ledger.requests.find(({ scenario }) => scenario === name);
for (const key of ["b", "b-r2"]) {
  const failed = byName(key);
  assert.deepEqual([failed.state, failed.error_code, failed.dispatches.length], ["timed_out", "QUEUE_DEADLINE", 0]);
  assert.equal(failed.ledger.filter(({kind}) => kind === "provider_receipt").length, 0);
}
const alreadyA = byName("a");
assert.deepEqual([alreadyA.state, alreadyA.dispatches.length], ["succeeded", 1]);
assert.equal(alreadyA.ledger.filter(({kind}) => kind === "provider_receipt").length, 1);
assert(!byName("b-r3"));

const attempt = {
  ...before, approvedBy: "user in current conversation",
  startsAt: iso(start), endsAt: iso(end), intersectionEndsAt: iso(effectiveEnd),
};
const admission = json(read("engine-b-admission.json"));
admission.startsAt = iso(start);
admission.endsAt = iso(effectiveEnd);
const write = (name, value, mode = 0o600) => writeFileSync(join(fresh, name), value, { mode, flag: "wx" });
const writeJson = (name, value) => write(name, JSON.stringify(value, null, 2) + "\n");
function replace(text, anchor, value) {
  assert(text.includes(anchor) && text.indexOf(anchor) === text.lastIndexOf(anchor), "unexpected historical script");
  return text.replace(anchor, value);
}
mkdirSync(fresh, { mode: 0o700 });
mkdirSync(join(fresh, "admission"), { mode: 0o700 });
for (const name of [
  "admission/i02-03-authorization.json", "admission/preflight.json", "admission/L2-G-F.json",
  "admission/L2-I01.json", "admission/same-sha-g-f.json", "engine-b-profile.json",
  "run-prefix.txt", "ecs-task-header", "scoped-ledger.mjs", "quota.mjs",
  "rollback-switch-and-restore-progress.json", "rollback-preflight-progress.json",
  "explicit-reference-revoked.json", "explicit-reference-restored.json", "enrollment-late-readback.json",
]) write(name, read(name));
writeJson("admission/b-only-requeue-approval.json", attempt);
writeJson("engine-b-admission.json", admission);
writeJson("expected-ledger.json", {
  baseline: Object.fromEntries(["a", "b", "b-r2"].map((leg) => [leg, byName(leg)])),
  evidenceSha256: approvedReadback.sha256,
});
copyFileSync(join(dir, "check-baseline.mjs"), join(fresh, "check-baseline.mjs"));
const controller = readFileSync(join(dir, "run-live-b-once.sh"), "utf8");
write("run-rollback-local-b-once.sh", controller
  .replace("@TARGET_DIR@", quote(target)).replace("@ATTEMPT_DIR@", quote(fresh))
  .replace("@CHECKOUT@", quote(frozen)).replace("@PACKER@", quote(packer)), 0o700);

let control = read("rollback-local-r2.mjs").replaceAll("b-r2", "b-r3");
control = replace(control, "['switch-b-r3','observe-b-r3']", "['switch-b-r3','observe-b-r3','restore-a']");
control = replace(control, "$1||'b',$1||'b-r3'", "$1||'b',$1||'b-r2',$1||'b-r3'");
control = replace(control, "   assert.equal(prior.requests.length,2);", `   assert.equal(prior.requests.length,3);
   const previous = prior.requests.find(row => row.leg === 'b-r2');
   const approvedPrevious = read('expected-ledger.json').baseline['b-r2'];
   assert.equal(previous.id, approvedPrevious.id);
   assert.deepEqual([previous.state, previous.error_code, previous.dispatches, previous.provider_receipts], ['timed_out','QUEUE_DEADLINE',0,0]);`);
control = replace(control, " const original=await store.engines.inspect();", ` if (action === 'restore-a') {
   const live = await store.engines.inspect();
   if (tool.digest(live.configuration) !== tool.digest(a) || !live.dispatchEnabled) {
     assert.equal(tool.digest(live.configuration),tool.digest(b));
     assert.equal((await store.engines.switchProfile(a,live)).result,'SWITCHED_FIXED_PROFILE');
   }
   const restored = await store.engines.inspect();
   assert.equal(tool.digest(restored.configuration),tool.digest(a));
   assert.equal(restored.dispatchEnabled,true);
   event('restored',canonicalState(restored));
   report.result='PASS';
 } else {
 const original=await store.engines.inspect();`);
control = replace(control, " report.result='PASS';\n}catch(e){", " report.result='PASS';\n }\n}catch(e){");
write("rollback-local-r3.mjs", control);
const tail = replace(read("rollback-run-r2.sh").replaceAll("b-r2", "b-r3"),
  " test \"$(docker inspect --format '{{.State.Status}}' \"$test_worker\")\" = running", ` if python3 -c 'import json;d=json.load(open("rollback-after-scoped-ledger.json"));b=next(r for r in d["requests"] if r["scenario"]=="b-r3");assert b["state"] in ("failed","uncertain","timed_out","cancelled") or sum(x["attemptCount"] for x in b["dispatches"]) > 1' 2>/dev/null; then
  cat rollback-after-scoped-ledger.json
  exit 1
 fi
 test "$(docker inspect --format '{{.State.Status}}' "$test_worker")" = running`);
write("rollback-run-r2.sh", tail);
execFileSync(process.execPath, [packer, "pack", frozen, fresh, join(fresh, "packet")], { stdio: "inherit" });

const launcher = Buffer.from(readFileSync(join(fresh, "packet/worker-launch.sh"))).toString("base64");
const query = Buffer.from(read("scoped-ledger.mjs")).toString("base64");
const prefix = read("run-prefix.txt").trim();
assert.match(prefix, /^i0203-[a-f0-9]{12}-$/);
write("ecs-packet-readback.sh", read("ecs-task-header") + `
printf '%s' ${quote(launcher)} | base64 -d | bash -s -- --validate-only
! docker inspect ${quote(prefix + "prompt-b")} >/dev/null 2>&1
docker exec "$qa" node --input-type=module -e "$(printf '%s' ${quote(query)} | base64 -d)" ${quote(prefix)}
`, 0o700);
console.log(JSON.stringify({ result: "PREPARED", directory: fresh, candidateSha: sha, targetId: stage.targetId,
  authorizedStart: attempt.startsAt, approvedEnd: attempt.endsAt, effectiveEnd: attempt.intersectionEndsAt,
  selectedOldA: alreadyA.id, newScenario: "b-r3" }));
