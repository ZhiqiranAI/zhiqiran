import assert from "node:assert/strict";
import { readLocalEvidence } from "./delivery-policy.mjs";
import { sha256 } from "./delivery-scope.mjs";
import prompts from "../../tool/quality/prompt-workshop-v1.json" with { type: "json" };
import qa from "../../tool/acceptance/document-qa-cases.v1.json" with { type: "json" };
import { verifyQaCase } from "../../tool/acceptance/document-qa-quality.mjs";

import { groups } from "./online-stage-groups.mjs";
import {
  verifyRelease, verifyReleaseFleet, verifyReleaseSmoke, verifyReleaseSteps,
} from "./release-evidence.mjs";

const privateLesson = "prompt-basics.rewrite-a-prompt";
const publicLesson = "prompt-basics.what-is-a-prompt";

function present(value) {
  assert(
    typeof value === "string" && value.trim(),
    "missing identifier or observation",
  );
}
function number(value) {
  assert(
    Number.isFinite(value) && value >= 0,
    "expected nonnegative measurement",
  );
  return value;
}
function time(value) {
  present(value);
  assert(/T.*(?:Z|[+-]\d\d:\d\d)$/.test(value), "timestamp needs timezone");
  return number(Date.parse(value));
}
function exact(actual, expected) {
  assert.deepEqual(
    [...actual].sort(),
    [...expected].sort(),
    "missing, duplicate or unexpected observations",
  );
}
function sealedBytes(root, reference) {
  const bytes = readLocalEvidence(root, reference?.file);
  assert.equal(
    sha256(bytes),
    reference.sha256,
    "target evidence digest mismatch",
  );
  return bytes;
}
function read(root, reference) {
  return JSON.parse(sealedBytes(root, reference));
}
function bound(data, receipt) {
  for (const key of [
    "candidateSha",
    "imageDigest",
    "configDigest",
    "environmentDigest",
    "releaseScope",
    "task",
    "stage",
  ]) {
    assert.equal(data[key], receipt[key], key);
  }
}
export function authorization(receipt, root, preflightTime) {
  const plan = read(root, receipt.stageAuthorization);
  bound(plan, receipt);
  assert.match(receipt.configDigest, /^[a-f0-9]{64}$/);
  assert.match(receipt.environmentDigest, /^[a-f0-9]{64}$/);
  assert.equal(plan.result, "APPROVED");
  const production = receipt.task === "L2-RELEASE";
  assert.equal(plan.isolation, production ? "production" : "non-production");
  present(plan.approvedBy);
  present(plan.targetId);
  exact(plan.groups, groups[receipt.task]);
  if (plan.groups.includes("course")) {
    const { course } = plan;
    assert.equal(course.profile, "prompt-basics-markdown-pdf");
    for (const role of ["unpaid", "learner", "mentor"]) present(course[role]);
    assert.equal(new Set([course.unpaid, course.learner, course.mentor]).size, 3);
    assert.match(course.pdf.sha256, /^[a-f0-9]{64}$/);
    assert(Number.isSafeInteger(course.pdf.bytes) && course.pdf.bytes > 0);
  }
  if (plan.groups.includes("rehearsal") || production) {
    assert(sealedBytes(root, plan.runbook).length > 0, "missing release runbook");
    assert.match(plan.sqlPlanDigest, /^[a-f0-9]{64}$/);
    assert.match(plan.contentDigest, /^[a-f0-9]{64}$/);
    assert.match(plan.artifactDigest, /^[a-f0-9]{64}$/);
    verifyReleaseFleet(plan.runningDigests);
    assert.equal(plan.runningDigests["learn-web"], receipt.imageDigest);
  }
  if (production) {
    present(plan.changeId);
    const gate = receipt.receipts["L2-G-P"];
    const rehearsal = read(root, { file: gate.evidence, sha256: gate.evidenceDigest });
    assert.equal(rehearsal.runbookDigest, plan.runbook.sha256, "unrehearsed release runbook");
    assert.deepEqual(rehearsal.runningDigests, plan.runningDigests, "unrehearsed running digests");
    assert.equal(rehearsal.artifactDigest, plan.artifactDigest);
    const integration = receipt.receipts["L2-G-I"];
    const reviewed = read(root, { file: integration.evidence, sha256: integration.evidenceDigest });
    assert.equal(reviewed.artifactDigest, plan.artifactDigest);
  }
  assert(time(plan.startsAt) < time(plan.endsAt), "invalid execution window");
  if (preflightTime !== undefined)
    assert(
      preflightTime >= time(plan.startsAt) && preflightTime < time(plan.endsAt),
      "authorization outside execution window",
    );
  return plan;
}

