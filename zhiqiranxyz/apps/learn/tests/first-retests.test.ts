import { randomUUID } from "node:crypto";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createReviews } from "../src/server/reviews.server";

let f: Awaited<ReturnType<typeof fixture>>,
  api: Awaited<ReturnType<typeof seedReviews>>,
  dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "learn-first-retest-"));
  f = await fixture(path.join(dir, "db"));
}, 20000);
afterAll(async () => {
  await f.pg.close();
  await rm(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  api = await seedReviews(f, dir);
});

async function payload(id: string) {
  const status = await api.reviews.status(person(), id);
  expect(status.firstRetest?.state).toBe("ready");
  return {
    confirm: "CONFIRM_FIRST_RETEST",
    reviewId: status.headId,
    reviewRevision: status.revision,
  };
}
async function count() {
  return (await f.pg.query<{ n: number }>(
    "SELECT count(*)::integer n FROM public.learn_first_retests",
  )).rows[0].n;
}

it("L20601-OWNER explicit confirmation through the feedback API survives retries and database reopen", async () => {
  const id = await api.start("study.rule");
  expect((await api.attempts.read(person(), id)).review?.firstRetest).toEqual({ state: "unavailable" });
  await api.submit(id);
  const p = await payload(id);
  expect((await api.attempts.read(person(), id)).review?.firstRetest?.state).toBe("ready");
  expect(await count()).toBe(0);
  const origin = "http://127.0.0.1:3020";
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    authority, fetch, async () => f.db, undefined, async () => api.objects,
  );
  const url = origin + "/api/personal/attempts/" + id + "/feedback";
  const cookie = "zr_xyz_session=" + authority.login("u1");
  const get = await runtime.api(new Request(url, { headers: { cookie } }));
  expect(get.headers.get("cache-control")).toContain("no-store");
  const { csrfToken } = (await get.json()).data;
  const post = (body: object, token = csrfToken, session = cookie) =>
    runtime.api(new Request(url, {
      method: "POST",
      headers: { cookie: session, origin, "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify(body),
    }));
  expect((await post(p, "bad")).status).toBe(403);
  expect((await post(p, csrfToken, "")).status).toBe(401);
  expect((await post({ ...p, goalId: "another-goal" })).status).toBe(400);
  expect(await count()).toBe(0);
  await expect(api.reviews.confirmFirstRetest(person("u2"), id, p)).rejects.toThrow("ACCESS_DENIED");
  const responses = await Promise.all([post(p), post(p)]);
  expect(responses.map((r) => r.status)).toEqual([200, 200]);
  const [first, retry] = await Promise.all(responses.map(async (r) => (await r.json()).data));
  expect(first.state).toBe("confirmed");
  expect(first).toEqual(retry);
  expect(await count()).toBe(1);
  await f.pg.close();
  f = await fixture(path.join(dir, "db"), false);
  const reopened = createReviews(async () => f.db, async () => api.objects);
  expect((await reopened.status(person(), id)).firstRetest).toEqual(first);
});

it("L20601-FINAL mentor preliminary feedback and blank visible feedback cannot authorize confirmation", async () => {
  const id = await api.start();
  await api.submit(id);
  expect((await api.reviews.status(person(), id)).firstRetest?.state).toBe("unavailable");
  const ruleId = await api.start("study.rule");
  await api.submit(ruleId);
  const rule = await payload(ruleId);
  // Simulate a preliminary record that appears as a current result on a mentor task.
  await f.pg.query(
    "INSERT INTO learn_reviews(id,attempt_id,method,result,public_feedback,reason,evidence_refs,created_at) VALUES(gen_random_uuid()::text,$1,'rule','passed','AI初评','preliminary','[]',now())",
    [id],
  );
  await f.pg.query("UPDATE learn_review_states SET head_id=(SELECT id FROM learn_reviews WHERE attempt_id=$1),current_result='passed',revision=1 WHERE attempt_id=$1", [id]);
  const preliminary = await api.reviews.status(person(), id);
  expect(preliminary.firstRetest?.state).toBe("unavailable");
  await expect(api.reviews.confirmFirstRetest(person(), id, {
    ...rule, reviewId: preliminary.headId, reviewRevision: preliminary.revision,
  })).rejects.toThrow("DATA_CONFLICT");
  await f.pg.query("UPDATE learn_reviews SET public_feedback=' ' WHERE id=$1", [rule.reviewId]);
  expect((await api.reviews.status(person(), ruleId)).firstRetest?.state).toBe("unavailable");
  await expect(api.reviews.confirmFirstRetest(person(), ruleId, rule)).rejects.toThrow("DATA_CONFLICT");
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  expect((await api.reviews.status(person(), id)).firstRetest?.state).toBe("ready");
  expect(await count()).toBe(0);
});

it("L20601-STALE correction fences stale offers and keeps one plan across later revisions", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const old = await payload(id);
  const correct = async (result: string) =>
    api.reviews.decide(person("teacher"), id, await api.decision(id, "teacher", { result }));
  await correct("rejected");
  await expect(api.reviews.confirmFirstRetest(person(), id, old)).rejects.toThrow("DATA_CONFLICT");
  const current = await payload(id);
  expect((await api.reviews.confirmFirstRetest(person(), id, current)).state).toBe("confirmed");
  await correct("mentor_confirmed");
  const s = await api.reviews.status(person(), id);
  expect(s.firstRetest?.state).toBe("needs_review");
  await expect(api.reviews.confirmFirstRetest(person(), id, {
    ...current, reviewId: s.headId, reviewRevision: s.revision,
  })).rejects.toThrow("DATA_CONFLICT");
  expect(await count()).toBe(1);
  await f.pg.query("UPDATE learn_enrollments SET active=false WHERE id='study-u1'");
  await expect(api.reviews.confirmFirstRetest(person(), id, current)).rejects.toThrow("DATA_CONFLICT");
});

