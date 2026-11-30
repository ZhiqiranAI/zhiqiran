import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [targetArg, attemptArg] = process.argv.slice(2);
assert(targetArg && attemptArg && process.argv.length === 4);
const target = resolve(targetArg);
const attempt = resolve(attemptArg);
const bytes = (name) => readFileSync(join(attempt, name));
const json = (name) => JSON.parse(bytes(name));
const sha = (data) => createHash("sha256").update(data).digest("hex");
const write = (name, value) => {
  const body = Buffer.from(JSON.stringify(value, null, 2) + "\n");
  writeFileSync(join(attempt, name), body, { mode: 0o600 });
  return sha(body);
};
const window = json("admission/b-only-requeue-approval.json");
const pack = json("packet/packet-manifest.json");
const preflight = json("admission/preflight.json");
assert.equal(window.candidateSha, preflight.candidateSha);
assert.equal(window.targetId, pack.targetId);
for (const [name, digest] of Object.entries(pack.files)) assert.equal(sha(bytes("packet/" + name)), digest);
const change = json("rollback-switch-b-r3-progress.json");
const observed = json("rollback-observe-b-r3-progress.json");
const engine = json("engine-after.json");
for (const report of [change, observed, engine]) {
  assert.equal(report.result, "PASS");
  assert(Date.parse(report.startedAt) >= Date.parse(pack.startsAt));
  assert(Date.parse(report.endedAt) < Date.parse(pack.endsAt));
}
const events = Object.fromEntries(change.events.map(({ name, ...fields }) => [name, fields]));
const before = events["queued-b"];
const after = events["readback-after-rollback"].requests.find(({ leg }) => leg === "b-r3");
const final = observed.events.find(({ name }) => name === "final-readback").requests;
const finalB = final.find(({ leg }) => leg === "b-r3");
assert.deepEqual([before.state, after.state, after.dispatches, after.provider_receipts], ["queued", "queued", 0, 0]);
for (const key of ["id", "snapshotDigest", "queueDeadline"]) {
  assert.equal(before[key], after[key]);
  assert.equal(before[key], finalB[key]);
}
assert.deepEqual([finalB.state, finalB.dispatches, finalB.provider_receipts], ["succeeded", 1, 1]);
assert.equal(engine.events.find(({ name }) => name === "restored").digest, events.initial.digest);
assert.equal(events["rollback-a"].digest, events.initial.digest);
assert.notEqual(events["activate-b"].digest, events.initial.digest);
const quotaBefore = json("quota-before.json");
const quotaAfter = json("quota-after.json");
assert.deepEqual(quotaAfter.evaluation, quotaBefore.prior);
assert.deepEqual(quotaAfter.baseline, quotaBefore.baseline);
assert.equal(quotaAfter.active, 0);
const worker = readFileSync(join(target, "i0203-rollback-run-r3-output.log"), "utf8");
assert(worker.includes("ENGINE_B_WORKER_REMOVED=true"));
const ledger = worker.split("\n").filter((line) => line.startsWith("{")).map(JSON.parse)
  .filter((row) => row.requests).at(-1);
assert.deepEqual(ledger.database, { db: "zhiqiranxyztest", tls: true });
const beforeLedger = json("expected-ledger.json").baseline;
for (const [leg, expected] of Object.entries(beforeLedger))
  assert.deepEqual(ledger.requests.find(({ scenario }) => scenario === leg), expected);
const newest = ledger.requests.find(({ scenario }) => scenario === "b-r3");
assert.equal(newest.id, before.id);
assert.equal(newest.state, "succeeded");
assert.equal(newest.dispatches.length, 1);
const [dispatch] = newest.dispatches;
assert.deepEqual([dispatch.attemptCount, dispatch.attemptsHeld], [1, 0]);
const receipts = newest.ledger.filter(({ kind }) => kind === "provider_receipt");
assert.equal(receipts.length, 1);
const [provider] = receipts;
assert.equal(provider.dispatchId, dispatch.id);
assert.equal(Number(provider.amount), Number(dispatch.costActual));
assert(!ledger.requests.some((row) => row !== newest && row.ledger.some((entry) => entry.receiptKey === provider.receiptKey)));

const usage = provider.detail.transportEvidence.usage;
assert.equal(provider.detail.usageUnknown, false);
assert.equal(provider.detail.transportEvidence.physicalAttemptEvents, 1);
for (const count of [usage.inputTokens, usage.outputTokens, usage.totalTokens])
  assert(Number.isSafeInteger(count) && count >= 0);
assert.equal(usage.totalTokens, usage.inputTokens + usage.outputTokens);
const allReceipts = ledger.requests.flatMap((row) => row.ledger.filter(({ kind }) => kind === "provider_receipt"));
const metered = {
  A: { reused: true, requestId: beforeLedger.a.id, newPhysicalDispatches: 0, newProviderReceipts: 0 },
  B: { requestId: newest.id, snapshotDigest: before.snapshotDigest, queueDeadline: before.queueDeadline,
    physicalDispatches: 1, retries: 0, providerReceiptsAdded: 1,
    inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, totalTokens: usage.totalTokens,
    currency: "CNY", applicationFeeMicros: Number(provider.amount), providerReceiptKey: provider.receiptKey },
  originalEngineRestored: true, evaluationQuotaRestored: true, active: quotaAfter.active,
  combinedI0203: {
    physicalDispatches: ledger.requests.flatMap(({ dispatches }) => dispatches).reduce((n, row) => n + row.attemptCount, 0),
    providerReceipts: allReceipts.length,
    applicationFeeMicros: allReceipts.reduce((sum, row) => sum + Number(row.amount), 0),
  },
  cloudInvoice: "NOT_RUN",
};
const meteredSha256 = write("recovery-meter.json", metered);
const base = json("admission/recovery-observations.json");
const end = Date.parse(engine.endedAt) > Date.parse(quotaAfter.binding.at) ? engine.endedAt : quotaAfter.binding.at;
assert(Date.parse(end) <= Date.parse(pack.endsAt));
const updated = { ...base, endedAt: new Date(end).toISOString(), observations: {
  ...base.observations, rollback: { retainedAfterRollback: after, finalB, originalEngineRestored: true,
    originalEvaluationQuotaRestored: true, reusedA: final.find(({ leg }) => leg === "a"),
    singleRequeueApprovalSha256: sha(bytes("admission/b-only-requeue-approval.json")),
    newAdmissionSha256: pack.files["engine-b-admission.json"],
    profileSha256: pack.files["engine-b-profile.json"], meteredSha256 },
} };
const file = "recovery-observations.json";
const digest = write("admission/" + file, updated);
write("admission/i02-03-final.json", { ...preflight, stageEvidence: { recovery: { file, sha256: digest } } });
console.log(JSON.stringify({ result: "SEALED", metered }));