function course(data, _report, plan) {
  assert.equal(data.subject, "prompt-basics");
  const { guest, privateGuest, unpaid, entitled, submission, feedback, retest, exported } =
    data;
  function readLesson(response, lessonId, account) {
    present(response.requestId);
    assert.equal(response.lessonId, lessonId);
    assert.equal(response.account, account);
    assert.equal(response.status, 200);
    assert.equal(response.data.state, "ready");
    assert.equal(response.data.authenticated, account !== null);
    assert.equal(response.data.lesson.id, lessonId);
    assert.equal(response.data.lesson.format, "text");
    assert(!response.data.lesson.study?.video, "video is outside course scope");
    assert(response.data.lesson.blocks.some(({ markdown }) => markdown?.trim()), "missing Markdown");
  }
  readLesson(guest, publicLesson, null);
  assert(!("downloads" in guest.data) && !("continuationEnrollmentId" in guest.data));
  readLesson(entitled, privateLesson, plan.course.learner);
  assert.equal(entitled.data.entitled, true);
  present(entitled.data.continuationEnrollmentId);
  const { continuation } = data;
  assert.equal(continuation.lessonId, privateLesson);
  assert.equal(continuation.enrollmentId, entitled.data.continuationEnrollmentId);
  assert.equal(continuation.independentSecondSession, true);
  assert(number(continuation.afterRevision) > number(continuation.beforeRevision));
  for (const [response, account] of [[privateGuest, null], [unpaid, plan.course.unpaid]]) {
    present(response.requestId);
    assert.equal(response.lessonId, privateLesson);
    assert.equal(response.account, account);
    assert.equal(response.status, 404);
    assert.deepEqual(response.data, { state: "not_found" });
  }
  for (const id of [
    submission.attemptId,
    submission.owner,
    feedback.mentor,
    retest.attemptId,
  ])
    present(id);
  assert.equal(submission.owner, plan.course.learner);
  assert.equal(feedback.mentor, plan.course.mentor);
  assert.equal(feedback.attemptId, submission.attemptId);
  assert.equal(feedback.currentResult, "mentor_confirmed");
  assert.equal(retest.sourceAttemptId, submission.attemptId);
  assert.notEqual(retest.attemptId, submission.attemptId);
  assert.equal(retest.owner, submission.owner);
  assert.equal(retest.state, "recorded");
  assert.equal(exported.owner, submission.owner);
  assert.equal(exported.attemptId, submission.attemptId);
  assert.equal(exported.filename, "personal-evidence.zip");
  assert(number(exported.bytes) > 0);
  assert.equal(exported.otherAccountStatus, 403);
  assert.deepEqual(data.originalStatuses, {
    get: 200,
    head: 200,
    range: 206,
    anonymous: 401,
    unpaid: 403,
    replaced: 403,
    revoked: 403,
  });
  const { original } = data;
  assert.equal(original.assetId, "prompt-basics.original");
  assert(entitled.data.downloads.items.some(
    (item) => item.assetId === original.assetId && item.bindingId === original.bindingId,
  ), "PDF is outside the approved lesson");
  present(original.bindingId);
  assert.equal(original.mime, "application/pdf");
  assert.equal(original.sha256, plan.course.pdf.sha256);
  assert.equal(original.bytes, plan.course.pdf.bytes);
  assert.equal(original.headBytes, original.bytes);
  assert.equal(original.rangeMatchesGet, true);
}

