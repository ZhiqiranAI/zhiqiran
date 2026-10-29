import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import {
  fixture,
  reset,
  person,
  request,
  self,
  cohort,
} from "./platform-fixture";
import {
  classroomContext,
  classroomCommand,
  sessionMaterials,
} from "../src/server/classroom.server";
import { createLearnerAccess } from "../src/server/access.server";
import { readFile } from "node:fs/promises";
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(`
 INSERT INTO learn_class_teachers VALUES('class1','teacher','2099-01-01',false);
 UPDATE learn_access_bindings SET stage_key='practice' WHERE id='stage-read';
 INSERT INTO learn_access_bindings(id,subject_id,site_state,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,stage_key) VALUES
 ('initial-file','s1','published','course-file','node','lesson','learner_delivery','offline','offline_cohort','learner','download','inherit_lesson','ci','ri',NULL),
 ('stage-file','s1','published','course-file','node','lesson','learner_delivery','offline','offline_cohort','learner','download','manual_stage','cs','rs','practice'),
 ('other-file','s1','published','course-file','node','lesson','learner_delivery','offline','offline_cohort','learner','download','manual_stage','co','ro','answer');
 INSERT INTO learn_download_targets VALUES('initial-target','initial-file','course-file',repeat('b',64),'ci','ai',true),('stage-target','stage-file','course-file',repeat('b',64),'cs','as',true),('other-target','other-file','course-file',repeat('b',64),'co','ao',true);
 INSERT INTO learn_download_approvals VALUES('initial-target','ai',true),('stage-target','as',true),('other-target','ao',true);
 `);
});
const context = () => classroomContext(f.db, person("teacher"), "class1");
async function command(
  input: Record<string, unknown>,
  who = "teacher",
  cls = "class1",
) {
  const ctx = await context();
  return classroomCommand(f.db, person(who), cls, {
    requestId: randomUUID(),
    expectedRevision: ctx.revision,
    expectedPolicy: ctx.policyFingerprint,
    ...input,
  });
}
const materials = (sessionId = "session1") =>
  sessionMaterials(f.db, person(), {
    classId: "class1",
    sessionId,
    enrollmentId: "ec1",
  });
