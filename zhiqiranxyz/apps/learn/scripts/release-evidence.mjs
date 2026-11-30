import assert from "node:assert/strict";
import registry from "../deploy/units.json" with { type: "json" };

const smokeChecks = [
  "https-sso-logout",
  "course-roles",
  "private-original",
  "personal-export",
  "workers-converter",
  "prompt-workshop",
  "document-qa",
  "retired-paths",
  "adp-closed",
  "payments-closed",
];
const order = [
  "backup-drain",
  "forward-sql",
  "restricted-start",
  "smoke",
  "open-workshop",
  "open-document-qa",
  "content-and-handoff",
];

export function verifyReleaseFleet(digests) {
  assert.deepEqual(Object.keys(digests).sort(), Object.keys(registry.units).sort());
  for (const digest of Object.values(digests))
    assert.match(digest, /^sha256:[a-f0-9]{64}$/);
}

export function verifyReleaseSmoke(checks, verifySource) {
  assert.deepEqual(Object.keys(checks).sort(), [...smokeChecks].sort());
  for (const id of smokeChecks) {
    assert.equal(checks[id].result, "PASS", id);
    verifySource(checks[id].source);
  }
  const { alipay, wechat, simulatedApi } = checks["payments-closed"];
  assert.deepEqual([alipay, wechat, simulatedApi], ["closed", "closed", "disabled"]);
  const prompt = checks["prompt-workshop"].runId;
  const qa = checks["document-qa"].runId;
  for (const id of [prompt, qa]) assert(typeof id === "string" && id.trim());
  assert.notEqual(prompt, qa);
}

export function verifyReleaseSteps(steps, report, plan, verifySource) {
  assert.deepEqual(steps.map(({ id }) => id), order);
  let last = Date.parse(report.startedAt);
  for (const step of steps) {
    assert.equal(step.result, "PASS", step.id);
    assert(typeof step.operator === "string" && step.operator.trim(), "missing operator");
    assert(/T.*(?:Z|[+-]\d\d:\d\d)$/.test(step.at), "timestamp needs timezone");
    const at = Date.parse(step.at);
    assert(at >= last && at <= Date.parse(report.endedAt), "step outside execution order");
    last = at;
    verifySource(step.source);
  }
  const [backup, migration, restrictedStart, smoke, , , handoff] = steps;
  assert(typeof backup.backupId === "string" && backup.backupId.trim());
  assert.equal(backup.oldWorkerLeases, 0);
  assert.equal(migration.sqlPlanDigest, plan.sqlPlanDigest);
  assert.match(migration.schemaDigest, /^[a-f0-9]{64}$/);
  assert.equal(restrictedStart.imageDigest, report.imageDigest);
  assert.equal(restrictedStart.artifactDigest, plan.artifactDigest);
  assert.deepEqual(restrictedStart.runningDigests, plan.runningDigests);
  verifyReleaseSmoke(smoke.checks, verifySource);
  assert.equal(handoff.contentDigest, plan.contentDigest);
  assert.match(handoff.releaseDigest, /^[a-f0-9]{64}$/);
  for (const field of ["onCall", "rollbackOwner", "monitoringRef"])
    assert(typeof handoff[field] === "string" && handoff[field].trim(), field);
}

export function verifyRelease(data, report, plan, verifySource) {
  assert.equal(data.changeId, plan.changeId);
  assert.equal(data.runbookDigest, plan.runbook.sha256);
  verifyReleaseSteps(data.steps, report, plan, verifySource);
}