async function confirmedSchedule(id: string) {
  await api.reviews.confirmFirstRetest(person(), id, await payload(id));
  const plan = (await api.reviews.status(person(), id)).retestSchedule!;
  expect(plan.state).toBe("awaiting_schedule");
  return plan;
}

const shanghai = { dueAt: "2030-03-01T19:30+08:00", timezone: "Asia/Shanghai" };
const variant = { variant: "用另一组故障告警核对事实与处置理由", assistance: "independent" };

it("L20602-TIME validates a personal offset, DST gaps and overlaps, and freezes the original criterion", async () => {
  const id = await api.start("study.rule");
  await api.submit(id);
  const initial = await confirmedSchedule(id);
  const command = {
    confirm: "UPDATE_FIRST_RETEST", planId: initial.planId, expectedRevision: initial.revision,
    action: "schedule", reviewId: initial.reviewId, reviewRevision: initial.reviewRevision,
    ...variant,
  };
  const submit = (dueAt: string, timezone: string) =>
    api.reviews.scheduleRetest(person(), id, { ...command, dueAt, timezone });
  await expect(submit("2030-03-10T02:30-05:00", "America/New_York")).rejects.toThrow();
  await expect(submit("2030-03-10T10:30+09:00", "Asia/Shanghai")).rejects.toThrow();
  await expect(submit("2030-03-10T10:30+08:00", "Unknown/Zone")).rejects.toThrow();
  await expect(submit("2000-03-10T10:30+08:00", "Asia/Shanghai")).rejects.toThrow();
  await expect(api.reviews.scheduleRetest(person(), id, {
    ...command, ...shanghai, variant: (await api.attempts.read(person(), id)).snapshot!.instructions,
  })).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).retestSchedule).toEqual(initial);
  const plan = await submit("2030-11-03T01:30-05:00", "America/New_York");
  expect(plan).toMatchObject({
    planId: initial.planId, state: "scheduled", revision: initial.revision + 1,
    dueAt: "2030-11-03T06:30:00Z", timezone: "America/New_York", ...variant,
    criterion: (await api.attempts.read(person(), id)).snapshot!.rubric,
  });
  expect(await submit("2030-11-03T01:30-05:00", "America/New_York")).toEqual(plan);
});

