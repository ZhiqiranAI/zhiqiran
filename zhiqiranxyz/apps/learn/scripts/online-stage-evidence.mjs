import assert from "node:assert/strict";
import { readLocalEvidence } from "./delivery-policy.mjs";
import { sha256 } from "./delivery-scope.mjs";
import prompts from "../../tool/quality/prompt-workshop-v1.json" with { type: "json" };
import qa from "../../tool/acceptance/document-qa-cases.v1.json" with { type: "json" };
import { verifyQaCase } from "../../tool/acceptance/document-qa-quality.mjs";

import { groups } from "./online-stage-groups.mjs";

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
function read(root, reference) {
  const bytes = readLocalEvidence(root, reference?.file);
  assert.equal(
    sha256(bytes),
    reference.sha256,
    "target evidence digest mismatch",
  );
  return JSON.parse(bytes);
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
  assert.equal(plan.isolation, "non-production");
  present(plan.approvedBy);
  present(plan.targetId);
  exact(plan.groups, groups[receipt.task]);
  assert(time(plan.startsAt) < time(plan.endsAt), "invalid execution window");
  if (preflightTime !== undefined)
    assert(
      preflightTime >= time(plan.startsAt) && preflightTime < time(plan.endsAt),
      "authorization outside execution window",
    );
  return plan;
}

function course(data) {
  assert.equal(data.subject, "prompt-basics");
  const { guest, unpaid, entitled, submission, feedback, retest, exported } =
    data;
  assert.equal(guest.state, "ready");
  assert.equal(guest.lesson.id, "prompt-basics.what-is-a-prompt");
  assert.equal(data.lockedLessonId, "prompt-basics.model-demo");
  assert.equal(unpaid.state, "purchase_required");
  assert(!("lesson" in unpaid) && !("continuationEnrollmentId" in unpaid));
  assert.equal(entitled.state, "ready");
  assert.equal(entitled.lesson.id, "prompt-basics.model-demo");
  assert(entitled.lesson.study.video.segments.length > 0);
  assert.equal(data.third.state, "ready");
  assert.equal(data.third.lesson.id, "prompt-basics.rewrite-a-prompt");
  for (const id of [
    submission.attemptId,
    submission.owner,
    feedback.mentor,
    retest.attemptId,
  ])
    present(id);
  assert.notEqual(feedback.mentor, submission.owner);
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
    replaced: 403,
    revoked: 403,
  });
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
  assert.equal(data.videos.length, 10);
  const viewers = new Set(data.sessions.map((s) => s.account));
  assert.equal(new Set(data.videos.map((v) => v.account)).size, 10);
  for (const video of data.videos) {
    assert(viewers.has(video.account));
    assert.equal(video.height, 720);
    assert(number(video.durationSeconds) >= 600);
    assert(number(video.bitrateMbps) > 0);
    assert.equal(video.captionsLoaded, true);
    assert(time(video.startedAt) <= start && time(video.endedAt) >= end);
  }
  present(data.browser);
  present(data.network);
  present(data.videoDigest);
  assert.match(data.videoDigest, /^[a-f0-9]{64}$/);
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
    ["frame", 30, 5000],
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
    videos: data.videos.length,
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

function rehearsal(data, report) {
  present(data.migrationId);
  present(data.rollbackId);
  assert(
    time(data.migratedAt) >= time(report.startedAt) &&
      time(data.rolledBackAt) <= time(report.endedAt),
  );
  assert(time(data.migratedAt) <= time(data.rolledBackAt));
  assert.equal(data.freeLessonState, "ready");
  assert.equal(data.paidLessonState, "purchase_required");
  assert.equal(data.checkoutEnabled, false);
  assert.equal(data.oldWorkerLeases, 0);
  for (const key of ["adp", "retiredPath", "revokedOriginal"])
    assert([403, 404].includes(data.statuses[key]));
  for (const key of ["prompt", "qa"]) present(data.completedToolRuns[key]);
  assert.notEqual(data.completedToolRuns.prompt, data.completedToolRuns.qa);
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
  const checks = { course, quality, recovery, load, restore, rehearsal };
  return checks[group](report.observations, report);
}