function quality({ workshop, answers, comparisons, model }) {
  present(model);
  const runs = new Set();
  const unique = (id) => {
    present(id);
    assert(!runs.has(id), "duplicate run");
    runs.add(id);
  };
  function rounds(cases, rows) {
    exact(
      rows.map((r) => r.caseId + "/" + r.round),
      cases.flatMap((c) => [1, 2, 3].map((n) => c.id + "/" + n)),
    );
    for (const row of rows) unique(row.runId);
  }
  rounds(prompts.cases, workshop);
  for (const row of workshop) {
    present(row.output);
    assert.equal(row.constraintsRetained, true);
    assert.equal(row.factsRetained, true);
    const test = prompts.cases.find((c) => c.id === row.caseId);
    for (const key of Object.keys(test.variables))
      assert(row.output.includes("{{" + key + "}}"), "lost variable");
  }
  assert(workshop.filter((r) => r.usable === true).length >= 54);
  rounds(qa.cases, answers);
  let correct = 0;
  for (const row of answers) {
    const test = qa.cases.find((c) => c.id === row.caseId);
    const ok = verifyQaCase(test, row);
    if (test.expected === "answered") correct += Number(ok);
    else assert(ok, test.id);
  }
  assert(correct >= 27);
  exact(
    comparisons.map((c) => c.caseId),
    prompts.comparisons.map((c) => c.id),
  );
  for (const pair of comparisons) {
    for (const side of [pair.a, pair.b]) {
      unique(side.runId);
      present(side.output);
      assert.equal(side.model, model);
    }
    assert(pair.a.parameters && typeof pair.a.parameters === "object");
    assert.deepEqual(pair.a.parameters, pair.b.parameters);
    assert.equal(
      pair.a.input,
      prompts.comparisons.find((c) => c.id === pair.caseId).testInput,
    );
    assert.equal(pair.a.input, pair.b.input);
  }
}

function recovery(data) {
  present(data.beforeWorker);
  present(data.afterWorker);
  assert.notEqual(data.beforeWorker, data.afterWorker);
  present(data.providerTransaction);
  assert.equal(data.ledger.length, 1);
  const [entry] = data.ledger;
  assert.equal(entry.transaction, data.providerTransaction);
  assert(number(entry.units) > 0);
  assert.equal(entry.units, data.providerUnits);
  assert.equal(number(entry.amount), number(data.providerAmount));
  present(entry.currency);
  assert.equal(entry.currency, data.providerCurrency);
  assert.equal(data.unknownAutomaticResends, 0);
  assert.equal(data.revokedCitationStatus, 403);
  assert.equal(data.oldDelegationStatus, 403);
  assert.equal(data.lateResultDelivered, false);
}

function load(data, report) {
  const start = time(data.sampleStartedAt),
    end = time(data.sampleEndedAt);
  assert(
    time(data.warmupStartedAt) >= time(report.startedAt) &&
      end <= time(report.endedAt),
  );
  assert(
    start - time(data.warmupStartedAt) >= 300000 && end - start >= 1800000,
  );
  const windowTime = (stamp) => {
    const ms = time(stamp);
    assert(ms >= start && ms <= end, "sample outside load window");
    return ms;
  };
  assert.equal(new Set(data.sessions.map((s) => s.account)).size, 20);
  assert.equal(data.sessions.length, 20);
  for (const session of data.sessions) {
    present(session.account);
    for (const [events, period] of [
      [session.reads, 30000],
      [session.saves, 60000],
    ]) {
      const slots = new Set(
        events.map((t) => Math.floor((windowTime(t) - start) / period)),
      );
      for (let i = 0; i < Math.floor((end - start) / period); i++)
        assert(slots.has(i), "inactive session");
    }
  }
  present(data.browser);
  present(data.network);
  const requests = data.requests;
  assert.equal(requests.length, 15);
  assert.equal(new Set(requests.map((r) => r.id)).size, 15);
  const dispatches = new Set();
  for (let batch = 0; batch < 3; batch++) {
    const rows = requests.filter((r) => r.batch === batch);
    exact(
      rows.map((r) => r.kind),
      ["prompt", "prompt", "ab", "qa", "qa"],
    );
    assert.equal(new Set(rows.map((r) => r.account)).size, 5);
    for (const r of rows) {
      present(r.id);
      present(r.account);
      assert.equal(
        Math.min(
          2,
          Math.floor((3 * (windowTime(r.startedAt) - start)) / (end - start)),
        ),
        batch,
      );
      assert(number(r.acceptedMs) <= 2000 && number(r.executionMs) <= 120000);
      assert.equal(r.status, "succeeded");
      assert(r.dispatchIds.length >= (r.kind === "ab" ? 2 : 1));
      for (const id of r.dispatchIds) {
        present(id);
        assert(!dispatches.has(id));
        dispatches.add(id);
      }
    }
  }
  const metrics = {};
  for (const [key, min, limit] of [
    ["cold", 100, 3000],
    ["page", 200, 200],
    ["sync", 100, 5000],
  ]) {
    const rows = data.samples[key];
    assert(rows.length >= min, "insufficient " + key + " samples");
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
    const times = rows
      .map((r) => {
        present(r.id);
        windowTime(r.at);
        return number(r.ms);
      })
      .sort((a, b) => a - b);
    const index =
      key === "sync" ? times.length - 1 : Math.ceil(times.length * 0.95) - 1;
    assert(times[index] <= limit, key + " latency");
    metrics[key] = {
      samples: times.length,
      p95Ms: times[Math.ceil(times.length * 0.95) - 1],
      maxMs: times.at(-1),
    };
  }
  assert(number(data.bandwidthMbps) >= 20 && number(data.rttMs) <= 100);
  assert(
    number(data.dueDelayMs) <= 300000 &&
      number(data.recoveredDueDelayMs) <= 600000,
  );
  return {
    metrics,
    sessions: data.sessions.length,
    requests: requests.length,
    dispatches: dispatches.size,
  };
}