it("L20602-LIFECYCLE postpones, pauses, resumes and cancels on the same ID using revision checks", async () => {
  const id = await api.start("study.rule");
  await api.submit(id);
  const first = await confirmedSchedule(id);
  const base = {
    confirm: "UPDATE_FIRST_RETEST", planId: first.planId,
    reviewId: first.reviewId, reviewRevision: first.reviewRevision,
  };
  const send = (expectedRevision: number, extra: object) =>
    api.reviews.scheduleRetest(person(), id, { ...base, expectedRevision, ...extra });
  const scheduled = await send(first.revision, { action: "schedule", ...variant, ...shanghai });
  await expect(send(scheduled.revision, { action: "postpone", ...shanghai })).rejects.toThrow();
  const later = await send(scheduled.revision, { action: "postpone", ...shanghai, dueAt: "2030-03-03T19:30+08:00" });
  const pause = { confirm: base.confirm, planId: first.planId, expectedRevision: later.revision, action: "pause" };
  const paused = await api.reviews.scheduleRetest(person(), id, pause);
  expect(paused).toMatchObject({ ...variant, state: "paused", dueAt: later.dueAt });
  expect(await api.reviews.scheduleRetest(person(), id, pause)).toEqual(paused);
  await expect(send(later.revision, { action: "resume", ...shanghai })).rejects.toThrow();
  const resumed = await send(paused.revision, { action: "resume", ...shanghai });
  const cancel = { ...pause, expectedRevision: resumed.revision, action: "cancel" };
  const cancelled = await api.reviews.scheduleRetest(person(), id, cancel);
  expect(cancelled).toMatchObject({ planId: first.planId, state: "cancelled", revision: 6 });
  expect(await api.reviews.scheduleRetest(person(), id, cancel)).toEqual(cancelled);
  await expect(send(cancelled.revision, { action: "schedule", ...variant, ...shanghai })).rejects.toThrow();
  expect(await count()).toBe(1);
});

it("L20602-REPLAN a corrected conclusion retires the old revision and HTTP confirms only the current one", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const first = await confirmedSchedule(id);
  const schedule = {
    confirm: "UPDATE_FIRST_RETEST", planId: first.planId, expectedRevision: first.revision,
    reviewId: first.reviewId, reviewRevision: first.reviewRevision,
    action: "schedule", ...shanghai, ...variant,
  };
  const old = await api.reviews.scheduleRetest(person(), id, schedule);
  await api.reviews.decide(person("teacher"), id, await api.decision(id, "teacher", { result: "rejected" }));
  const pending = (await api.reviews.status(person(), id)).retestSchedule!;
  expect(pending).toMatchObject({ planId: old.planId, state: "replan_pending", revision: old.revision + 1 });
  expect(pending.reviewId).not.toBe(old.reviewId);
  const origin = "http://127.0.0.1:3020";
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    authority, fetch, async () => f.db, undefined, async () => api.objects,
  );
  const url = origin + "/api/personal/attempts/" + id + "/feedback";
  const cookie = "zr_xyz_session=" + authority.login("u1");
  const { csrfToken } = (await (await runtime.api(new Request(url, { headers: { cookie } }))).json()).data;
  const post = (body: object, token = csrfToken) =>
    runtime.api(new Request(url, {
      method: "POST", headers: { cookie, origin, "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify(body),
    }));
  const replan = {
    ...schedule, action: "replan", expectedRevision: pending.revision, reviewId: pending.reviewId,
    reviewRevision: pending.reviewRevision, dueAt: "2030-03-04T19:30+08:00",
    variant: "在另一套日志样本中标注证据与不确定性", assistance: "original_limits",
  };
  expect((await post(schedule)).status).toBe(409);
  expect((await post(replan, "bad")).status).toBe(403);
  await expect(api.reviews.scheduleRetest(person("u2"), id, replan)).rejects.toThrow("ACCESS_DENIED");
  const response = await post(replan);
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data).toMatchObject({
    planId: old.planId, revision: pending.revision + 1, state: "scheduled",
    variant: replan.variant, assistance: replan.assistance, dueAt: "2030-03-04T11:30:00Z",
  });
  expect(await count()).toBe(1);
  await f.pg.close();
  f = await fixture(path.join(dir, "db"), false);
  const reopened = createReviews(async () => f.db, async () => api.objects);
  expect((await reopened.status(person(), id)).retestSchedule).toEqual(data);
});

