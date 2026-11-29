import { accountData } from "../src/server/operations.server";
import { createPrerequisiteResults } from "../src/server/prerequisite-results.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fixture, reset, person, self } from "./platform-fixture";
import { seedStudy, studyContext } from "./study-fixture";
import graphInput from "../content/fixtures/study-media/prerequisites.json";
import {
  prerequisiteGraphSchema,
  resultContractSchema,
  validateGraph,
} from "../../../packages/core/src/courses/prerequisites";
import { createStudy } from "../src/server/study.server";
import { manifestFor } from "./study-fixture";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createPersistentJobs } from "../src/server/jobs.server";
import {
  classroomContext,
  classroomCommand,
} from "./legacy-class-fixture";
import { createPrerequisites } from "../src/server/prerequisites.server";
import { currentCourse } from "../src/server/courses.server";
import { resolveAccess } from "../src/server/access.server";
let f: Awaited<ReturnType<typeof fixture>>,
  api: ReturnType<typeof createPrerequisites>,
  objects: Awaited<ReturnType<typeof seedStudy>>["objects"];
const graph = () => prerequisiteGraphSchema.parse(structuredClone(graphInput));
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => f.pg.close());
beforeEach(async () => {
  await reset(f.pg);
  const seed = await seedStudy(f);
  objects = seed.objects;
  await refreshMaps(objects);
  api = createPrerequisites(async () => f.db);
  await f.pg.exec(
    "INSERT INTO learn_prerequisite_mentors VALUES('study-u1','study.mentor','teacher','2099-01-01',false)",
  );
});
async function refreshMaps(
  objects: Awaited<ReturnType<typeof seedStudy>>["objects"],
) {
  const study = createStudy(
    async () => f.db,
    async () => objects,
  );
  for (const kind of ["text", "video", "mixed"] as const) {
    const a = await study.admin(person("manager"), "study"),
      l = a.lessons.find((l) => l.lessonId === "study." + kind)!;
    await study.save(person("manager"), "study", {
      lessonId: l.lessonId,
      expectedRevision: l.revision,
      expectedLessonDigest: l.lessonDigest,
      requestId: randomUUID(),
      manifest: manifestFor(kind),
    });
  }
}
async function publish(g = graph(), extra: Record<string, unknown> = {}) {
  const a = await api.admin(person("manager"), "study");
  return api.save(person("manager"), "study", {
    expectedRevision: a.offerings[0].revision,
    expectedSourceDigest: a.sourceDigest,
    requestId: randomUUID(),
    graph: g,
    ...extra,
  });
}
const view = (user = "u1", enrollmentId = "study-u1") =>
  api.view(person(user), "study", { kind: "self_paced", enrollmentId });
async function record(
  kind: "submission" | "rule" | "mentor",
  overrides: Record<string, unknown> = {},
) {
  const v = await view(),
    user =
      kind === "submission" ? "u1" : kind === "rule" ? "manager" : "teacher",
    p = {
      enrollmentId: "study-u1",
      taskId:
        "study." +
        { submission: "submit", rule: "rule", mentor: "mentor" }[kind],
      graphFingerprint: v.fingerprint,
      evidenceId: "evidence-" + randomUUID(),
      evidenceDigest: "a".repeat(64),
      requestId: randomUUID(),
      result:
        kind === "submission"
          ? "submitted"
          : kind === "rule"
            ? "passed"
            : "mentor_confirmed",
      ...overrides,
    };
  return f.db.withIdentity(
    person(user),
    kind === "submission" ? "learner" : "reviewer",
    async (c) =>
      (
        await c.query<{ data: { receiptId: string } }>(
          "SELECT public.learn_record_" + kind + "_result($1::jsonb)data",
          [JSON.stringify(p)],
        )
      ).rows[0].data,
  );
}
const read = (lesson = "video", context: unknown = studyContext) =>
  f.db.withIdentity(person(), "learner", (c) =>
    resolveAccess(c, {
      kind: "content",
      resourceId:
        "study." +
        lesson +
        "." +
        (lesson === "mixed" ? "body-1" : lesson === "text" ? "body" : "video"),
      action: "read",
      context: context as typeof self,
    }),
  );