function restore(data, report) {
  present(data.backupId);
  const fault = time(data.faultAt),
    write = time(data.lastRecoveredWriteAt);
  const started = time(data.restoreStartedAt),
    ready = time(data.serviceReadyAt);
  assert(fault >= time(report.startedAt) && ready <= time(report.endedAt));
  assert(write <= fault && fault - write <= 86400000);
  assert(started >= fault && ready >= started && ready - started <= 14400000);
  for (const key of [
    "permissions",
    "deletions",
    "progress",
    "content",
    "retests",
  ]) {
    assert.match(data.before[key], /^[a-f0-9]{64}$/);
    assert.equal(data.restored[key], data.before[key]);
  }
}

function rehearsal(data, report, plan, verifySource) {
  present(data.migrationId);
  present(data.rollbackId);
  assert(
    time(data.migratedAt) >= time(report.startedAt) &&
      time(data.rolledBackAt) <= time(report.endedAt),
  );
  assert(time(data.migratedAt) <= time(data.rolledBackAt));
  assert.equal(data.freeLessonState, "ready");
  assert.equal(data.privateLessonStatus, 404);
  assert.equal(data.checkoutEnabled, false);
  assert.equal(data.oldWorkerLeases, 0);
  for (const key of ["adp", "retiredPath", "revokedOriginal"])
    assert([403, 404].includes(data.statuses[key]));
  for (const key of ["prompt", "qa"]) present(data.completedToolRuns[key]);
  assert.notEqual(data.completedToolRuns.prompt, data.completedToolRuns.qa);
  assert.equal(data.runbookDigest, plan.runbook.sha256);
  verifyReleaseSteps(data.steps, { ...report, endedAt: data.rolledBackAt }, plan, verifySource);
  const migration = data.steps.find(({ id }) => id === "forward-sql");
  const smoke = data.steps.find(({ id }) => id === "smoke");
  assert.equal(migration.at, data.migratedAt);
  assert.equal(smoke.checks["prompt-workshop"].runId, data.completedToolRuns.prompt);
  assert.equal(smoke.checks["document-qa"].runId, data.completedToolRuns.qa);
  verifyReleaseSmoke(data.smokeAfterRollback, verifySource);
}

export function verifyGroup(receipt, root, group) {
  const plan = authorization(receipt, root);
  assert(plan.groups.includes(group));
  exact(Object.keys(receipt.stageEvidence ?? {}), plan.groups);
  const report = read(root, receipt.stageEvidence[group]);
  bound(report, receipt);
  assert.equal(report.mode, "real");
  assert.equal(report.targetId, plan.targetId);
  assert.equal(report.group, group);
  const start = time(report.startedAt),
    end = time(report.endedAt);
  assert(
    start >= time(plan.startsAt) &&
      start <= end &&
      end <= time(plan.endsAt) &&
      end <= Date.now(),
  );
  const verifySource = (reference) =>
    assert(sealedBytes(root, reference).length > 0, "empty evidence source");
  if (["course", "rehearsal", "release"].includes(group)) verifySource(report.source);
  const checks = { course, quality, recovery, load, restore, rehearsal, release: verifyRelease };
  return checks[group](report.observations, report, plan, verifySource);
}