async function clock(at: string) {
  await f.pg.query(
    "INSERT INTO learn_review_clock VALUES(true,$1) ON CONFLICT (id) DO UPDATE SET fixture_now=excluded.fixture_now",
    [at],
  );
}
async function duePlan(dueAt: string, task = "study.rule") {
  const id = await api.start(task);
  await api.submit(id);
  if (task === "study.mentor")
    await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const initial = await confirmedSchedule(id);
  const plan = await api.reviews.scheduleRetest(person(), id, {
    confirm: "UPDATE_FIRST_RETEST", planId: initial.planId, expectedRevision: initial.revision,
    action: "schedule", reviewId: initial.reviewId, reviewRevision: initial.reviewRevision,
    ...variant, dueAt, timezone: "UTC",
  });
  return { id, plan };
}

it("L20603-LEASE fake clock proves due boundary, lease recovery across reopen and one visible todo", async () => {
  const { createRetestWorker } = await import("../src/server/retest-worker.server");
  await clock("2026-01-01T12:00:00Z");
  const { id } = await duePlan("2026-01-01T12:05:00Z");
  const worker = createRetestWorker(async () => f.db);
  await clock("2026-01-01T12:04:59Z");
  expect(await worker.claim()).toBeNull();
  await clock("2026-01-01T12:05:00Z");
  const first = (await worker.claim())!;
  expect(first).not.toBeNull();
  expect((await api.reviews.status(person(), id)).retestTodo?.state).toBe("due");
  await f.pg.close();
  f = await fixture(path.join(dir, "db"), false);
  const reopened = createRetestWorker(async () => f.db);
  expect(await reopened.claim()).toBeNull();
  await clock("2026-01-01T12:06:00Z");
  const retried = (await reopened.claim())!;
  expect(retried).toMatchObject({ planId: first.planId, revision: first.revision });
  expect(retried.lease).not.toBe(first.lease);
  expect(await reopened.deliver(first)).toBe(false);
  expect(await reopened.deliver(retried)).toBe(true);
  expect(await reopened.deliver(retried)).toBe(false);
  expect(await reopened.claim()).toBeNull();
  const reviews = createReviews(async () => f.db, async () => api.objects);
  expect((await reviews.status(person(), id)).retestTodo?.state).toBe("open");
  expect(await reviews.retestInbox(person())).toEqual([{
    attemptId: id, dueAt: "2026-01-01T12:05:00+00:00", timezone: "UTC",
  }]);
  expect(await reviews.retestInbox(person("u2"))).toEqual([]);
});

it("L20603-RECOVERY suppresses old reminders and invalidates claimed revisions without grading overdue work", async () => {
  const { createRetestWorker } = await import("../src/server/retest-worker.server");
  await clock("2026-11-01T12:00:00Z");
  const old = await duePlan("2026-11-01T12:05:00Z");
  const recent = await duePlan("2026-11-03T12:00:00Z", "study.mentor");
  const worker = createRetestWorker(async () => f.db);
  const before = (await api.reviews.status(person(), old.id)).currentResult;
  await clock("2026-11-03T12:00:00Z");
  const claim = (await worker.claim())!;
  expect(claim.planId).toBe(recent.plan.planId);
  await api.reviews.decide(person("teacher"), recent.id, await api.decision(recent.id, "teacher", { result: "rejected" }));
  expect(await worker.deliver(claim)).toBe(false);
  expect(await worker.claim()).toBeNull();
  const overdue = await api.reviews.status(person(), old.id);
  expect(overdue.retestTodo?.state).toBe("due");
  expect(overdue.currentResult).toBe(before);
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=true");
  expect(await worker.claim()).toBeNull();
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=false");
  expect((await api.reviews.status(person(), old.id)).retestSchedule?.state).toBe("replan_pending");
  expect(await worker.claim()).toBeNull();
});

