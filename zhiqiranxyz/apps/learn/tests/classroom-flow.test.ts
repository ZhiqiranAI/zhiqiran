import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixture, reset, person } from "./platform-fixture";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import {
  classroomContext,
  classroomCommand,
} from "../src/server/classroom.server";
let f: Awaited<ReturnType<typeof fixture>>,
  runtime: ReturnType<typeof createRuntime>,
  cookies: Record<string, string>;
const origin = "http://127.0.0.1:3020",
  teacherUrl = (cls = "class1") => `/api/teacher/classes/${cls}/classroom`;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg
    .exec(`INSERT INTO learn_people_admins VALUES('manager','s1','2099-01-01',false);
 UPDATE learn_access_bindings SET stage_key='practice' WHERE id='stage-read';
 INSERT INTO learn_access_bindings(id,subject_id,site_state,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,stage_key) VALUES
 ('flow-file','s1','published','course-file','node','lesson','learner_delivery','offline','offline_cohort','learner','download','manual_stage','flow-condition','flow-release','practice');
 INSERT INTO learn_download_targets VALUES('flow-target','flow-file','course-file',repeat('b',64),'flow-condition','flow-approval',true);
 INSERT INTO learn_download_approvals VALUES('flow-target','flow-approval',true);`);
  const authority = createFixtureAuthority();
  runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db);
  cookies = Object.fromEntries(
    ["u1", "u2", "teacher", "manager"].map((u) => [
      u,
      "zr_xyz_session=" + authority.login(u),
    ]),
  );
  for (const cls of ["class1", "class2"])
    await manage({
      action: "class_teacher",
      classId: cls,
      userId: "teacher",
      active: true,
      accessUntil: "2098-01-01T00:00:00Z",
    });
  const issued = await manage({
    action: "invite",
    recipientId: "u2",
    classId: "class2",
    accessUntil: "2098-01-01T00:00:00Z",
    inviteUntil: "2090-01-01T00:00:00Z",
  });
  expect((await call("u2", "/api" + issued.invitationPath, {})).status).toBe(
    200,
  );
});
async function call(user: string, url: string, body?: unknown) {
  const headers: Record<string, string> = { cookie: cookies[user] };
  if (body !== undefined) {
    const session = await runtime.api(
      new Request(origin + "/api/auth/session", { headers }),
    );
    headers.origin = origin;
    headers["X-CSRF-Token"] = (await session.json()).data.csrfToken;
    headers["Content-Type"] = "application/json";
  }
  return runtime.api(
    new Request(origin + url, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}
async function data(user: string, url: string) {
  const r = await call(user, url);
  expect(r.status).toBe(200);
  return (await r.json()).data;
}
async function manage(extra: Record<string, unknown>) {
  const c = await data("manager", "/api/manage/classes");
  const r = await call("manager", "/api/manage/classes", {
    subjectId: "s1",
    expectedRevision: c.subjects[0].revision,
    ...extra,
  });
  expect(r.status).toBe(200);
  return (await r.json()).data;
}
async function input(extra: Record<string, unknown>, cls = "class1") {
  const c = await data("teacher", teacherUrl(cls));
  return {
    requestId: randomUUID(),
    expectedRevision: c.revision,
    expectedPolicy: c.policyFingerprint,
    ...extra,
  };
}
async function command(extra: Record<string, unknown>, cls = "class1") {
  const r = await call("teacher", teacherUrl(cls), await input(extra, cls));
  expect(r.status).toBe(200);
  return (await r.json()).data;
}
async function create(cls = "class1") {
  return (
    await command(
      {
        action: "create_session",
        lessonId: "lesson",
        title: "D02 " + cls,
        scheduledAt: "2090-01-01T00:00:00Z",
      },
      cls,
    )
  ).sessionId as string;
}
async function learnerPath(cls: string, session: string, user: string) {
  const c = await data(user, "/api/learner/classes");
  const enrollment = c.learner.find(
    (x: { id: string }) => x.id === cls,
  ).enrollmentId;
  return `/api/learner/classes/${cls}/sessions/${session}?enrollmentId=${enrollment}`;
}
const note = (sessionId: string) => ({
  action: "record_offline",
  sessionId,
  bindingIds: ["stage-read", "flow-file"],
  occurredAt: "2026-10-01T01:30:00Z",
  note: "按清单线下发放，自述过程；不恢复线上许可。",
  attested: true,
});
async function rights() {
  const tables = [
    "learn_accounts",
    "learn_memberships",
    "learn_enrollments",
    "learn_classes",
    "learn_sessions",
    "learn_subject_grants",
    "learn_class_teachers",
    "learn_access_bindings",
    "learn_download_targets",
    "learn_download_approvals",
    "learn_releases",
    "learn_delivery_epochs",
    "learn_delivery_grants",
    "learn_delivery_events",
    "learn_classroom_revisions",
  ];
  const snapshot: Record<string, unknown> = {};
  for (const t of tables)
    snapshot[t] = (
      await f.pg.query<{ data: unknown }>(
        `SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text),'[]') data FROM public.${t} x`,
      )
    ).rows[0].data;
  return snapshot;
}
it("F0403-FLOW connects manager invite/teacher assignment, explicit release and learner refresh under unchanged SSO session", async () => {
  const session = await create(),
    url = await learnerPath("class1", session, "u1"),
    cookie = cookies.u1;
  expect((await call("u1", url)).status).toBe(403);
  await command({ action: "open_initial", sessionId: session });
  let current = await data("u1", url);
  expect(
    current.materials.map((m: { bindingId: string }) => m.bindingId),
  ).toEqual(["cohort-read"]);
  await command({
    action: "release_stage",
    sessionId: session,
    stageKey: "practice",
  });
  current = await data("u1", url);
  expect(
    current.materials.map((m: { bindingId: string }) => m.bindingId),
  ).toEqual(["cohort-read", "flow-file", "stage-read"]);
  expect(cookies.u1).toBe(cookie);
  expect(JSON.stringify(current)).not.toMatch(
    /teacher secret|handout|objectKey|learn\/dev/,
  );
  await command({
    action: "revoke_stage",
    sessionId: session,
    stageKey: "practice",
  });
  expect(
    (await data("u1", url)).materials.map(
      (m: { bindingId: string }) => m.bindingId,
    ),
  ).toEqual(["cohort-read"]);
});
it("F0403-TWO-CLASSES independent classes and a new instance never inherit another session's manual release", async () => {
  const a = await create(),
    b = await create("class2"),
    next = await create();
  for (const [cls, id] of [
    ["class1", a],
    ["class2", b],
    ["class1", next],
  ])
    await command({ action: "open_initial", sessionId: id }, cls);
  const aUrl = await learnerPath("class1", a, "u1"),
    bUrl = await learnerPath("class2", b, "u2"),
    nextUrl = await learnerPath("class1", next, "u1");
  await command({
    action: "release_stage",
    sessionId: a,
    stageKey: "practice",
  });
  expect((await data("u1", aUrl)).materials).toHaveLength(3);
  expect((await data("u2", bUrl)).materials).toHaveLength(1);
  expect((await data("u1", nextUrl)).materials).toHaveLength(1);
  expect((await call("u2", aUrl)).status).toBe(403);
  expect((await call("u1", bUrl)).status).toBe(403);
  await command(
    { action: "release_stage", sessionId: b, stageKey: "practice" },
    "class2",
  );
  await command({ action: "revoke_stage", sessionId: a, stageKey: "practice" });
  expect((await data("u2", bUrl)).materials).toHaveLength(3);
  expect((await data("u1", aUrl)).materials).toHaveLength(1);
});
it("F0403-REPLAY interleaved duplicates preserve one event; old accepted request never revives revocation or crosses classes", async () => {
  const a = await create(),
    b = await create("class2");
  await command({ action: "open_initial", sessionId: a });
  await command({ action: "open_initial", sessionId: b }, "class2");
  const request = await input({
    action: "release_stage",
    sessionId: a,
    stageKey: "practice",
  });
  const one = await call("teacher", teacherUrl(), request);
  expect(one.status).toBe(200);
  const before = (await data("teacher", teacherUrl())).events.length;
  expect((await call("teacher", teacherUrl(), request)).status).toBe(200);
  expect((await data("teacher", teacherUrl())).events).toHaveLength(before);
  expect((await call("teacher", teacherUrl("class2"), request)).status).toBe(
    409,
  );
  await command({ action: "revoke_stage", sessionId: a, stageKey: "practice" });
  expect((await call("teacher", teacherUrl(), request)).status).toBe(200);
  expect(
    (await data("u1", await learnerPath("class1", a, "u1"))).materials,
  ).toHaveLength(1);
  await manage({
    action: "class_teacher",
    classId: "class1",
    userId: "teacher",
    active: false,
    accessUntil: "2098-01-01T00:00:00Z",
  });
  expect((await call("teacher", teacherUrl(), request)).status).toBe(403);
});
it("F0403-FACT offline notes preserve actual/recording times and do not change any permission, generation, revision or effective event", async () => {
  const session = await create(),
    url = await learnerPath("class1", session, "u1");
  const snapshot = await rights(),
    policy = await data("teacher", teacherUrl()),
    request = await input(note(session));
  const r = await call("teacher", teacherUrl(), request);
  expect(r.status).toBe(200);
  expect((await call("teacher", teacherUrl(), request)).status).toBe(200);
  expect(await rights()).toEqual(snapshot);
  const ctx = await data("teacher", teacherUrl());
  expect(ctx.policyFingerprint).toBe(policy.policyFingerprint);
  expect(ctx.offlineNotes).toHaveLength(1);
  expect(ctx.offlineNotes[0]).toMatchObject({
    actorId: "teacher",
    sessionId: session,
    bindingIds: ["stage-read", "flow-file"],
  });
  expect(Date.parse(ctx.offlineNotes[0].occurredAt)).toBeLessThan(
    Date.parse(ctx.offlineNotes[0].recordedAt),
  );
  expect((await call("u1", url)).status).toBe(403);
  await command({ action: "open_initial", sessionId: session });
  expect((await data("u1", url)).materials).toHaveLength(1);
  expect(JSON.stringify(await data("u1", url))).not.toContain("自述过程");
  await command({
    action: "release_stage",
    sessionId: session,
    stageKey: "practice",
  });
  await command({
    action: "revoke_stage",
    sessionId: session,
    stageKey: "practice",
  });
  await f.pg.exec(
    "UPDATE learn_download_approvals SET approved=false WHERE target_id='flow-target'",
  );
  const retired = await rights();
  await command(note(session));
  expect(await rights()).toEqual(retired);
  expect((await data("u1", url)).materials).toHaveLength(1);
});
it("F0403-SCOPE rejects forged role, class/session/material, future/duplicate/empty note and conflicting request without partial facts", async () => {
  const session = await create(),
    other = await create("class2"),
    good = await input(note(session));
  for (const [body, status] of [
    [{ ...good, attested: false }, 400],
    [{ ...good, bindingIds: [] }, 400],
    [{ ...good, bindingIds: ["stage-read", "stage-read"] }, 400],
    [{ ...good, bindingIds: ["teacher-read"] }, 403],
    [{ ...good, sessionId: other }, 403],
    [{ ...good, occurredAt: "2099-01-01T00:00:00Z" }, 409],
    [{ ...good, role: "teacher" }, 400],
  ] as const)
    expect((await call("teacher", teacherUrl(), body)).status).toBe(status);
  for (const role of ["manager", "u1"])
    expect((await call(role, teacherUrl(), good)).status).toBe(403);
  expect((await data("teacher", teacherUrl())).offlineNotes).toEqual([]);
  expect((await call("teacher", teacherUrl(), good)).status).toBe(200);
  expect(
    (await call("teacher", teacherUrl(), { ...good, note: "changed" })).status,
  ).toBe(409);
  expect((await data("teacher", teacherUrl("class2"))).offlineNotes).toEqual(
    [],
  );
});
it("F0403-CURRENT both cohorts share current wording, archived learners retain only previous permissions and member removal stops refresh", async () => {
  const a = await create(),
    b = await create("class2");
  await command({ action: "open_initial", sessionId: a });
  await command({ action: "open_initial", sessionId: b }, "class2");
  await manage({
    action: "class_policy",
    classId: "class2",
    state: "archived",
    alumniAccess: true,
    accessUntil: "2098-01-01T00:00:00Z",
  });
  await f.pg.exec(
    "UPDATE learn_content_items SET body='CURRENT_SHARED_FLOW',body_digest='new' WHERE id='student'",
  );
  const aUrl = await learnerPath("class1", a, "u1"),
    bUrl = await learnerPath("class2", b, "u2");
  expect((await data("u1", aUrl)).materials[0].body).toBe(
    "CURRENT_SHARED_FLOW",
  );
  expect((await data("u2", bUrl)).materials[0].body).toBe(
    "CURRENT_SHARED_FLOW",
  );
  expect((await data("u2", bUrl)).materials).toHaveLength(1);
  await manage({
    action: "member",
    classId: "class2",
    userId: "u2",
    active: false,
    accessUntil: "2098-01-01T00:00:00Z",
  });
  expect((await call("u2", bUrl)).status).toBe(403);
  expect((await data("u1", aUrl)).materials).toHaveLength(1);
});
it("F0403-PERSIST file-backed offline fact survives reopen and Web cannot bypass note/authority boundaries", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "learn-offline-"));
  let store: Awaited<ReturnType<typeof fixture>> | undefined;
  try {
    store = await fixture(folder);
    await reset(store.pg);
    await store.pg.exec(
      "INSERT INTO learn_class_teachers VALUES('class1','teacher','2099-01-01',false)",
    );
    const c = await classroomContext(store.db, person("teacher"), "class1"),
      input = {
        ...note("session1"),
        bindingIds: ["stage-read"],
        requestId: randomUUID(),
        expectedRevision: c.revision,
        expectedPolicy: c.policyFingerprint,
      };
    const first = await classroomCommand(
      store.db,
      person("teacher"),
      "class1",
      input,
    );
    await store.pg.close();
    store = await fixture(folder, false);
    expect(
      await classroomCommand(store.db, person("teacher"), "class1", input),
    ).toEqual(first);
    expect(
      (await classroomContext(store.db, person("teacher"), "class1"))
        .offlineNotes,
    ).toHaveLength(1);
    await store.pg.exec(
      "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime NOLOGIN; END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime NOLOGIN; END IF;END $$",
    );
    await store.pg.exec(
      await readFile(
        new URL("../db/initialization/permissions.sql", import.meta.url),
        "utf8",
      ),
    );
    for (const sql of [
      "UPDATE learn_offline_delivery_notes SET note='forged'",
      "SELECT learn_classroom_context_base('class1')",
    ]) {
      await expect(
        store.db.withIdentity(person("teacher"), "teacher", async (c) => {
          await c.query("SET LOCAL ROLE learn_web_runtime");
          return c.query(sql);
        }),
      ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    }
  } finally {
    await store?.pg.close();
    await rm(folder, { recursive: true, force: true });
  }
}, 20000);