it("L20103-GRAPH validates a current offering graph with a reachable ungated starting task and all three explicit result kinds", async () => {
  await publish();
  const v = await view();
  expect(v.status).toBe("ready");
  expect(v.tasks.map((t) => [t.kind, t.available, t.satisfied])).toEqual([
    ["submission", true, false],
    ["rule", false, false],
    ["mentor", false, false],
  ]);
  expect(v.lessons.map((l) => [l.lessonId, l.allowed])).toEqual([
    ["study.text", true],
    ["study.video", false],
    ["study.mixed", false],
  ]);
  await expect(read("text")).resolves.toHaveProperty("body");
  await expect(read()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20103-REFERENCES rejects duplicate missing cross-course and nonexistent task lesson or input references without replacing graph", async () => {
  await publish();
  const before = await view();
  for (const mutate of [
    (g: ReturnType<typeof graph>) => g.tasks.push(g.tasks[0]),
    (g: ReturnType<typeof graph>) => g.tasks[0].requires.push("missing"),
    (g: ReturnType<typeof graph>) =>
      g.tasks[0].requiredBlockIds.push("s1.learner"),
    (g: ReturnType<typeof graph>) => (g.tasks[0].entryLessonId = "missing"),
    (g: ReturnType<typeof graph>) =>
      g.lessonGates.push({ lessonId: "missing", taskIds: ["study.submit"] }),
  ]) {
    const g = graph();
    mutate(g);
    await expect(publish(g)).rejects.toThrow();
  }
  expect((await view()).fingerprint).toBe(before.fingerprint);
});
it("L20103-CYCLES rejects explicit cycles self-dependent starting entries and gates hiding the unique required input", async () => {
  for (const mutate of [
    (g: ReturnType<typeof graph>) => g.tasks[0].requires.push("study.rule"),
    (g: ReturnType<typeof graph>) =>
      g.lessonGates.push({ lessonId: "study.text", taskIds: ["study.submit"] }),
    (g: ReturnType<typeof graph>) =>
      g.tasks[0].requiredBlockIds.push("study.mixed.body-1"),
  ]) {
    const g = graph();
    mutate(g);
    await expect(publish(g)).rejects.toThrow();
  }
  expect((await view()).status).toBe("unconfigured");
});
it("L20103-HIDDEN actual hidden ancestors unpublished or deleted inputs and legacy conditions block graph publication", async () => {
  for (const sql of [
    "UPDATE learn_nodes SET hidden=true WHERE id='study.text.node'",
    "UPDATE learn_content_items SET site_state='draft'WHERE id='study.text.body'",
    "UPDATE learn_content_items SET deleted=true WHERE id='study.text.body'",
    'UPDATE learn_access_bindings SET personal_condition=\'[{"taskId":"missing","outcome":"passed"}]\'WHERE id=\'study.text.body.read\'',
  ]) {
    await reset(f.pg);
    const seed = await seedStudy(f);
    await refreshMaps(seed.objects);
    await f.pg.exec(sql);
    await expect(publish()).rejects.toThrow();
  }
});
it("L20103-TYPED only submission receipt unlocks its declared submission gate; rule and scoped human confirmation require their own kinds", async () => {
  await publish();
  await record("submission");
  await expect(read()).resolves.toHaveProperty("body");
  await expect(read("mixed")).rejects.toThrow();
  await record("rule");
  expect((await view()).tasks[2].available).toBe(true);
  await expect(read("mixed")).rejects.toThrow();
  await record("mentor");
  await expect(read("mixed")).resolves.toHaveProperty("body");
  expect((await view()).tasks.every((t) => t.satisfied)).toBe(true);
});
it("L20103-AI legacy passed or submitted rows AI initial assessment and wrong-kind results cannot impersonate a human decision", async () => {
  await publish();
  await f.pg.exec(
    "INSERT INTO learn_task_templates VALUES('study.mentor','study','study.online');INSERT INTO learn_task_outcomes VALUES('study-u1','study.mentor','mentor_confirmed')",
  );
  await expect(read("mixed")).rejects.toThrow();
  await expect(record("submission", { result: "passed" })).rejects.toThrow();
  await expect(
    record("mentor", { source: "ai", result: "mentor_confirmed" }),
  ).rejects.toThrow();
  expect(
    resultContractSchema.safeParse({
      kind: "ai_initial",
      result: "mentor_confirmed",
    }).success,
  ).toBe(false);
  await record("submission");
  await record("rule", { result: "failed" });
  await expect(record("mentor")).rejects.toThrow();
});
it("L20103-OWNER personal result receipts never unlock another enrollment account or cohort and teacher is not an assigned mentor", async () => {
  await f.pg.exec(
    "INSERT INTO learn_offerings VALUES('study.offline','study','offline_cohort');INSERT INTO learn_classes(id,subject_id,offering_id,access_until)VALUES('study.class','study','study.offline','2099-01-01');INSERT INTO learn_memberships(class_id,user_id,access_until)VALUES('study.class','u1','2099-01-01');INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until)VALUES('study.cohort-u1','u1','study','study.offline','offline_cohort','study.class','2099-01-01');INSERT INTO learn_class_teachers VALUES('study.class','teacher','2099-01-01',false);INSERT INTO learn_subject_grants(user_id,subject_id,surface,capability,expires_at)VALUES('teacher','study','teacher','read','2099-01-01');INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,site_state)VALUES('study.cohort-read','study','study.mixed.body-1','study.mixed.node','study.mixed','learner_delivery','study.offline','offline_cohort','learner','read','inherit_lesson','cohort','cohort','published')",
  );
  await refreshMaps(objects);
  await publish();
  let classContext = await classroomContext(
    f.db,
    person("teacher"),
    "study.class",
  );
  const session = await classroomCommand(
    f.db,
    person("teacher"),
    "study.class",
    {
      action: "create_session",
      lessonId: "study.mixed",
      title: "同账号课堂独立发放",
      scheduledAt: "2090-01-01T09:00:00Z",
      requestId: randomUUID(),
      expectedRevision: classContext.revision,
      expectedPolicy: classContext.policyFingerprint,
    },
  );
  classContext = await classroomContext(f.db, person("teacher"), "study.class");
  await classroomCommand(f.db, person("teacher"), "study.class", {
    action: "open_initial",
    sessionId: session.sessionId,
    requestId: randomUUID(),
    expectedRevision: classContext.revision,
    expectedPolicy: classContext.policyFingerprint,
  });
  await expect(
    read("mixed", {
      kind: "cohort",
      enrollmentId: "study.cohort-u1",
      classId: "study.class",
      teachingSessionId: session.sessionId,
    }),
  ).resolves.toHaveProperty("body");
  await expect(read("mixed")).rejects.toThrow();
  await record("submission");
  expect(
    (await view("u2", "study-u2")).lessons.find(
      (l) => l.lessonId === "study.video",
    )?.allowed,
  ).toBe(false);
  await expect(view("u2")).rejects.toThrow();
  await expect(
    api.view(person(), "study", { ...studyContext, classId: "class1" }),
  ).rejects.toThrow();
  await record("rule");
  await f.pg.exec("UPDATE learn_prerequisite_mentors SET revoked=true");
  await expect(record("mentor")).rejects.toThrow();
  await expect(api.admin(person("teacher"), "study")).rejects.toThrow();
  expect(
    (await accountData(f.db, person(), true)).prerequisiteReceipts,
  ).toHaveLength(2);
  expect(
    (await accountData(f.db, person("u2"), true)).prerequisiteReceipts,
  ).toEqual([]);
  await f.pg.query("SELECT public.learn_purge_person($1)", ["u1"]);
  expect(
    (await f.pg.query("SELECT user_id FROM learn_accounts WHERE user_id='u1'"))
      .rows,
  ).toEqual([]);
  const erased = (
    await f.pg.query<{
      revoked: boolean;
      evidence_id: string;
      evidence_digest: string;
    }>(
      "SELECT revoked,evidence_id,evidence_digest FROM learn_prerequisite_receipts",
    )
  ).rows;
  expect(
    erased.every(
      (r) =>
        r.revoked &&
        r.evidence_id.startsWith("erased.") &&
        r.evidence_digest === "0".repeat(64),
    ),
  ).toBe(true);
  await f.pg.query("SELECT public.learn_purge_person($1)", ["manager"]);
  expect(
    (
      await f.pg.query(
        "SELECT issuer_id FROM learn_prerequisite_receipts WHERE issuer_id='manager'",
      )
    ).rows,
  ).toEqual([]);
});
it("L20103-WITHDRAW retracting upstream evidence immediately locks descendants and replay never revives a revoked receipt", async () => {
  await publish();
  const first = await record("submission");
  await record("rule");
  await record("mentor");
  await expect(read("mixed")).resolves.toHaveProperty("body");
  await f.db.withIdentity(person(), "learner", (c) =>
    c.query("SELECT public.learn_prerequisite_withdraw($1)", [first.receiptId]),
  );
  await expect(read("mixed")).rejects.toThrow();
  expect((await view()).tasks.every((t) => !t.satisfied)).toBe(true);
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toHaveLength(3);
});
it("L20103-SOURCE source A-B-A stays held until explicit revalidation; historical results remain without becoming new-version passes", async () => {
  await publish();
  await record("submission");
  const before = await view();
  await f.pg.exec(
    "UPDATE learn_content_items SET body='changed'WHERE id='study.text.body'",
  );
  expect((await view()).status).toBe("held");
  await f.pg.exec(
    "UPDATE learn_content_items SET body='独立阅读当前文字并核对事实。'WHERE id='study.text.body'",
  );
  expect((await view()).status).toBe("held");
  await refreshMaps(objects);
  await publish();
  const after = await view();
  expect(after.fingerprint).not.toBe(before.fingerprint);
  expect(after.tasks[0].satisfied).toBe(false);
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toHaveLength(1);
  await expect(read()).rejects.toThrow();
});
it("L20103-CAS current scoped editor CAS and persistent request identity prevent stale or replayed graph drafts replacing newer state", async () => {
  const a = await api.admin(person("manager"), "study"),
    p = {
      expectedRevision: 0,
      expectedSourceDigest: a.sourceDigest,
      requestId: randomUUID(),
      graph: graph(),
    };
  await api.save(person("manager"), "study", p);
  await expect(
    api.save(person("manager"), "study", { ...p, requestId: randomUUID() }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.exec(
    "UPDATE learn_content_items SET body='changed'WHERE id='study.text.body'",
  );
  await api.save(person("manager"), "study", p);
  expect((await view()).status).toBe("held");
  await f.pg.exec(
    "UPDATE learn_course_editors SET revoked=true WHERE subject_id='study'",
  );
  await expect(api.save(person("manager"), "study", p)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
});
it("L20103-READERS current course hides locked bodies and direct task URL denies before its declared prerequisites", async () => {
  await publish();
  const c = await currentCourse(
    f.db,
    person(),
    "learner",
    "study",
    studyContext,
  );
  expect(c.lessons.find((l) => l.id === "study.video")?.blocks).toEqual([]);
  const v = await view();
  await expect(
    api.task(person(), "study", "study.rule", studyContext, v.fingerprint!),
  ).rejects.toThrow();
  expect(
    (
      await api.task(
        person(),
        "study",
        "study.submit",
        studyContext,
        v.fingerprint!,
      )
    ).workflow,
  ).toBe("contract-only-F03-pending");
  await expect(
    api.task(person(), "study", "study.submit", studyContext, "stale"),
  ).rejects.toThrow();
});
it("L20103-FORWARD repeated additive SQL preserves validated graph and recovery holds it without deleting results", async () => {
  await publish();
  await record("submission");
  const before = await view();
  await f.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/019-personal-prerequisites.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const { assertClassroomFixtureSchema } = await import(
    new URL("../scripts/fixture-schema.mjs", import.meta.url).href
  );
  await assertClassroomFixtureSchema(f.pg);
  expect((await view()).fingerprint).toBe(before.fingerprint);
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=true");
  expect(
    (await f.pg.query("SELECT state FROM learn_prerequisite_graphs")).rows[0],
  ).toMatchObject({ state: "held" });
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toHaveLength(1);
});
it("L20103-BOUNDED graph traversal rejects malformed shape and broad DAG traversal uses bounded closure rather than enumerating paths", async () => {
  const g = graph();
  validateGraph(g);
  expect(prerequisiteGraphSchema.safeParse({ ...g, owner: "u2" }).success).toBe(
    false,
  );
  const dense = graph();
  dense.tasks = Array.from({ length: 30 }, (_, i) => ({
    ...g.tasks[0],
    id: "dense." + i,
    requires: Array.from({ length: i }, (_, j) => "dense." + j),
  }));
  dense.lessonGates = [{ lessonId: "study.mixed", taskIds: ["dense.29"] }];
  await publish(dense);
  const v = await view();
  await f.pg.query(
    "INSERT INTO learn_prerequisite_receipts(id,enrollment_id,task_id,graph_fingerprint,kind,result,evidence_id,evidence_digest,issuer_id)SELECT 'dense-receipt-'||i,'study-u1','dense.'||i,$1,'submission','submitted','dense-evidence-'||i,repeat('a',64),'u1'FROM generate_series(0,29)i",
    [v.fingerprint],
  );
  expect((await view()).tasks.every((t) => t.satisfied)).toBe(true);
  g.tasks[1].requires.push(g.tasks[1].id);
  expect(() => validateGraph(g)).toThrow();
});

it("L20103-REPLAY a repeated trusted result request keeps one immutable receipt and cannot undo subsequent withdrawal", async () => {
  await publish();
  const extra = { requestId: randomUUID(), evidenceId: "same-evidence" };
  const a = await record("submission", extra);
  expect((await record("submission", extra)).receiptId).toBe(a.receiptId);
  await f.db.withIdentity(person(), "learner", (c) =>
    c.query("SELECT public.learn_prerequisite_withdraw($1)", [a.receiptId]),
  );
  await record("submission", extra);
  expect((await view()).tasks[0].satisfied).toBe(false);
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toHaveLength(1);
  await expect(
    record("submission", { ...extra, evidenceDigest: "b".repeat(64) }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
it("L20103-MENTOR-ABA removing and restoring mentor authority never revives the old human confirmation", async () => {
  await publish();
  await record("submission");
  await record("rule");
  await record("mentor");
  await f.pg.exec("UPDATE learn_prerequisite_mentors SET revoked=true");
  await expect(read("mixed")).rejects.toThrow();
  await f.pg.exec("UPDATE learn_prerequisite_mentors SET revoked=false");
  await expect(read("mixed")).rejects.toThrow();
  await record("mentor");
  await expect(read("mixed")).resolves.toHaveProperty("body");
});
it("L20103-JOBS evidence withdrawal cancels delegated jobs and adding a new result never revives the old job", async () => {
  await f.pg.exec(
    "INSERT INTO learn_access_bindings(id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce)SELECT 'study.preview',subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,audience,'preview',release_mode,condition_digest,release_nonce FROM learn_access_bindings WHERE id='study.video.video.read'",
  );
  await refreshMaps(objects);
  await publish();
  const a = await record("submission"),
    jobs = createPersistentJobs(f.db),
    job = await jobs.enqueue(person(), "learner", "preview", "graph-preview", {
      kind: "content",
      resourceId: "study.video.video",
      action: "preview",
      context: studyContext,
    });
  await f.db.withIdentity(person(), "learner", (c) =>
    c.query("SELECT public.learn_prerequisite_withdraw($1)", [a.receiptId]),
  );
  expect(
    (await f.pg.query("SELECT state FROM learn_jobs WHERE id=$1", [job.id]))
      .rows[0],
  ).toEqual({ state: "canceled" });
  await record("submission");
  expect(
    (await f.pg.query("SELECT state FROM learn_jobs WHERE id=$1", [job.id]))
      .rows[0],
  ).toEqual({ state: "canceled" });
});
it("L20103-SQL Web and Worker cannot write results or call legacy bypasses; each independent producer can execute only its own result contract", async () => {
  await publish();
  for (const role of ["web", "worker", "submission", "rule", "mentor"])
    await f.pg.exec("CREATE ROLE learn_" + role + "_runtime");
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  for (const role of ["web", "worker", "submission"])
    await expect(
      f.db.withIdentity(person(), "learner", async (c) => {
        await c.query("SET LOCAL ROLE learn_" + role + "_runtime");
        return c.query("SELECT public.learn_record_mentor_result('{}')");
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query("SET LOCAL ROLE learn_web_runtime");
      return c.query(
        "SELECT public.learn_resolve_access_pre_graph('content','study.video.video','read','{}')",
      );
    }),
  ).rejects.toThrow();
  for (const kind of ["submission", "rule", "mentor"] as const) {
    const v = await view(),
      user =
        kind === "submission" ? "u1" : kind === "rule" ? "manager" : "teacher";
    // Select the producer role BEFORE database identity initialization, matching
    // an independent real connection rather than switching after owner checks.
    const producer = createDatabase({
      transaction: (work) =>
        f.pg.transaction(async (tx) => {
          await tx.query("SET LOCAL ROLE learn_" + kind + "_runtime");
          return work(tx as SqlConnection);
        }),
    });
    await createPrerequisiteResults(async () => producer).record(person(user), {
      kind,
      enrollmentId: "study-u1",
      taskId:
        "study." +
        { submission: "submit", rule: "rule", mentor: "mentor" }[kind],
      graphFingerprint: v.fingerprint,
      evidenceId: "role-" + kind,
      evidenceDigest: "a".repeat(64),
      requestId: randomUUID(),
      result:
        kind === "submission"
          ? "submitted"
          : kind === "rule"
            ? "passed"
            : "mentor_confirmed",
    });
  }
  await expect(read("mixed")).resolves.toHaveProperty("body");
});
it("L20103-HTTP graph routes authenticate current owner and editor enforce CSRF strict context size and expose no learner outcome writer", async () => {
  await publish();
  const authority = createFixtureAuthority(),
    runtime = createRuntime(
      readConfig({
        LEARN_ADAPTER_MODE: "fixture",
        LEARN_ORIGIN: "http://127.0.0.1:3020",
      }),
      authority,
      fetch,
      async () => f.db,
    ),
    origin = "http://127.0.0.1:3020",
    cookie = "zr_xyz_session=" + authority.login("u1"),
    url =
      origin +
      "/api/learner/courses/study/prerequisites?context=" +
      encodeURIComponent(JSON.stringify(studyContext));
  expect(
    (await runtime.api(new Request(url, { headers: { cookie } }))).status,
  ).toBe(200);
  expect((await runtime.api(new Request(url))).status).toBe(401);
  expect(
    (
      await runtime.api(
        new Request(url, {
          headers: { cookie: "zr_xyz_session=" + authority.login("u2") },
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (await runtime.api(new Request(url + "&owner=u2", { headers: { cookie } })))
      .status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(
          origin +
            "/api/learner/courses/study/prerequisites/tasks/study.submit",
          {
            method: "POST",
            headers: { cookie, "content-type": "application/json" },
            body: '{"result":"passed"}',
          },
        ),
      )
    ).status,
  ).toBe(405);
  expect(
    (
      await runtime.api(
        new Request(origin + "/api/manage/courses/study/prerequisites", {
          method: "POST",
          headers: {
            cookie,
            origin,
            "content-type": "application/json",
            "x-csrf-token": "bad",
          },
          body: "{}",
        }),
      )
    ).status,
  ).toBe(403);
});
it("L20103-RUNNER complete F01 registers only current entitlement and prerequisite assertions", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(policy.selectSuite("F", "L2-F01-03").assertions).toContain(
    "L20103-GRAPH",
  );
  const full = policy.selectSuite("F", "L2-F01");
  expect(full.assertions).toHaveLength(44);
  for (const id of ["L20101-CLAIM", "L20103-SQL"])
    expect(full.assertions).toContain(id);
  expect(() => policy.selectSuite("F", "L2-F01-02")).toThrow();
  expect(() => policy.selectSuite("F", "L2-F04-01")).toThrow();
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => policy.selectSuite(stage, "L2-F01")).toThrow();
});

it("L21201-AUTH certification inventory reuses course editor authority and distinguishes stale study graphs", async () => {
  await publish();
  const inventory = () => f.db.withIdentity(person("manager"), "management", async (c) =>
    (await c.query<{ data: { steps: unknown[]; offerings: { state: string }[] } }>(
      "SELECT public.learn_certification_inventory('study') data",
    )).rows[0].data,
  );
  const first = await inventory();
  expect(first.steps).toContainEqual({
    lessonId: "study.text", stepId: "study.text.step-1", blockId: "study.text.body",
  });
  expect(first.offerings[0].state).toBe("validated");
  await f.pg.exec("UPDATE learn_prerequisite_graphs SET source_digest=repeat('0',64)");
  expect((await inventory()).offerings[0].state).toBe("stale");
  const origin = "http://127.0.0.1:3020";
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({ LEARN_ADAPTER_MODE: "fixture", LEARN_ORIGIN: origin }),
    authority, fetch, async () => f.db, undefined, async () => objects,
  );
  const url = origin + "/api/manage/courses/study/prerequisites?certification=1";
  const get = (user?: string) => runtime.api(new Request(url, {
    headers: user ? { cookie: "zr_xyz_session=" + authority.login(user) } : {},
  }));
  expect((await get()).status).toBe(401);
  expect((await get("u1")).status).toBe(403);
  expect((await get("manager")).status).toBe(404);
  await f.pg.exec(`
    INSERT INTO learn_subjects VALUES('adp-fde','认证课程空壳','fixture');
    INSERT INTO learn_course_editors VALUES('manager','adp-fde','2099-01-01',false);
  `);
  const shell = await runtime.api(new Request(url.replace("/study/", "/adp-fde/"), {
    headers: { cookie: "zr_xyz_session=" + authority.login("manager") },
  }));
  expect(shell.status).toBe(200);
  expect((await shell.json()).data).toMatchObject({
    ready: false, sourceDigest: null, spec: { certificationId: "adp-fde" },
  });
});