it("L20603-REVOKE changes of schedule and enrollment prevent an old lease from posting", async () => {
  const { createRetestWorker } = await import("../src/server/retest-worker.server");
  await clock("2026-01-01T12:00:00Z");
  const { id, plan } = await duePlan("2026-01-01T12:05:00Z");
  await clock("2026-01-01T12:05:00Z");
  const worker = createRetestWorker(async () => f.db);
  const job = (await worker.claim())!;
  await api.reviews.scheduleRetest(person(), id, {
    confirm: "UPDATE_FIRST_RETEST", planId: plan.planId, expectedRevision: plan.revision,
    action: "postpone", reviewId: plan.reviewId, reviewRevision: plan.reviewRevision,
    dueAt: "2026-01-01T12:06:00Z", timezone: "UTC",
  });
  expect(await worker.deliver(job)).toBe(false);
  await clock("2026-01-01T12:06:00Z");
  const next = (await worker.claim())!;
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='study-u1'");
  expect(await worker.deliver(next)).toBe(false);
  await f.pg.exec("UPDATE learn_enrollments SET active=true WHERE id='study-u1'");
  expect((await api.reviews.status(person(), id)).retestSchedule?.state).toBe("replan_pending");
  expect(await worker.claim()).toBeNull();
});

it("L20603-EVIDENCE compares actual immutable retest and transfer submissions through the owner API", async () => {
  const due = new Date(Date.now() - 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  await clock(new Date(Date.now() - 60_000).toISOString());
  const { id, plan } = await duePlan(due);
  await clock(new Date().toISOString());
  const target = await api.start("study.rule");
  const command = {
    confirm: "RECORD_PRACTICE_EVIDENCE", kind: "retest",
    targetAttemptId: target, planRevision: plan.revision,
  };
  await expect(api.reviews.recordPracticeEvidence(person(), id, command)).rejects.toThrow("DATA_CONFLICT");
  const draft = await api.attempts.read(person(), target);
  const saved = await api.attempts.command(person(), target, {
    action: "save", expectedRevision: draft.revision, requestId: randomUUID(),
    text: "核对另一组告警\n记录新的异常处置证据", links: [],
    assistance: { ...EMPTY_ASSISTANCE, elapsedMinutes: 9, toolsUsed: "无", sourceKind: "independent_retest" },
  });
  await api.attempts.command(person(), target, {
    action: "submit", expectedRevision: saved.revision, requestId: randomUUID(),
    confirm: "SUBMIT_ORIGINAL_EVIDENCE",
  });
  await expect(api.reviews.recordPracticeEvidence(person(), id, { ...command, planRevision: plan.revision + 1 })).rejects.toThrow("DATA_CONFLICT");
  await expect(api.reviews.recordPracticeEvidence(person("u2"), id, command)).rejects.toThrow("ACCESS_DENIED");
  expect(await api.reviews.recordPracticeEvidence(person(), id, command)).toMatchObject({ attemptId: target });
  expect(await api.reviews.recordPracticeEvidence(person(), id, command)).toMatchObject({ attemptId: target });
  const transfer = await api.attempts.command(person(), null, {
    action: "create_personal", requestId: randomUUID(), goalId: "g1",
    instructions: "在离线环境采用纸面记录", requirements: "提交跨情境记录",
    rubric: "确认实际变化", allowedAssistance: "公开手册",
  });
  await api.submit(transfer.attemptId, "纸面迁移的真实输出");
  await api.reviews.recordPracticeEvidence(person(), id, {
    ...command, kind: "transfer", targetAttemptId: transfer.attemptId, planRevision: null,
  });
  const origin = "http://127.0.0.1:3020";
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    authority, fetch, async () => f.db, undefined, async () => api.objects,
  );
  const get = (user = "u1") => runtime.api(new Request(origin + "/api/personal/attempts/" + id + "?evidence=1", {
    headers: { cookie: "zr_xyz_session=" + authority.login(user) },
  }));
  const response = await get();
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data.practice).toMatchObject([
    { kind: "retest", state: "available", attemptId: target, text: "核对另一组告警\n记录新的异常处置证据", conditionsChanged: false, feedback: [{ method: "rule" }] },
    { kind: "transfer", state: "available", attemptId: transfer.attemptId, text: "纸面迁移的真实输出", conditionsChanged: true },
  ]);
  expect((await get("u2")).status).toBe(403);
  expect((await api.reviews.status(person(), id)).retestTodo?.state).toBe("recorded");
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='study-u1'");
  const masked = await (await get()).json();
  expect(masked.data.practice).toEqual([{ kind: "retest", state: "missing" }, { kind: "transfer", state: "missing" }]);
});