it("F0402-SESSION creates closed independent teaching instance, opens only initial material with course+class teacher authority", async () => {
  const made = await command({
    action: "create_session",
    lessonId: "lesson",
    title: "D02 first",
    scheduledAt: "2090-01-01T09:00:00Z",
  });
  await expect(materials(made.sessionId)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await command({ action: "open_initial", sessionId: made.sessionId });
  const rows = (await materials(made.sessionId)).materials;
  expect(rows.map((x) => x.bindingId)).toEqual(["cohort-read", "initial-file"]);
  expect(rows[0].body).toBe("student body");
  expect((await context()).events.map((e) => e.action)).toEqual([
    "create_session",
    "open_initial",
  ]);
  for (const who of ["u1", "manager"])
    await expect(
      command({ action: "close", sessionId: made.sessionId }, who),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    command({ action: "close", sessionId: "session2" }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    command(
      { action: "open_initial", sessionId: "session2" },
      "teacher",
      "class2",
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0402-STAGE releases matching body and attachment together; same file other stage/use stays closed and teacher material never offered", async () => {
  expect((await materials()).materials.map((x) => x.bindingId)).toEqual([
    "cohort-read",
    "initial-file",
  ]);
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  const read = await materials();
  expect(read.materials.map((x) => x.bindingId)).toEqual([
    "cohort-read",
    "initial-file",
    "stage-file",
    "stage-read",
  ]);
  expect(read.materials.find((x) => x.bindingId === "stage-read")?.body).toBe(
    "stage answer",
  );
  expect(JSON.stringify(read)).not.toMatch(
    /objectKey|learn\/dev|teacher secret|handout|other-file/,
  );
  await command({
    action: "revoke_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  expect((await materials()).materials.map((x) => x.bindingId)).toEqual([
    "cohort-read",
    "initial-file",
  ]);
  await expect(
    command({
      action: "release_stage",
      sessionId: "session1",
      stageKey: "teacher-read",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0402-BINDING exact binding access cannot borrow the same object's initial/other-stage approval or purpose", async () => {
  const learner = createLearnerAccess(f.db, async () => person());
  await learner.authorizeAndRead(request, {
    kind: "object",
    resourceId: "course-file",
    bindingId: "initial-file",
    action: "download",
    context: cohort,
  });
  await expect(
    learner.authorizeAndRead(request, {
      kind: "object",
      resourceId: "course-file",
      bindingId: "stage-file",
      action: "download",
      context: cohort,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await learner.authorizeAndRead(request, {
    kind: "object",
    resourceId: "course-file",
    bindingId: "stage-file",
    action: "download",
    context: cohort,
  });
  await expect(
    learner.authorizeAndRead(request, {
      kind: "object",
      resourceId: "course-file",
      bindingId: "other-file",
      action: "download",
      context: cohort,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    learner.authorizeAndRead(request, {
      kind: "object",
      resourceId: "course-file",
      bindingId: "initial-file",
      action: "preview",
      context: cohort,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0402-APPROVAL releasing never grants download approval; revoked approval removes only that file use next read", async () => {
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await f.pg.exec(
    "UPDATE learn_download_approvals SET approved=false WHERE target_id='stage-target'",
  );
  const rows = (await materials()).materials;
  expect(rows.map((x) => x.bindingId)).toContain("stage-read");
  expect(rows.map((x) => x.bindingId)).not.toContain("stage-file");
  expect(rows.map((x) => x.bindingId)).toContain("initial-file");
  await f.pg.exec(
    "UPDATE learn_download_approvals SET approved=true WHERE target_id='stage-target'",
  );
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "stage-file",
  );
});
it("F0402-ABA condition A-B-A permanently retires old grants and stale requests; fresh explicit confirmation creates new fact", async () => {
  const ctx = await context();
  const input = {
    requestId: randomUUID(),
    expectedRevision: ctx.revision,
    expectedPolicy: ctx.policyFingerprint,
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  };
  await classroomCommand(f.db, person("teacher"), "class1", input);
  await f.pg.exec(
    "UPDATE learn_access_bindings SET stage_key='changed' WHERE id='stage-read';UPDATE learn_access_bindings SET stage_key='practice' WHERE id='stage-read'",
  );
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "stage-read",
  );
  await classroomCommand(f.db, person("teacher"), "class1", input);
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "stage-read",
  );
  await expect(
    classroomCommand(f.db, person("teacher"), "class1", {
      ...input,
      requestId: randomUUID(),
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  expect((await materials()).materials.map((x) => x.bindingId)).toContain(
    "stage-read",
  );
  expect(
    (
      await f.pg.query<{ count: number }>(
        "SELECT count(*)::int count FROM learn_delivery_grants WHERE binding_id='stage-read' AND NOT active",
      )
    ).rows[0].count,
  ).toBe(1);
});
it("F0402-FILE file A-B-A retires every affected use while unrelated body remains, old approval is not revived", async () => {
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await f.pg.exec(
    "UPDATE learn_assets SET current_sha256=repeat('c',64) WHERE id='course-file';UPDATE learn_assets SET current_sha256=repeat('b',64) WHERE id='course-file'",
  );
  expect((await materials()).materials.map((x) => x.bindingId)).toEqual([
    "cohort-read",
    "stage-read",
  ]);
  await command({ action: "open_initial", sessionId: "session1" });
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "initial-file",
  );
  expect(
    (
      await f.pg.query(
        "SELECT active FROM learn_download_targets WHERE id='initial-target'",
      )
    ).rows[0],
  ).toEqual({ active: false });
});
it("F0402-HIDE hiding parent, restoring visibility and changing lesson/offering cannot revive prior initial or stage grants", async () => {
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await f.pg.exec(
    "INSERT INTO learn_nodes VALUES('parent','s1',NULL,false);UPDATE learn_nodes SET parent_id='parent' WHERE id='node'",
  );
  await command({ action: "open_initial", sessionId: "session1" });
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await f.pg.exec(
    "UPDATE learn_nodes SET hidden=true WHERE id='parent';UPDATE learn_nodes SET hidden=false WHERE id='parent'",
  );
  expect((await materials()).materials).toEqual([]);
  await command({ action: "open_initial", sessionId: "session1" });
  expect((await materials()).materials.map((x) => x.bindingId)).toContain(
    "cohort-read",
  );
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "stage-read",
  );
});
it("F0402-CURRENT new regular body inherits open lesson, new manual item stays closed; ordinary wording doesn't retire grants", async () => {
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await f.pg.exec(
    "UPDATE learn_content_items SET body='updated answer',body_digest='v2' WHERE id='stage';INSERT INTO learn_content_items VALUES('new','s1','learner','new current','v1','published',false)",
  );
  await f.pg.exec(
    `INSERT INTO learn_access_bindings(id,subject_id,site_state,content_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce) VALUES('new-regular','s1','published','new','node','lesson','learner_delivery','offline','offline_cohort','learner','read','inherit_lesson','new','new'),('new-manual','s1','published','new','node','lesson','learner_delivery','offline','offline_cohort','learner','read','manual_stage','new','new')`,
  );
  const rows = (await materials()).materials;
  expect(rows.map((x) => x.bindingId)).toContain("new-regular");
  expect(rows.map((x) => x.bindingId)).not.toContain("new-manual");
  expect(rows.find((x) => x.bindingId === "stage-read")?.body).toBe(
    "updated answer",
  );
});
it("F0402-CAS repeat command appends one fact, changed payload conflicts, close/reopen retires manual grants", async () => {
  const ctx = await context(),
    input = {
      action: "release_stage",
      requestId: randomUUID(),
      expectedRevision: ctx.revision,
      expectedPolicy: ctx.policyFingerprint,
      sessionId: "session1",
      stageKey: "practice",
    };
  const first = await classroomCommand(
    f.db,
    person("teacher"),
    "class1",
    input,
  );
  expect(
    await classroomCommand(f.db, person("teacher"), "class1", input),
  ).toEqual(first);
  expect((await context()).events).toHaveLength(1);
  await expect(
    classroomCommand(f.db, person("teacher"), "class1", {
      ...input,
      stageKey: "answer",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await command({ action: "close", sessionId: "session1" });
  await expect(materials()).rejects.toThrow();
  await command({ action: "open_initial", sessionId: "session1" });
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "stage-read",
  );
});
it("F0402-ISOLATION cannot read other class/enrollment, self-paced and member expiry do not inherit teacher permissions", async () => {
  await expect(
    sessionMaterials(f.db, person(), {
      classId: "class2",
      sessionId: "session2",
      enrollmentId: "ec1",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    sessionMaterials(f.db, person("teacher"), {
      classId: "class1",
      sessionId: "session1",
      enrollmentId: "ec1",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_memberships SET active=false WHERE class_id='class1'",
  );
  await expect(materials()).rejects.toThrow();
  expect(
    (
      await createLearnerAccess(f.db, async () => person()).authorizeAndRead(
        request,
        {
          kind: "content",
          resourceId: "student",
          action: "read",
          context: self,
        },
      )
    ).body,
  ).toBe("student body");
});
it("F0402-SQL Web cannot edit epochs/grants or call retirement/policy helpers, only named authorized endpoints", async () => {
  await f.pg.exec(
    "DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN CREATE ROLE learn_web_runtime NOLOGIN; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN CREATE ROLE learn_worker_runtime NOLOGIN; END IF; END $$",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  for (const sql of [
    "UPDATE learn_delivery_grants SET active=true",
    "UPDATE learn_delivery_epochs SET generation=1",
    "SELECT learn_retire_delivery('stage-read')",
  ]) {
    await expect(
      f.db.withIdentity(person("teacher"), "teacher", async (c) => {
        await c.query("SET LOCAL ROLE learn_web_runtime");
        return c.query(sql);
      }),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  expect(
    await f.db.withIdentity(person("teacher"), "teacher", async (c) => {
      await c.query("SET LOCAL ROLE learn_web_runtime");
      return (
        await c.query<{ data: { classId: string } }>(
          "SELECT learn_classroom_context('class1') data",
        )
      ).rows[0].data.classId;
    }),
  ).toBe("class1");
});
it("F0402-PUBLISH stages share stageKey from the actual reviewed course and publication manifest", async () => {
  const { setupPublishing, prepare, approve, publish } =
    await import("./publishing-fixture");
  const { importCourse } = await import("../src/server/courses.server");
  const setup = await setupPublishing(f);
  const block = setup.course.lessons[0].blocks.find(
    (b) => b.audience === "learner",
  )!;
  block.release = "manual_stage";
  block.stageKey = "practice";
  await importCourse(
    f.db,
    person("manager"),
    setup.course,
    setup.draft.draftDigest,
  );
  setup.plan.artifacts[0].release = "manual_stage";
  setup.plan.artifacts[0].stageKey = "practice";
  setup.plan.artifacts[0].required = false;
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await f.pg.exec(
    "INSERT INTO learn_class_teachers VALUES('publish-class','teacher','2099-01-01',false)",
  );
  const c = await classroomContext(f.db, person("teacher"), "publish-class");
  expect(c.bindings.filter((b) => b.stageKey === "practice")).toHaveLength(2);
  const create = await classroomCommand(
    f.db,
    person("teacher"),
    "publish-class",
    {
      action: "create_session",
      lessonId: block.id,
      title: "bad",
      scheduledAt: "2090-01-01T00:00:00Z",
      requestId: randomUUID(),
      expectedRevision: c.revision,
      expectedPolicy: c.policyFingerprint,
    },
  ).catch(() => null);
  expect(create).toBeNull(); // block ID is not a lesson ID.
  const doCommand = async (input: Record<string, unknown>) => {
    const ctx = await classroomContext(
      f.db,
      person("teacher"),
      "publish-class",
    );
    return classroomCommand(f.db, person("teacher"), "publish-class", {
      requestId: randomUUID(),
      expectedRevision: ctx.revision,
      expectedPolicy: ctx.policyFingerprint,
      ...input,
    });
  };
  const made = await doCommand({
    action: "create_session",
    lessonId: setup.course.lessons[0].id,
    title: "D02 current",
    scheduledAt: "2090-01-01T00:00:00Z",
  });
  await doCommand({ action: "open_initial", sessionId: made.sessionId });
  const input = {
    classId: "publish-class",
    sessionId: made.sessionId,
    enrollmentId: "publish-e1",
  };
  expect(
    (await sessionMaterials(f.db, person(), input)).materials.some(
      (m) => m.targetId === block.id,
    ),
  ).toBe(false);
  await doCommand({
    action: "release_stage",
    sessionId: made.sessionId,
    stageKey: "practice",
  });
  const material = await sessionMaterials(f.db, person(), input);
  expect(material.materials.map((m) => m.targetId)).toEqual(
    expect.arrayContaining([block.id, "publish-input"]),
  );
  // Full file-backed reopen is separately exercised below; published facts here use the same persistent tables.
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_delivery_events WHERE action='release_stage'",
      )
    ).rows,
  ).toHaveLength(1);
});
it("F0402-TOMBSTONE deleting/reinserting a binding never resets its delivery generation", async () => {
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  const previous = (await context()).bindings.find(
    (b) => b.id === "stage-read",
  )!.generation;
  await f.pg.exec(
    "CREATE TEMP TABLE saved_stage AS SELECT * FROM learn_access_bindings WHERE id='stage-read';DELETE FROM learn_access_bindings WHERE id='stage-read';INSERT INTO learn_access_bindings SELECT * FROM saved_stage;DROP TABLE saved_stage",
  );
  expect(
    (await context()).bindings.find((b) => b.id === "stage-read")!.generation,
  ).toBeGreaterThan(previous);
  expect((await materials()).materials.map((x) => x.bindingId)).not.toContain(
    "stage-read",
  );
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  expect((await materials()).materials.map((x) => x.bindingId)).toContain(
    "stage-read",
  );
});
it("F0402-REQUIRED unavailable required initial input blocks opening atomically", async () => {
  await f.pg.query(
    "INSERT INTO learn_current_courses VALUES('s1',$1::jsonb,repeat('a',64))",
    [
      JSON.stringify({
        lessons: [{ id: "lesson", requirements: { assets: ["course-file"] } }],
      }),
    ],
  );
  await f.pg.exec(
    "UPDATE learn_download_approvals SET approved=false WHERE target_id='initial-target'",
  );
  const before = (await context()).revision;
  await expect(
    command({ action: "open_initial", sessionId: "session1" }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await context()).revision).toBe(before);
  expect((await context()).events).toHaveLength(0);
});
it("F0402-API fixed routes reject anonymous, role/field forgery and cross-origin/CSRF writes", async () => {
  const { createRuntime } = await import("../src/server/runtime.server"),
    { readConfig, createFixtureAuthority } =
      await import("../src/server/auth.server");
  const authority = createFixtureAuthority(),
    runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db);
  const cookie = "zr_xyz_session=" + authority.login("teacher"),
    url = "http://127.0.0.1:3020/api/teacher/classes/class1/classroom";
  expect((await runtime.api(new Request(url))).status).toBe(401);
  const ctx = await runtime.classroom(
    new Request(url, { headers: { cookie } }),
    "class1",
  );
  const input = {
    action: "release_stage",
    requestId: randomUUID(),
    expectedRevision: ctx.revision,
    expectedPolicy: ctx.policyFingerprint,
    sessionId: "session1",
    stageKey: "practice",
  };
  const post = (
    body: unknown,
    origin = "http://127.0.0.1:3020",
    csrf = ctx.csrfToken,
  ) =>
    runtime.api(
      new Request(url, {
        method: "POST",
        headers: { cookie, origin, "X-CSRF-Token": csrf },
        body: JSON.stringify(body),
      }),
    );
  expect((await post(input, "https://evil.invalid")).status).toBe(403);
  expect((await post(input, undefined, "")).status).toBe(403);
  expect((await post({ ...input, role: "management" })).status).toBe(400);
  expect((await post(input)).status).toBe(200);
  const read = await runtime.api(
    new Request(
      "http://127.0.0.1:3020/api/learner/classes/class1/sessions/session1?enrollmentId=ec1",
      { headers: { cookie: "zr_xyz_session=" + authority.login("u1") } },
    ),
  );
  expect(read.status).toBe(200);
  expect(read.headers.get("cache-control")).toBe("private, no-store");
  expect(JSON.stringify(await read.json())).not.toMatch(
    /objectKey|teacher secret/,
  );
  await f.pg.exec("UPDATE learn_class_teachers SET revoked=true");
  expect((await post(input)).status).toBe(403);
});
it("F0402-DURABLE actual file-backed SQL close/reopen retains events, grants and idempotent command receipt", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises"),
    { tmpdir } = await import("node:os"),
    path = await import("node:path");
  const folder = await mkdtemp(path.join(tmpdir(), "learn-classroom-"));
  let store: Awaited<ReturnType<typeof fixture>> | undefined;
  try {
    store = await fixture(folder);
    await reset(store.pg);
    await store.pg.exec(
      "INSERT INTO learn_class_teachers VALUES('class1','teacher','2099-01-01',false)",
    );
    const ctx = await classroomContext(store.db, person("teacher"), "class1"),
      input = {
        action: "release_stage",
        sessionId: "session1",
        stageKey: "stage-read",
        requestId: randomUUID(),
        expectedRevision: ctx.revision,
        expectedPolicy: ctx.policyFingerprint,
      };
    const result = await classroomCommand(
      store.db,
      person("teacher"),
      "class1",
      input,
    );
    await store.pg.close();
    store = await fixture(folder, false);
    expect(
      await classroomCommand(store.db, person("teacher"), "class1", input),
    ).toEqual(result);
    expect(
      (await classroomContext(store.db, person("teacher"), "class1")).events,
    ).toHaveLength(1);
    expect(
      (
        await sessionMaterials(store.db, person(), {
          classId: "class1",
          sessionId: "session1",
          enrollmentId: "ec1",
        })
      ).materials.map((m) => m.bindingId),
    ).toContain("stage-read");
  } finally {
    await store?.pg.close();
    await rm(folder, { recursive: true, force: true });
  }
}, 20000);
it("F0402-PURPOSE same file preview and download have independent stage bindings", async () => {
  await f.pg
    .exec(`UPDATE learn_assets SET mime='image/png',preview_ready=true WHERE id='course-file';
 INSERT INTO learn_access_bindings(id,subject_id,site_state,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,stage_key) VALUES('preview-file','s1','published','course-file','node','lesson','learner_delivery','offline','offline_cohort','learner','preview','manual_stage','cp','rp','preview');`);
  const access = createLearnerAccess(f.db, async () => person());
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await expect(
    access.authorizeAndRead(request, {
      kind: "object",
      resourceId: "course-file",
      bindingId: "preview-file",
      action: "preview",
      context: cohort,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "preview",
  });
  expect(
    await access.authorizeAndRead(request, {
      kind: "object",
      resourceId: "course-file",
      bindingId: "preview-file",
      action: "preview",
      context: cohort,
    }),
  ).toMatchObject({ kind: "object", mime: "image/png" });
  await command({
    action: "revoke_stage",
    sessionId: "session1",
    stageKey: "preview",
  });
  expect(
    (await context()).sessions.find((s) => s.id === "session1")!
      .releasedBindingIds,
  ).toContain("stage-file");
});
it("F0402-TRANSITION release mode, audience scope, lesson, offering, nonce and storage-state A-B-A retire old delivery", async () => {
  await f.pg.exec(
    "INSERT INTO learn_lessons VALUES('other-lesson','s1');INSERT INTO learn_offerings VALUES('other-offline','s1','offline_cohort')",
  );
  for (const [column, before, after] of [
    ["release_mode", "manual_stage", "inherit_lesson"],
    ["purpose", "read", "preview"],
    ["lesson_id", "lesson", "other-lesson"],
    ["offering_id", "offline", "other-offline"],
    ["release_nonce", "r1", "new-nonce"],
  ]) {
    await command({
      action: "release_stage",
      sessionId: "session1",
      stageKey: "practice",
    });
    await f.pg.query(
      `UPDATE learn_access_bindings SET ${column}=$1 WHERE id='stage-read'`,
      [after],
    );
    await f.pg.query(
      `UPDATE learn_access_bindings SET ${column}=$1 WHERE id='stage-read'`,
      [before],
    );
    expect((await materials()).materials.map((m) => m.bindingId)).not.toContain(
      "stage-read",
    );
  }
  await command({
    action: "release_stage",
    sessionId: "session1",
    stageKey: "practice",
  });
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='deleted' WHERE object_key='learn/dev/objects/course.txt';UPDATE learn_storage_objects SET state='ready' WHERE object_key='learn/dev/objects/course.txt'",
  );
  expect(
    (await context()).sessions.find((s) => s.id === "session1")!
      .releasedBindingIds,
  ).not.toContain("stage-file");
  expect((await materials()).materials.map((m) => m.bindingId)).toContain(
    "stage-read",
  );
});
it("F0402-FIXTURE refuses outdated persistent fixture schemas without clearing or silently using old authorization", async () => {
  const { assertClassroomFixtureSchema } = await import(
    /* @vite-ignore */ new URL("../scripts/fixture-schema.mjs", import.meta.url)
      .href
  );
  await assertClassroomFixtureSchema(f.pg);
  const count = (await f.pg.query("SELECT * FROM learn_enrollments")).rows
    .length;
  await f.pg.exec("ALTER TABLE learn_access_bindings DROP COLUMN stage_key");
  try {
    await expect(assertClassroomFixtureSchema(f.pg)).rejects.toThrow(
      "FIXTURE_SCHEMA_OUTDATED",
    );
    expect(
      (await f.pg.query("SELECT * FROM learn_enrollments")).rows,
    ).toHaveLength(count);
  } finally {
    await f.pg.exec(
      "ALTER TABLE learn_access_bindings ADD COLUMN stage_key text",
    );
  }
});
