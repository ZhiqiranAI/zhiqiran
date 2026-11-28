import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";
let f: Awaited<ReturnType<typeof fixture>>,
  api: Awaited<ReturnType<typeof seedReviews>>,
  dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "learn-reviews-"));
  f = await fixture(path.join(dir, "db"));
}, 20000);
afterAll(async () => {
  await f.pg.close();
  await rm(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  api = await seedReviews(f, dir);
});
it("L20302-BOOT additive review schema initializes with private facades", async () => {
  const { safeReturnTo, readConfig } =
    await import("../src/server/auth.server");
  const config = readConfig({
    LEARN_ADAPTER_MODE: "fixture",
    LEARN_ORIGIN: "http://127.0.0.1:3020",
  });
  for (const url of ["/mentor/reviews", "/manage/reviews"])
    expect(safeReturnTo(url, config)).toBe(config.origin + url);
  for (const url of [
    "/mentor/reviews/unknown",
    "https://foreign.invalid/mentor/reviews",
  ])
    expect(() => safeReturnTo(url, config)).toThrow();
  expect(
    (
      await f.pg.query<{ name: string | null }>(
        "SELECT to_regclass('public.learn_reviews')name",
      )
    ).rows[0].name,
  ).toBe("learn_reviews");
});
it("L20302-RULE actual immutable submission is evaluated by frozen deterministic rule rather than a supplied passing result", async () => {
  const pass = await api.start("study.rule");
  await api.submit(pass);
  expect((await api.attempts.read(person(), pass)).decision).toBe("passed");
  const fail = await api.start("study.rule");
  await api.submit(fail, "未包含指定关键事实");
  expect((await api.attempts.read(person(), fail)).decision).toBe("failed");
  const s = await api.reviews.status(person(), pass);
  expect(s.feedback[0].method).toBe("rule");
  expect(s.feedback[0].reason).toContain("evidence-rule-v1");
  expect(s.feedback[0].evidenceRefs[0]).toMatchObject({ kind: "submission" });
});
it("L20302-MENTOR only actual submitted evidence is auto assigned and pending never satisfies the mentor prerequisite", async () => {
  const id = await api.start();
  expect(await api.reviews.queue(person("teacher"))).toEqual([]);
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  await api.submit(id);
  expect((await api.reviews.queue(person("teacher")))[0].attemptId).toBe(id);
  expect((await api.attempts.read(person(), id)).decision).toBe(
    "pending_mentor",
  );
  const v = await api.pre.view(person(), "study", {
    kind: "self_paced",
    enrollmentId: "study-u1",
  });
  expect(v.tasks.find((t) => t.id === "study.mentor")!.satisfied).toBe(false);
});
it("L20302-DECISION assigned human confirmation and rejection append immutable feedback with actual evidence and no admin forced pass", async () => {
  const id = await api.start();
  await api.submit(id);
  await expect(
    api.reviews.decide(person("manager"), id, await api.decision(id)),
  ).rejects.toThrow();
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  expect((await api.attempts.read(person(), id)).decision).toBe(
    "mentor_confirmed",
  );
  expect(
    (
      await api.pre.view(person(), "study", {
        kind: "self_paced",
        enrollmentId: "study-u1",
      })
    ).tasks.find((t) => t.id === "study.mentor")!.satisfied,
  ).toBe(true);
  const original = await api.attempts.read(person(), id);
  await api.reviews.decide(
    person("teacher"),
    id,
    await api.decision(id, "teacher", {
      result: "rejected",
      reason: "纠正先前漏查：原件未覆盖异常路径",
    }),
  );
  const s = await api.reviews.status(person(), id);
  expect(s.feedback).toHaveLength(2);
  expect(s.feedback[1].supersedesId).toBe(s.feedback[0].id);
  expect(s.currentResult).toBe("rejected");
  expect((await api.attempts.read(person(), id)).text).toBe(original.text);
  expect(
    (
      await api.pre.view(person(), "study", {
        kind: "self_paced",
        enrollmentId: "study-u1",
      })
    ).tasks.find((t) => t.id === "study.mentor")!.satisfied,
  ).toBe(false);
});
it("L20302-SLA two published working days freeze per individual submission with a sample holiday and exact overdue escalation once", async () => {
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-06T04:15:00Z'",
  );
  const id = await api.start();
  await api.submit(id);
  let s = await api.reviews.status(person(), id);
  expect(new Date(s.queue!.dueAt).toISOString()).toBe(
    "2026-11-11T04:15:00.000Z",
  );
  expect(s.queue!.workingDays).toBe(2);
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-11T04:14:59Z'",
  );
  expect(await api.reviews.sweep()).toBe(0);
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-11T04:15:00Z'",
  );
  expect(await api.reviews.sweep()).toBe(1);
  expect(await api.reviews.sweep()).toBe(0);
  s = await api.reviews.status(person(), id);
  expect(s.queue!.state).toBe("escalated");
  expect(
    (await api.reviews.admin(person("manager"))).queue[0].escalatedAt,
  ).not.toBeNull();
  expect(
    (await f.pg.query("SELECT * FROM learn_review_notifications")).rows,
  ).toHaveLength(1);
});
it("L20302-PRIVACY owner sees published feedback and actual status while internal notes and all unrelated drafts remain inaccessible", async () => {
  const draft = await api.start(),
    id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const owner = await api.reviews.status(person(), id);
  expect(JSON.stringify(owner)).not.toContain("内部复核");
  expect(JSON.stringify(owner)).not.toContain("internalNote");
  await expect(api.reviews.status(person("u2"), id)).rejects.toThrow();
  await expect(api.reviews.read(person("teacher"), draft)).rejects.toThrow();
  await expect(api.reviews.read(person("u2"), id)).rejects.toThrow();
  expect(
    (await api.reviews.read(person("teacher"), id)).feedback[0].internalNote,
  ).toContain("内部复核");
});
it("L20302-CORRECTION stale human pages lose CAS and replay of the original UUID cannot overwrite a later correction", async () => {
  const id = await api.start();
  await api.submit(id);
  const one = await api.decision(id);
  await api.reviews.decide(person("teacher"), id, one);
  await expect(
    api.reviews.decide(person("teacher"), id, {
      ...one,
      requestId: randomUUID(),
      result: "rejected",
    }),
  ).rejects.toThrow();
  await api.reviews.decide(
    person("teacher"),
    id,
    await api.decision(id, "teacher", {
      result: "rejected",
      reason: "纠正漏查",
    }),
  );
  const before = await api.reviews.status(person(), id);
  expect((await api.reviews.decide(person("teacher"), id, one)).replayed).toBe(
    true,
  );
  expect(await api.reviews.status(person(), id)).toEqual(before);
  await expect(
    api.reviews.decide(person("teacher"), id, { ...one, result: "rejected" }),
  ).rejects.toThrow();
});
it("L20302-REASSIGN explicit individual reassignment preserves submitted time deadline and escalation while denying the previous mentor immediately", async () => {
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-06T04:15:00Z';INSERT INTO learn_accounts(user_id)VALUES('mentor2')",
  );
  const id = await api.start();
  await api.submit(id);
  const before = (await api.reviews.status(person(), id)).queue!;
  await api.reviews.configure(person("manager"), {
    action: "assign",
    requestId: randomUUID(),
    expectedRevision: before.assignmentRevision,
    attemptId: id,
    mentorId: "mentor2",
    supervisorId: "manager",
    expiresAt: "2027-01-01T00:00:00Z",
    reason: "按个人待办调整导师",
  });
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  expect((await api.reviews.read(person("mentor2"), id)).attemptId).toBe(id);
  const after = (await api.reviews.status(person(), id)).queue!;
  expect(after.dueAt).toBe(before.dueAt);
  expect(after.submittedAt).toBe(before.submittedAt);
  await api.reviews.configure(person("manager"), {
    action: "revoke",
    requestId: randomUUID(),
    expectedRevision: after.assignmentRevision,
    attemptId: id,
    reason: "暂停这次分配",
  });
  await expect(api.reviews.read(person("mentor2"), id)).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).queue!.state).toBe(
    "unassigned",
  );
});
it("L20302-REVOKE withdrawing or expiring an assignment invalidates its human result and cannot revive an old course pass", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2027-02-01T00:00:00Z'",
  );
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).currentResult).toBeNull();
  expect(
    (
      await api.pre.view(person(), "study", {
        kind: "self_paced",
        enrollmentId: "study-u1",
      })
    ).tasks.find((t) => t.id === "study.mentor")!.satisfied,
  ).toBe(false);
});
it("L20302-REFS missing reasons blank public feedback foreign file references and invalid text ranges cannot produce human results", async () => {
  const id = await api.start();
  await api.submit(id);
  for (const extra of [
    { publicFeedback: "bad\0text" },
    { reason: "" },
    { publicFeedback: "" },
    { evidenceRefs: [] },
    { result: "passed" },
    { evidenceRefs: [{ kind: "file", fileId: randomUUID() }] },
    { evidenceRefs: [{ kind: "text", start: 0, end: 99999 }] },
    { supersedesId: randomUUID() },
  ])
    await expect(
      api.reviews.decide(
        person("teacher"),
        id,
        await api.decision(id, "teacher", extra),
      ),
    ).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).feedback).toEqual([]);
  expect(
    (await api.reviews.status(person(), id)).queue!.initialFeedbackAt,
  ).toBeNull();
});
it("L20302-INITIAL public first rejection counts as first human feedback while deadlines and late escalation history stay explicit", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(
    person("teacher"),
    id,
    await api.decision(id, "teacher", {
      result: "rejected",
      publicFeedback: "需要补充原件中的异常路径",
    }),
  );
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2027-01-01T00:00:00Z'",
  );
  expect(await api.reviews.sweep()).toBe(0);
  expect(
    (await api.reviews.status(person(), id)).queue!.initialFeedbackAt,
  ).not.toBeNull();
  expect(
    (await f.pg.query("SELECT * FROM learn_review_notifications")).rows,
  ).toEqual([]);
});
it("L20302-POLICY publication requires actual rule and mentor responsibility configuration and ordinary managers cannot configure another scope", async () => {
  await f.pg.exec(
    "DELETE FROM learn_review_policies WHERE task_id='study.mentor'",
  );
  const admin = await api.pre.admin(person("manager"), "study");
  await expect(
    api.pre.save(person("manager"), "study", {
      expectedRevision: admin.offerings[0].revision,
      expectedSourceDigest: admin.sourceDigest,
      requestId: randomUUID(),
      graph: admin.offerings[0].graph,
    }),
  ).rejects.toThrow();
  const cfg = JSON.parse(
    await readFile(
      new URL(
        "../content/fixtures/study-media/review-policies.json",
        import.meta.url,
      ),
      "utf8",
    ),
  )[1];
  cfg.mentorId = "teacher";
  cfg.supervisorId = "manager";
  await api.reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: 0,
    policy: cfg,
  });
  await expect(
    api.reviews.configure(person("u1"), {
      action: "policy",
      requestId: randomUUID(),
      expectedRevision: 1,
      policy: cfg,
    }),
  ).rejects.toThrow();
  await expect(
    api.reviews.configure(person("manager"), {
      action: "policy",
      requestId: randomUUID(),
      expectedRevision: 0,
      policy: {
        ...cfg,
        id: "global-service",
        subjectId: null,
        offeringId: null,
        taskId: null,
      },
    }),
  ).rejects.toThrow();
  const ruleTemplate = (
    await api.reviews.admin(person("manager"))
  ).policies.find((p) => p.policy.kind === "rule")!;
  await expect(
    api.reviews.configure(person("manager"), {
      action: "policy",
      requestId: randomUUID(),
      expectedRevision: 1,
      policy: {
        ...cfg,
        kind: "rule",
        rule: ruleTemplate.policy.rule,
        calendar: null,
        mentorId: null,
        supervisorId: null,
      },
    }),
  ).rejects.toThrow();
});
it("L20302-FROZEN changed deterministic policy cannot silently grade an older in-progress snapshot with new criteria", async () => {
  const id = await api.start("study.rule"),
    a = (await api.reviews.admin(person("manager"))).policies.find(
      (p) => p.policy.kind === "rule",
    )!;
  expect((await api.reviews.status(person(), id)).rule?.textIncludes).toEqual([
    "核对完成",
  ]);
  await api.reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    policy: {
      ...a.policy,
      rule: { ...a.policy.rule!, textIncludes: ["新的实质条件"] },
    },
  });
  await expect(api.submit(id)).rejects.toThrow();
  expect((await api.attempts.read(person(), id)).state).toBe("draft");
  expect((await api.attempts.read(person(), id)).text).toContain("核对完成");
});
it("L20302-SCOPE course teacher access and supervisor metadata do not grant unassigned originals or any unsent draft", async () => {
  await f.pg.exec(
    "INSERT INTO learn_accounts(user_id)VALUES('other-teacher');INSERT INTO learn_subject_grants(user_id,subject_id,surface,capability,expires_at)VALUES('other-teacher','study','teacher','read','2099-01-01')",
  );
  const id = await api.start(),
    draft = await api.start();
  await api.submit(id);
  for (const user of ["other-teacher", "manager", "u2"]) {
    await expect(api.reviews.read(person(user), id)).rejects.toThrow();
    await expect(api.reviews.read(person(user), draft)).rejects.toThrow();
  }
  expect((await api.reviews.admin(person("manager"))).queue[0].attemptId).toBe(
    id,
  );
  expect(
    JSON.stringify(await api.reviews.admin(person("manager"))),
  ).not.toContain("本人核对完成");
});
it("L20302-ROLLBACK a failed transaction leaves no partial human result receipt or first-feedback acknowledgement", async () => {
  const id = await api.start();
  await api.submit(id);
  const p = await api.decision(id);
  await expect(
    f.db.withIdentity(person("teacher"), "reviewer", async (c) => {
      await c.query("SELECT public.learn_review_decide($1,$2::jsonb)", [
        id,
        JSON.stringify(p),
      ]);
      throw Error("injected rollback");
    }),
  ).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).feedback).toEqual([]);
  expect(
    (await api.reviews.status(person(), id)).queue!.initialFeedbackAt,
  ).toBeNull();
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_prerequisite_receipts WHERE evidence_id=$1",
        [id],
      )
    ).rows,
  ).toEqual([]);
});
it("L20302-CALENDAR missing date coverage invalid zones duplicate dates and a too-short calendar reject instead of inventing a deadline", async () => {
  const cfg = (await api.reviews.admin(person("manager"))).policies.find(
    (p) => p.policy.kind === "mentor",
  )!;
  for (const calendar of [
    { ...cfg.policy.calendar!, timezone: "invalid-zone" },
    { ...cfg.policy.calendar!, days: cfg.policy.calendar!.days.slice(0, 2) },
    {
      ...cfg.policy.calendar!,
      days: [
        cfg.policy.calendar!.days[0],
        cfg.policy.calendar!.days[0],
        ...cfg.policy.calendar!.days.slice(2),
      ],
    },
  ])
    await expect(
      api.reviews.configure(person("manager"), {
        action: "policy",
        requestId: randomUUID(),
        expectedRevision: cfg.revision,
        policy: { ...cfg.policy, calendar },
      }),
    ).rejects.toThrow();
  const id = await api.start();
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2028-01-01T00:00:00Z'",
  );
  await expect(api.submit(id)).rejects.toThrow();
  expect((await api.attempts.read(person(), id)).state).toBe("draft");
});
it("L20302-DST the second working day keeps the published local wall time across daylight saving changes", async () => {
  const cfg = (await api.reviews.admin(person("manager"))).policies.find(
    (p) => p.policy.kind === "mentor",
  )!;
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-10-30T14:30:00Z'",
  );
  await api.reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: cfg.revision,
    policy: {
      ...cfg.policy,
      calendar: { ...cfg.policy.calendar!, timezone: "America/New_York" },
    },
  });
  const id = await api.start();
  await api.submit(id);
  expect(
    new Date(
      (await api.reviews.status(person(), id)).queue!.dueAt,
    ).toISOString(),
  ).toBe("2026-11-03T15:30:00.000Z");
});
it("L20302-PERSONAL independent practice is shared only after explicit owner consent and never creates a course enrollment or outcome", async () => {
  await f.pg.exec(
    "INSERT INTO learn_operations_grants VALUES('manager','2099-01-01',false)",
  );
  const cfg = (await api.reviews.admin(person("manager"))).policies.find(
    (p) => p.policy.kind === "mentor",
  )!;
  const policy = {
    ...cfg.policy,
    id: "personal.support",
    title: "已公布个人服务",
    subjectId: null,
    offeringId: null,
    taskId: null,
  };
  await api.reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: 0,
    policy,
  });
  const id = (
    await api.attempts.command(person(), null, {
      action: "create_personal",
      requestId: randomUUID(),
      goalId: "g1",
      instructions: "个人任务",
      requirements: "原件",
      rubric: "本人标准",
      allowedAssistance: "声明帮助",
    })
  ).attemptId;
  await api.submit(id);
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  await expect(
    api.reviews.configure(person("manager"), {
      action: "assign",
      requestId: randomUUID(),
      expectedRevision: 0,
      attemptId: id,
      mentorId: "teacher",
      supervisorId: "manager",
      expiresAt: "2027-01-01T00:00:00Z",
      calendarPolicyId: "personal.support",
      reason: "未获本人同意",
    }),
  ).rejects.toThrow();
  const request = {
    requestId: randomUUID(),
    policyId: policy.id,
    confirm: "REQUEST_ASSIGNED_MENTOR",
  };
  await api.reviews.request(person(), id, request);
  await api.reviews.request(person(), id, request);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  expect((await api.reviews.status(person(), id)).currentResult).toBe(
    "mentor_confirmed",
  );
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_prerequisite_receipts WHERE evidence_id=$1",
        [id],
      )
    ).rows,
  ).toEqual([]);
  expect((await api.attempts.read(person(), id)).enrollmentId).toBeNull();
});
it("L20302-ACCOUNT stopping a mentor or owner commits the account change and immediately blocks all review reads and decisions", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  await f.pg.exec(
    "UPDATE learn_accounts SET active=false WHERE user_id='teacher'",
  );
  expect(
    (
      await f.pg.query<{ active: boolean }>(
        "SELECT active FROM learn_accounts WHERE user_id='teacher'",
      )
    ).rows[0].active,
  ).toBe(false);
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).currentResult).toBeNull();
  await f.pg.exec(
    "UPDATE learn_accounts SET active=true WHERE user_id='teacher'",
  );
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  await expect(api.attempts.read(person(), id)).rejects.toThrow();
});
it("L20302-RECOVERY quarantine closes all review assignments and service admission without reviving old access when reopened", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  await f.pg.query("SELECT public.learn_recovery_lock()");
  expect(
    (
      await f.pg.query<{ revoked: boolean }>(
        "SELECT revoked FROM learn_review_assignments WHERE attempt_id=$1",
        [id],
      )
    ).rows[0].revoked,
  ).toBe(true);
  expect(
    (
      await f.pg.query<{ enabled: string }>(
        "SELECT config->>'enabled'enabled FROM learn_review_policies",
      )
    ).rows.every((p) => p.enabled === "false"),
  ).toBe(true);
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=false");
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
});
it("L20302-REPLAY-ERASE restored owner erasure removes published private notes context and replay payloads while preserving no usable grade", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const hash = (
    await f.pg.query<{ hash: string }>(
      "SELECT public.learn_private_id('u1')hash",
    )
  ).rows[0].hash;
  await f.pg.query("SELECT public.learn_recovery_lock()");
  await f.pg.query("SELECT public.learn_recovery_replay($1::jsonb)", [
    JSON.stringify({
      events: [
        {
          seq: 1,
          event: {
            table: "learn_privacy_deletions",
            operation: "UPDATE",
            row: {
              identityHash: hash,
              targetHash: hash,
              kind: "account",
              purgeAt: "2000-01-01T00:00:00Z",
              state: "purged",
            },
          },
        },
      ],
    }),
  ]);
  const raw = (
    await f.pg.query(
      "SELECT public_feedback,internal_note,reason,evidence_refs,valid FROM learn_reviews WHERE attempt_id=$1",
      [id],
    )
  ).rows[0];
  expect(raw).toEqual({
    public_feedback: "",
    internal_note: "",
    reason: "",
    evidence_refs: [],
    valid: false,
  });
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_review_contexts WHERE attempt_id=$1",
        [id],
      )
    ).rows,
  ).toEqual([]);
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
});
it("L20302-EXPORT account export contains only owner-visible review history with no internal notes or unrelated records", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const { accountData } = await import("../src/server/operations.server");
  const output = await accountData(f.db, person(), true);
  expect(
    output.attempts!.find((a) => a.id === id)!.review!.feedback[0]
      .publicFeedback,
  ).toContain("核对关键事实");
  expect(JSON.stringify(output)).not.toContain("内部复核提示");
  expect(JSON.stringify(output)).not.toContain("internalNote");
});
it("L20302-IDEMPOTENT-MIGRATION reapplying SQL024 keeps pending deadlines frozen and reviewed history intact across disk reopen", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  const before = await api.reviews.status(person(), id);
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/024-evidence-reviews.sql", import.meta.url),
      "utf8",
    ),
  );
  await f.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/025-attempt-transitions.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(await api.reviews.status(person(), id)).toEqual(before);
  await f.pg.close();
  f = await fixture(path.join(dir, "db"), false);
  const { createReviews } = await import("../src/server/reviews.server");
  expect(
    await createReviews(
      async () => f.db,
      async () => api.objects,
    ).status(person(), id),
  ).toEqual(before);
}, 30000);
it("L20302-CLOCK production clock ignores the owner-only fixture override and no Web command can set deadlines or time", async () => {
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2001-01-01T00:00:00Z'",
  );
  const now = await f.pg.transaction(async (tx) => {
    await tx.query("SELECT set_config('learn.runtime_mode','real',true)");
    return (
      await tx.query<{ equal: boolean }>(
        "SELECT public.learn_review_now()=statement_timestamp()equal",
      )
    ).rows[0].equal;
  });
  expect(now).toBe(true);
  await expect(
    api.reviews.configure(person("manager"), {
      action: "clock",
      requestId: randomUUID(),
      now: "2028-01-01T00:00:00Z",
    }),
  ).rejects.toThrow();
});
it("L20302-RULE-CORRECTION a specifically assigned mentor can correct a rule result with reason while original rule evidence remains", async () => {
  const id = await api.start("study.rule");
  await api.submit(id, "不包含必要事实");
  expect((await api.reviews.status(person(), id)).currentResult).toBe("failed");
  await api.reviews.configure(person("manager"), {
    action: "assign",
    requestId: randomUUID(),
    expectedRevision: 0,
    attemptId: id,
    mentorId: "teacher",
    supervisorId: "manager",
    expiresAt: "2027-01-01T00:00:00Z",
    calendarPolicyId: "study.mentor.policy",
    reason: "复核规则误判",
  });
  await api.reviews.decide(
    person("teacher"),
    id,
    await api.decision(id, "teacher", {
      result: "passed",
      reason: "原始文本已具备所需事实，保留原规则失败并明确人工纠正",
    }),
  );
  const state = await api.reviews.status(person(), id);
  expect(state.currentResult).toBe("passed");
  expect(state.feedback.map((r) => r.method)).toEqual(["rule", "mentor"]);
  expect(state.feedback[0].result).toBe("failed");
  const q = state.queue!;
  await api.reviews.configure(person("manager"), {
    action: "revoke",
    requestId: randomUUID(),
    expectedRevision: q.assignmentRevision,
    attemptId: id,
    reason: "撤销这次复核授权",
  });
  expect((await api.reviews.status(person(), id)).currentResult).toBeNull();
  expect(
    (
      await api.pre.view(person(), "study", {
        kind: "self_paced",
        enrollmentId: "study-u1",
      })
    ).tasks.find((t) => t.id === "study.rule")!.satisfied,
  ).toBe(false);
});
it("L20302-CONTENT revoked original task inputs stop reviewer access and late decisions while owner original remains separately readable", async () => {
  const id = await api.start();
  await api.submit(id);
  const p = await api.decision(id);
  await f.pg.exec(
    "UPDATE learn_access_bindings SET site_state='withdrawn'WHERE content_id='study.text.body'",
  );
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  await expect(api.reviews.decide(person("teacher"), id, p)).rejects.toThrow();
  expect((await api.attempts.read(person(), id)).text).toContain("核对完成");
  expect((await api.attempts.read(person(), id)).snapshotRestricted).toBe(true);
});
it("L20302-SQL actual Web role has only checked review facades while Worker cannot read evidence or manufacture results", async () => {
  const id = await api.start();
  await api.submit(id);
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime;CREATE ROLE learn_worker_runtime;",
  );
  try {
    await f.pg.exec(
      await readFile(
        new URL("../db/initialization/permissions.sql", import.meta.url),
        "utf8",
      ),
    );
    await f.pg.exec(
      "GRANT EXECUTE ON FUNCTION public.learn_attempt_read_v1(text)TO learn_web_runtime",
    );
    await f.pg.exec(
      await readFile(
        new URL(
          "../db/initialization/024-evidence-reviews.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    expect(
      (
        await f.pg.query<{ allowed: boolean }>(
          "SELECT has_function_privilege('learn_web_runtime','public.learn_attempt_read_v1(text)','EXECUTE')allowed",
        )
      ).rows[0].allowed,
    ).toBe(false);
    const web = createDatabase({
      transaction: (work) =>
        f.pg.transaction(async (tx) => {
          await tx.query("SET LOCAL ROLE learn_web_runtime");
          return work(tx as SqlConnection);
        }),
    });
    const { createReviews } = await import("../src/server/reviews.server");
    const client = createReviews(
      async () => web,
      async () => api.objects,
    );
    expect((await client.read(person("teacher"), id)).attemptId).toBe(id);
    await client.decide(person("teacher"), id, await api.decision(id));
    for (const sql of [
      "SELECT public.learn_review_assign(NULL,NULL,NULL)",
      "SELECT public.learn_review_insert(NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL)",
      "SELECT public.learn_record_mentor_result('{}')",
      "UPDATE learn_review_clock SET fixture_now=now()",
      "SELECT * FROM learn_reviews",
    ])
      await expect(
        web.withIdentity(person("teacher"), "reviewer", (c) => c.query(sql)),
      ).rejects.toThrow();
    await expect(
      f.db.withIdentity(person("teacher"), "reviewer", async (c) => {
        await c.query("SET LOCAL ROLE learn_worker_runtime");
        return c.query("SELECT public.learn_review_read($1)", [id]);
      }),
    ).rejects.toThrow();
    expect(
      await f.db.transaction(async (c) => {
        await c.query("SET LOCAL ROLE learn_worker_runtime");
        return (
          await c.query<{ data: number }>(
            "SELECT public.learn_review_escalate()data",
          )
        ).rows[0].data;
      }),
    ).toBe(0);
  } finally {
    await f.pg.exec(
      "DROP OWNED BY learn_web_runtime;DROP OWNED BY learn_worker_runtime;DROP ROLE learn_web_runtime;DROP ROLE learn_worker_runtime;",
    );
  }
});
it("L20302-FILES reviewer reads only submitted selected files after byte verification and cannot borrow another draft attachment", async () => {
  const { createHash } = await import("node:crypto");
  const bytes = Buffer.from("inert original source"),
    id = await api.start();
  const reserve = async (aid: string) => {
    const a = await api.attempts.read(person(), aid);
    return (
      await api.attempts.command(person(), aid, {
        action: "reserve",
        requestId: randomUUID(),
        expectedRevision: a.revision,
        file: {
          name: "original.js",
          size: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        },
      })
    ).fileId!;
  };
  const stream = () =>
    new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array(bytes));
        c.close();
      },
    });
  const fid = await reserve(id);
  await api.attempts.upload(person(), id, fid, stream());
  const draft = await api.start(),
    other = await reserve(draft);
  await api.attempts.upload(person(), draft, other, stream());
  await api.submit(id);
  expect(
    (await api.reviews.download(person("teacher"), id, fid)).bytes,
  ).toEqual(bytes);
  await expect(
    api.reviews.download(person("teacher"), id, other),
  ).rejects.toThrow();
  await expect(
    api.reviews.download(person("manager"), id, fid),
  ).rejects.toThrow();
  await api.reviews.decide(
    person("teacher"),
    id,
    await api.decision(id, "teacher", {
      evidenceRefs: [{ kind: "file", fileId: fid }],
    }),
  );
  expect((await api.reviews.status(person(), id)).currentResult).toBe(
    "mentor_confirmed",
  );
});
it("L20302-HTTP current session CSRF strict bounded input and per-submission authority protect actual review routes", async () => {
  const { createRuntime } = await import("../src/server/runtime.server"),
    { readConfig, createFixtureAuthority } =
      await import("../src/server/auth.server");
  const authority = createFixtureAuthority(),
    runtime = createRuntime(
      readConfig({
        LEARN_ADAPTER_MODE: "fixture",
        LEARN_ORIGIN: "http://127.0.0.1:3020",
      }),
      authority,
      fetch,
      async () => f.db,
      undefined,
      async () => api.objects,
    ),
    origin = "http://127.0.0.1:3020",
    cookie = "zr_xyz_session=" + authority.login("teacher");
  const id = await api.start();
  await api.submit(id);
  const get = await runtime.api(
    new Request(origin + "/api/mentor/reviews/" + id, { headers: { cookie } }),
  );
  expect(get.status).toBe(200);
  expect(get.headers.get("cache-control")).toContain("no-store");
  const csrf = (await get.json()).data.csrfToken;
  expect(
    (await runtime.api(new Request(origin + "/api/mentor/reviews/" + id)))
      .status,
  ).toBe(401);
  expect(
    (
      await runtime.api(
        new Request(origin + "/api/mentor/reviews/" + id, {
          headers: { cookie: "zr_xyz_session=" + authority.login("u2") },
        }),
      )
    ).status,
  ).toBe(403);
  const post = (body: string, token = csrf) =>
    runtime.api(
      new Request(origin + "/api/mentor/reviews/" + id, {
        method: "POST",
        headers: {
          cookie,
          origin,
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        body,
      }),
    );
  const p = await api.decision(id);
  expect((await post(JSON.stringify(p), "bad")).status).toBe(403);
  expect((await post(JSON.stringify({ ...p, userId: "manager" }))).status).toBe(
    400,
  );
  expect((await post("x".repeat(512001))).status).toBe(400);
  expect((await post(JSON.stringify(p))).status).toBe(200);
  const own = await runtime.api(
    new Request(origin + "/api/personal/attempts/" + id + "/feedback", {
      headers: { cookie: "zr_xyz_session=" + authority.login("u1") },
    }),
  );
  expect(own.status).toBe(200);
  expect(JSON.stringify(await own.json())).not.toContain("internalNote");
  expect(
    (
      await runtime.api(
        new Request(origin + "/api/manage/reviews?owner=u1", {
          headers: { cookie },
        }),
      )
    ).status,
  ).toBe(400);
});
it("L20302-PERSONAL-SLA an older private original begins its one human-service promise at explicit first delivery without rewriting the original submission time", async () => {
  await f.pg.exec(
    "INSERT INTO learn_operations_grants VALUES('manager','2099-01-01',false)",
  );
  const cfg = (await api.reviews.admin(person("manager"))).policies.find(
    (p) => p.policy.kind === "mentor",
  )!;
  await api.reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: 0,
    policy: {
      ...cfg.policy,
      id: "personal.time",
      subjectId: null,
      offeringId: null,
      taskId: null,
    },
  });
  const id = (
    await api.attempts.command(person(), null, {
      action: "create_personal",
      requestId: randomUUID(),
      goalId: "g1",
      instructions: "个人任务",
      requirements: "原件",
      rubric: "标准",
      allowedAssistance: "申报帮助",
    })
  ).attemptId;
  await api.submit(id);
  const original = (await api.attempts.read(person(), id)).submittedAt;
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-06T04:15:00Z'",
  );
  const p = {
    requestId: randomUUID(),
    policyId: "personal.time",
    confirm: "REQUEST_ASSIGNED_MENTOR",
  };
  await api.reviews.request(person(), id, p);
  await api.reviews.request(person(), id, p);
  const q = (await api.reviews.status(person(), id)).queue!;
  expect(new Date(q.submittedAt).toISOString()).toBe(
    "2026-11-06T04:15:00.000Z",
  );
  expect(new Date(q.dueAt).toISOString()).toBe("2026-11-11T04:15:00.000Z");
  expect((await api.attempts.read(person(), id)).submittedAt).toBe(original);
  await expect(
    api.reviews.request(person(), id, { ...p, requestId: randomUUID() }),
  ).rejects.toThrow();
});
it("L20302-LATE first public feedback after escalation preserves its actual lateness and closes only the station todo", async () => {
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-06T04:15:00Z'",
  );
  const id = await api.start();
  await api.submit(id);
  await f.pg.exec(
    "UPDATE learn_review_clock SET fixture_now='2026-11-11T04:15:00Z'",
  );
  await api.reviews.sweep();
  const before = (await api.reviews.status(person(), id)).queue!;
  await api.reviews.decide(
    person("teacher"),
    id,
    await api.decision(id, "teacher", {
      result: "rejected",
      reason: "迟到但必须保留原期限与升级事实",
    }),
  );
  const after = (await api.reviews.status(person(), id)).queue!;
  expect(after.state).toBe("answered");
  expect(after.escalatedAt).toBe(before.escalatedAt);
  expect(after.dueAt).toBe(before.dueAt);
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_review_notifications WHERE attempt_id=$1",
        [id],
      )
    ).rows[0].state,
  ).toBe("answered");
});
it("L20302-NO-SELF an explicit policy still cannot assign a learner to confirm their own original or create a partial submitted state", async () => {
  const cfg = (await api.reviews.admin(person("manager"))).policies.find(
    (p) => p.policy.kind === "mentor",
  )!;
  await api.reviews.configure(person("manager"), {
    action: "policy",
    requestId: randomUUID(),
    expectedRevision: cfg.revision,
    policy: { ...cfg.policy, mentorId: "u1" },
  });
  const id = await api.start();
  await expect(api.submit(id)).rejects.toThrow();
  expect((await api.attempts.read(person(), id)).state).toBe("draft");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_review_assignments WHERE attempt_id=$1",
        [id],
      )
    ).rows,
  ).toEqual([]);
});
it("L20302-OWNER-STOP stopping and restoring the owner never resurrects a previously shared mentor assignment", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  await f.pg.exec("UPDATE learn_accounts SET active=false WHERE user_id='u1'");
  expect(
    (
      await f.pg.query<{ revoked: boolean }>(
        "SELECT revoked FROM learn_review_assignments WHERE attempt_id=$1",
        [id],
      )
    ).rows[0].revoked,
  ).toBe(true);
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  await f.pg.exec(
    "UPDATE learn_accounts SET active=true WHERE user_id='u1';UPDATE learn_enrollments SET active=true WHERE id='study-u1'",
  );
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).currentResult).toBeNull();
});
it("L20302-GOAL-DELETE goal soft deletion hides shared evidence and withdraws current grades while restoration keeps originals without restoring grants", async () => {
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  await f.pg.exec("UPDATE learn_goals SET deleted=true WHERE id='g1'");
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  expect(
    (
      await api.pre.view(person(), "study", {
        kind: "self_paced",
        enrollmentId: "study-u1",
      })
    ).tasks.find((t) => t.id === "study.mentor")!.satisfied,
  ).toBe(false);
  await f.pg.exec("UPDATE learn_goals SET deleted=false WHERE id='g1'");
  expect((await api.attempts.read(person(), id)).text).toContain("核对完成");
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
  expect((await api.reviews.status(person(), id)).currentResult).toBeNull();
  expect((await api.reviews.status(person(), id)).feedback[0].valid).toBe(
    false,
  );
});
it("L20302-SUBMISSION original receipt and feedback are bound facts rather than ability judgments and a withdrawn receipt is not a current satisfied condition", async () => {
  const id = await api.start("study.submit");
  await api.submit(id);
  let status = await api.reviews.status(person(), id);
  expect(status.currentResult).toBe("submitted");
  expect(status.feedback[0].method).toBe("submission");
  const row = (
    await f.pg.query<{ receipt_id: string; sha: string }>(
      "SELECT r.receipt_id,p.evidence_digest sha FROM learn_reviews r JOIN learn_prerequisite_receipts p ON p.id=r.receipt_id WHERE r.attempt_id=$1",
      [id],
    )
  ).rows[0];
  expect(row.sha).toBe((await api.attempts.read(person(), id)).evidenceDigest);
  const { createPrerequisiteResults } =
    await import("../src/server/prerequisite-results.server");
  await createPrerequisiteResults(async () => f.db).withdraw(
    person(),
    row.receipt_id,
  );
  status = await api.reviews.status(person(), id);
  expect(status.currentResult).toBeNull();
  expect((await api.attempts.read(person(), id)).decision).toBe(
    "pending_submission",
  );
  expect(status.feedback[0].valid).toBe(false);
  expect(
    (
      await api.pre.view(person(), "study", {
        kind: "self_paced",
        enrollmentId: "study-u1",
      })
    ).tasks.find((t) => t.id === "study.submit")!.satisfied,
  ).toBe(false);
});
it("L20302-REAL-BOUNDARY legacy contract-only receipts cannot satisfy real-mode semantics while actual submitted and reviewed evidence can", async () => {
  const view = await api.pre.view(person(), "study", {
    kind: "self_paced",
    enrollmentId: "study-u1",
  });
  await f.pg.exec(
    "INSERT INTO learn_prerequisite_mentors VALUES('study-u1','study.mentor','teacher','2099-01-01',false)",
  );
  const { createPrerequisiteResults } =
    await import("../src/server/prerequisite-results.server");
  await createPrerequisiteResults(async () => f.db).record(person("teacher"), {
    kind: "mentor",
    enrollmentId: "study-u1",
    taskId: "study.mentor",
    graphFingerprint: view.fingerprint,
    evidenceId: "legacy-contract-only",
    evidenceDigest: "a".repeat(64),
    requestId: randomUUID(),
    result: "mentor_confirmed",
  });
  const realSatisfied = () =>
    f.pg.transaction(async (tx) => {
      await tx.query("SELECT set_config('learn.runtime_mode','real',true)");
      return (
        await tx.query<{ ok: boolean }>(
          "SELECT public.learn_prerequisite_satisfied('study-u1','study.mentor','{}')ok",
        )
      ).rows[0].ok;
    });
  expect(await realSatisfied()).toBe(false);
  const id = await api.start();
  await api.submit(id);
  await api.reviews.decide(person("teacher"), id, await api.decision(id));
  expect(await realSatisfied()).toBe(true);
});
