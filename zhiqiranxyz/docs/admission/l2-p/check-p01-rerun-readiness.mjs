import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const sha256 = /^[a-f0-9]{64}$/;
const bindings = ["candidateSha", "targetId", "imageDigest", "configDigest", "environmentDigest"];
const lessons = [
  "p01-markdown-trial.check-required-fields",
  "p01-markdown-trial.check-missing-fields",
];
const instant = (value) => typeof value === "string" && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value)
  ? Date.parse(value)
  : NaN;
const money = (value) => Number.isSafeInteger(value) && value >= 0;

const manifestFile = process.argv[2];
if (!manifestFile || process.argv.length !== 3) {
  console.error("Usage: node check-p01-rerun-readiness.mjs <evidence.json>");
  process.exit(2);
}

const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
const blockers = [];
function requireObservation(name, passes) {
  if (!passes) blockers.push(name);
}

function evidence(name, matches) {
  const reference = manifest.evidence?.[name];
  try {
    if (typeof reference?.file !== "string" || !sha256.test(reference.sha256)) {
      throw new Error("missing evidence reference");
    }
    const body = readFileSync(resolve(dirname(manifestFile), reference.file));
    if (createHash("sha256").update(body).digest("hex") !== reference.sha256) {
      throw new Error("evidence digest mismatch");
    }
    const proof = JSON.parse(body);
    if (!matches(proof)) throw new Error("observations do not meet admission");
    return proof;
  } catch (error) {
    blockers.push(name + ": " + error.message);
    return null;
  }
}

const { target, request, window } = manifest;
requireObservation("target binding", /^[a-f0-9]{40}$/.test(target?.candidateSha) &&
  typeof target?.targetId === "string" && target.targetId.length > 0 &&
  /^sha256:[a-f0-9]{64}$/.test(target.imageDigest) &&
  sha256.test(target.configDigest) && sha256.test(target.environmentDigest));

evidence("management", (proof) => {
  const preserved = proof.logs?.status === "PRESERVED" && sha256.test(proof.logs?.sha256);
  const unavailable = proof.logs?.status === "UNREADABLE" && Boolean(proof.logs?.detail);
  return proof.targetId === target?.targetId && (preserved || unavailable) &&
    instant(proof.heartbeatAfter) > instant(proof.heartbeatBefore) && proof.probeExit === 0 &&
    ["learn", "tool", "collector"].every((service) => proof.services?.[service] === "running");
});
evidence("liveBinding", (proof) => proof.recomputed === true &&
  bindings.every((field) => typeof target?.[field] === "string" && proof[field] === target[field]));

const oldIds = Array.isArray(request?.unconfirmedAttemptIds) ? request.unconfirmedAttemptIds : [];
requireObservation("previous attempt IDs", oldIds.length === 2 && new Set(oldIds).size === 2 && oldIds.every(Boolean));
evidence("dispatchReconciliation", (proof) => {
  const entries = proof.attempts ?? [];
  return proof.targetId === target?.targetId && entries.length === oldIds.length &&
    oldIds.every((id) => entries.filter((entry) => entry.id === id).length === 1) &&
    entries.every((entry) => sha256.test(entry.evidenceSha256) && money(entry.costMicros) &&
      (entry.status === "SENT" && Boolean(entry.providerRequestId) ||
       entry.status === "NOT_SENT" && entry.costMicros === 0));
});

const starts = instant(window?.startsAt);
const warmup = instant(window?.warmupStartsAt);
const sampleStart = instant(window?.sampleStartsAt);
const sampleEnd = instant(window?.sampleEndsAt);
const retestsEnd = instant(window?.retestsEndAt);
const restoreStart = instant(window?.restoreStartsAt);
const restoreEnd = instant(window?.restoreEndsAt);
const ends = instant(window?.endsAt);
const now = Date.now();
requireObservation("approved operational window", typeof window?.approvedBy === "string" &&
  window.approvedBy.trim().length > 0 && starts <= now && now < ends && now <= warmup &&
  sampleStart - warmup >= 5 * 60_000 && sampleEnd - sampleStart >= 30 * 60_000 &&
  sampleEnd <= retestsEnd && retestsEnd <= restoreStart && restoreStart < restoreEnd && restoreEnd <= ends);

evidence("entitlements", (proof) => {
  const accounts = proof.accounts ?? [];
  return proof.candidateSha === target?.candidateSha && proof.targetId === target?.targetId &&
    accounts.length === 20 && new Set(accounts.map((account) => account.id)).size === 20 &&
    accounts.every((account) => Boolean(account.id) && instant(account.validFrom) <= warmup &&
      instant(account.validUntil) >= retestsEnd && account.lessonIds?.length === lessons.length &&
      lessons.every((lesson) => account.lessonIds.includes(lesson))) &&
    proof.publicReleases === 0 && proof.abPrerequisites === 3;
});
evidence("dispatchBudget", (proof) => Boolean(proof.approvedBy) && proof.targetId === target?.targetId &&
  proof.normalDispatches === 18 && Number.isInteger(proof.nativeRetries) && proof.nativeRetries >= 0 &&
  proof.nativeRetries <= 15 && proof.operatorRetries === 0 && proof.retriesMeteredSeparately === true &&
  instant(proof.startsAt) <= warmup && instant(proof.endsAt) >= retestsEnd);
evidence("restoreTargets", (proof) => proof.targetId === target?.targetId &&
  proof.separateDatabase === true && proof.roleIsolation === true && proof.privateOss === true &&
  instant(proof.approvedUntil) >= restoreEnd);

console.log(JSON.stringify({
  task: "L2-P01",
  candidateSha: target?.candidateSha,
  result: blockers.length ? "BLOCKED" : "READY_FOR_NATIVE_VALIDATE_ONLY",
  blockers,
}));
process.exitCode = blockers.length ? 1 : 0;
