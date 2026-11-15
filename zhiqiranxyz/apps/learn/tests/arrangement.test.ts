import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { ArrangementOperation } from "@zhiqiranxyz/core/courses/arrangement";
import {
  publicationIssues,
  normalizeCourseReaderSearch,
} from "@zhiqiranxyz/core/courses/arrangement";
import { fixture, person } from "./platform-fixture";
import {
  setupPublishing,
  confirmInitial,
  prepare,
  approve,
  publish,
  context,
  sha,
  type Store,
} from "./publishing-fixture";
import { editArrangement } from "../src/server/arrangement.server";
import {
  draftCourse,
  importCourse,
  currentCourse,
} from "../src/server/courses.server";
import { createLearnerAccess } from "../src/server/access.server";
import {
  publicationContext,
  candidatePreview,
} from "../src/server/publishing.server";
import { createRuntime } from "../src/server/runtime.server";
import { readConfig, createFixtureAuthority } from "../src/server/auth.server";
let f: Store, setup: Awaited<ReturnType<typeof setupPublishing>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  setup = await setupPublishing(f);
});
const draft = () => draftCourse(f.db, person("manager"), "sample-inquiry");
async function edit(operation: ArrangementOperation) {
  const d = await draft();
  return editArrangement(f.db, person("manager"), "sample-inquiry", {
    expectedDigest: d.draftDigest,
    operation,
  });
}
async function save(course: Course) {
  return importCourse(
    f.db,
    person("manager"),
    course,
    (await draft()).draftDigest,
  );
}
async function openSessions() {
  await f.pg.exec(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('publish-session','publish-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',true)",
  );
}
async function readAsset(
  id: string,
  ctx: typeof context = context,
  user = "u1",
) {
  return createLearnerAccess(f.db, async () => person(user)).authorizeAndRead(
    new Request("http://127.0.0.1:3020/test"),
    { kind: "object", resourceId: id, action: "download", context: ctx },
  );
}
async function registerAsset(
  id: string,
  bytes: Buffer,
  deps: { kind: string; id: string; digest: string }[],
  mime = "application/pdf",
) {
  const digest = sha(bytes),
    key = "learn/local/" + id;
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course','sample-inquiry',$2,$3,'ready')",
    [key, digest, bytes.length],
  );
  await f.pg.query(
    "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,'sample-inquiry',$2,$3,$4,'learner')",
    [id, key, digest, mime],
  );
  for (const dep of deps)
    await f.pg.query(
      "INSERT INTO learn_artifact_dependencies VALUES($1,$2,$3,$4)",
      [id, dep.kind, dep.id, dep.digest],
    );
  await f.pg.query("SELECT public.learn_register_artifact_generation($1,$2)", [
    id,
    digest,
  ]);
  return digest;
}
function addOtherLesson(course: Course) {
  const lesson = structuredClone(course.lessons[0]);
  lesson.id = "sample-inquiry.other";
  lesson.code = "OTHER";
  lesson.title = "其他当前章节";
  lesson.blocks = lesson.blocks.slice(0, 1).map((b) => ({
    ...b,
    id: "sample-inquiry.other.body",
    markdown: "Other current body",
  }));
  course.lessons.push(lesson);
  course.nodes.push({
    ...course.nodes[0],
    id: "sample-inquiry.other-node",
    code: "OTHER",
    title: lesson.title,
    lessonId: lesson.id,
    order: 100,
  });
  return lesson;
}
it("F0303-EDIT persists add/rename/move/reparent/hide/restore/remove as draft-only operations and retains source IDs", async () => {
  const original = structuredClone(setup.course.lessons[0]);
  await edit({
    action: "add",
    title: "新分组",
    code: "GROUP",
    lessonId: null,
    parentId: null,
    audience: "learner",
  });
  let d = await draft();
  const group = d.course.nodes.find((n) => n.code === "GROUP")!;
  await edit({
    action: "add",
    title: "共享章节",
    code: "SHARED",
    lessonId: original.id,
    parentId: group.id,
    audience: "learner",
  });
  d = await draft();
  const shared = d.course.nodes.find((n) => n.code === "SHARED")!;
  await edit({
    action: "rename",
    nodeId: shared.id,
    title: "改名仍稳定",
    code: "NEW",
  });
  await edit({ action: "reparent", nodeId: shared.id, parentId: null });
  await edit({ action: "move", nodeId: shared.id, direction: "up" });
  await edit({ action: "visibility", nodeId: group.id, hidden: true });
  await edit({ action: "visibility", nodeId: group.id, hidden: false });
  await edit({ action: "remove", nodeId: shared.id });
  d = await draft();
  expect(d.course.lessons[0]).toEqual(original);
  expect(d.course.nodes.some((n) => n.id === shared.id)).toBe(false);
  expect(d.course.nodes.find((n) => n.id === group.id)!.hidden).toBe(false);
  expect(
    (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(0);
});
it("F0303-EDIT protects edit duty, stable classification, directory cycles and expected-digest conflicts", async () => {
  const d = await draft(),
    op = { action: "visibility", nodeId: d.course.nodes[0].id, hidden: true };
  await expect(
    editArrangement(f.db, person("reviewer"), "sample-inquiry", {
      expectedDigest: d.draftDigest,
      operation: op,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await edit(op as ArrangementOperation);
  await expect(
    editArrangement(f.db, person("manager"), "sample-inquiry", {
      expectedDigest: d.draftDigest,
      operation: op,
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    edit({
      action: "reparent",
      nodeId: d.course.nodes[0].id,
      parentId: d.course.nodes[0].id,
    }),
  ).rejects.toMatchObject({ code: "INVALID_ARRANGEMENT" });
  expect(
    (await draft()).course.lessons[0].blocks.find(
      (b) => b.audience === "teacher",
    )!.source.kind,
  ).toBe("teacher_manuscript");
});
it("F0303-EDIT keeps an empty directory as a draft and refuses to publish an empty course", async () => {
  await edit({ action: "remove", nodeId: setup.course.nodes[0].id });
  expect((await draft()).course.nodes).toHaveLength(0);
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "PUBLICATION_DEPENDENCY_BLOCKED",
  });
  await edit({
    action: "add",
    title: "从母稿恢复",
    code: "BACK",
    lessonId: setup.course.lessons[0].id,
    parentId: null,
    audience: "learner",
  });
  expect((await draft()).course.lessons[0].blocks).toEqual(
    setup.course.lessons[0].blocks,
  );
});
it("F0303-SQL validates hidden/missing/cyclic mandatory lessons in PostgreSQL as well as the service", async () => {
  const c = structuredClone(setup.course),
    other = addOtherLesson(c);
  c.lessons[0].requirements = { lessons: [other.id], assets: [] };
  c.nodes[1].hidden = true;
  await save(c);
  expect(publicationIssues(c, setup.plan).length).toBeGreaterThan(0);
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "PUBLICATION_DEPENDENCY_BLOCKED",
  });
  const d = await draft();
  try {
    await f.pg.exec(
      "SELECT set_config('learn.actor_id','manager',false),set_config('learn.surface','management',false)",
    );
    await expect(
      f.pg.query(
        "SELECT public.learn_prepare_publish('sample-inquiry',$1,'unpublished',$2::jsonb,'probe','probe-nonce')",
        [d.draftDigest, JSON.stringify(setup.plan)],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  } finally {
    await f.pg.exec(
      "SELECT set_config('learn.actor_id','',false),set_config('learn.surface','',false)",
    );
  }
  c.nodes[1].hidden = false;
  other.requirements = { lessons: [c.lessons[0].id], assets: [] };
  await save(c);
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "PUBLICATION_DEPENDENCY_BLOCKED",
  });
});
it("F0303-INPUT requires a mandatory visible input binding/approval and blocks current content after revocation", async () => {
  const c = structuredClone(setup.course);
  c.lessons[0].requirements = { lessons: [], assets: ["publish-input"] };
  await save(c);
  const bad = structuredClone(setup.plan);
  bad.artifacts[0].required = false;
  await expect(prepare(f, bad)).rejects.toMatchObject({
    code: "PUBLICATION_DEPENDENCY_BLOCKED",
  });
  const ready = await approve(f, await prepare(f, setup.plan));
  await publish(f, ready);
  await openSessions();
  expect(
    (await currentCourse(f.db, person(), "learner", "sample-inquiry", context))
      .lessons[0].availability,
  ).toBe("ready");
  await f.pg.exec("UPDATE learn_download_approvals SET approved=false");
  const dto = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(dto.lessons[0].availability).toBe("blocked");
  expect(dto.lessons[0].blocks).toHaveLength(0);
  await expect(
    createLearnerAccess(f.db, async () => person()).authorizeAndRead(
      new Request("http://127.0.0.1:3020/test"),
      {
        kind: "content",
        resourceId: c.lessons[0].blocks[0].id,
        action: "read",
        context,
      },
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    JSON.stringify(
      await currentCourse(f.db, person("teacher"), "teacher", "sample-inquiry"),
    ),
  ).toContain("TEACHER_ONLY_SENTINEL");
});
it("F0303-SHARED removes one path without deleting shared bytes, then denies the last hidden reference and preserves teacher classification on restoration", async () => {
  const c = structuredClone(setup.course);
  addOtherLesson(c);
  c.nodes.push({
    ...c.nodes[0],
    id: "sample-inquiry.shared",
    code: "SHARED",
    order: 20,
  });
  await save(c);
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({
    ...plan.artifacts[0],
    nodeId: "sample-inquiry.shared",
  });
  await publish(f, await approve(f, await prepare(f, plan)));
  await openSessions();
  await edit({ action: "visibility", nodeId: c.nodes[0].id, hidden: true });
  await publish(f, await approve(f, await prepare(f, plan)));
  expect(await readAsset("publish-input")).toBeTruthy();
  expect(
    (
      await currentCourse(f.db, person(), "learner", "sample-inquiry", context)
    ).nodes.some((n) => n.id === c.nodes[0].id),
  ).toBe(false);
  await edit({
    action: "visibility",
    nodeId: "sample-inquiry.shared",
    hidden: true,
  });
  await publish(f, await approve(f, await prepare(f, plan)));
  await expect(readAsset("publish-input")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_storage_objects WHERE object_key='learn/local/publish-input'",
      )
    ).rows[0].state,
  ).toBe("ready");
  await edit({
    action: "visibility",
    nodeId: "sample-inquiry.shared",
    hidden: false,
  });
  await publish(f, await approve(f, await prepare(f, plan)));
  await expect(readAsset("publish-input")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await confirmInitial(f);
  const dto = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(await readAsset("publish-input")).toBeTruthy();
  expect(JSON.stringify(dto)).not.toMatch(/TEACHER_ONLY|INTERNAL_ANSWER/);
});
it("F0303-CURRENT serves one current content to two classes including an authorized archived class without extending their rights", async () => {
  await f.pg.exec(
    "INSERT INTO learn_classes(id,subject_id,offering_id,state,alumni_access_enabled,access_until) VALUES('alumni-class','sample-inquiry','publish-offline','archived',true,'2099-01-01');INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('alumni-class','u2','2099-01-01');UPDATE learn_enrollments SET class_id='alumni-class' WHERE id='publish-e2';INSERT INTO learn_trial_test_accounts VALUES('u2','2099-01-01',false)",
  );
  const plan = structuredClone(setup.plan);
  plan.trialUsers.push({ userId: "u2", surface: "learner" });
  await publish(f, await approve(f, await prepare(f, plan)));
  await openSessions();
  await f.pg.exec(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('alumni-session','alumni-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',true)",
  );
  const alumni = {
    ...context,
    enrollmentId: "publish-e2",
    classId: "alumni-class",
    teachingSessionId: "alumni-session",
  };
  const old = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  const d = await draft();
  d.course.lessons[0].blocks[0].markdown = "CURRENT_SHARED_UPDATE";
  await save(d.course);
  await publish(f, await approve(f, await prepare(f, plan)));
  const [active, graduated] = await Promise.all([
    currentCourse(f.db, person(), "learner", "sample-inquiry", context),
    currentCourse(f.db, person("u2"), "learner", "sample-inquiry", alumni),
  ]);
  expect(active.currentDigest).toBe(graduated.currentDigest);
  expect(active.currentDigest).not.toBe(old.currentDigest);
  expect(active.lessons[0].blocks).toEqual(graduated.lessons[0].blocks);
  expect(JSON.stringify(graduated)).toContain("CURRENT_SHARED_UPDATE");
  await expect(
    currentCourse(
      f.db,
      person(),
      "learner",
      "sample-inquiry",
      context,
      old.currentDigest,
    ),
  ).rejects.toMatchObject({ code: "CONTENT_CHANGED" });
  await f.pg.exec(
    "UPDATE learn_classes SET alumni_access_enabled=false WHERE id='alumni-class'",
  );
  await expect(
    currentCourse(f.db, person("u2"), "learner", "sample-inquiry", alumni),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_classes SET alumni_access_enabled=true WHERE id='alumni-class';UPDATE learn_memberships SET access_until='2020-01-01' WHERE class_id='alumni-class'",
  );
  await expect(
    currentCourse(f.db, person("u2"), "learner", "sample-inquiry", alumni),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0303-DERIVED invalidates unchanged PDF and its ZIP transitively, prevents A -> B -> A revival and requires new generations plus approvals", async () => {
  const pdf = await readFile(
      new URL("../content/fixtures/publishing/derived.pdf", import.meta.url),
    ),
    zip = await readFile(
      new URL("../content/fixtures/publishing/bundle.zip", import.meta.url),
    );
  const sourceId = setup.course.lessons[0].blocks[0].id,
    body = setup.course.lessons[0].blocks[0].markdown;
  const pdfSha = await registerAsset("derived-pdf", pdf, [
    { kind: "content", id: sourceId, digest: sha(body) },
  ]);
  const zipSha = await registerAsset(
    "derived-zip",
    zip,
    [
      { kind: "object", id: "derived-pdf", digest: pdfSha },
      { kind: "object", id: "publish-input", digest: setup.fileSha },
    ],
    "application/zip",
  );
  const plan = structuredClone(setup.plan);
  for (const assetId of ["derived-pdf", "derived-zip"])
    plan.artifacts.push({ ...plan.artifacts[0], assetId });
  const first = await approve(f, await prepare(f, plan));
  await publish(f, first);
  await openSessions();
  expect(await readAsset("derived-pdf")).toBeTruthy();
  expect(await readAsset("derived-zip")).toBeTruthy();
  const d = await draft();
  d.course.lessons[0].blocks[0].markdown = "Updated current source";
  await save(d.course);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await expect(readAsset("derived-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(readAsset("derived-zip")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    (
      await f.pg.query<{ current_sha256: string }>(
        "SELECT current_sha256 FROM learn_assets WHERE id='derived-pdf'",
      )
    ).rows[0].current_sha256,
  ).toBe(pdfSha);
  d.course.lessons[0].blocks[0].markdown = body;
  await save(d.course);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await f.pg.query(
    "SELECT public.learn_register_artifact_generation('derived-pdf',$1)",
    [pdfSha],
  );
  await f.pg.query(
    "SELECT public.learn_register_artifact_generation('derived-zip',$1)",
    [zipSha],
  );
  const next = await prepare(f, plan);
  expect(
    next.targets.find((t) => t.assetId === "derived-pdf")!.approvalNonce,
  ).not.toBe(
    first.targets.find((t) => t.assetId === "derived-pdf")!.approvalNonce,
  );
  await expect(publish(f, await approve(f, next, false))).rejects.toMatchObject(
    { code: "DATA_CONFLICT" },
  );
  await publish(f, await approve(f, next));
  await expect(readAsset("derived-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await confirmInitial(f);
  expect(await readAsset("derived-pdf")).toBeTruthy();
  expect(await readAsset("derived-zip")).toBeTruthy();
});
it("F0303-COMPOSITE denies an approved mixed export until every included stage is released in the requesting class", async () => {
  const pdf = await readFile(
    new URL("../content/fixtures/publishing/derived.pdf", import.meta.url),
  );
  const first = setup.course.lessons[0].blocks[0],
    staged = setup.course.lessons[0].blocks.find(
      (b) => b.release === "manual_stage" && b.audience === "learner",
    )!;
  await registerAsset("mixed-pdf", pdf, [
    { kind: "content", id: first.id, digest: sha(first.markdown) },
    { kind: "content", id: staged.id, digest: sha(staged.markdown) },
  ]);
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({ ...plan.artifacts[0], assetId: "mixed-pdf" });
  await publish(f, await approve(f, await prepare(f, plan)));
  await openSessions();
  await expect(readAsset("mixed-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.exec(
    "INSERT INTO learn_releases SELECT 'publish-session',id,release_nonce,true FROM learn_access_bindings WHERE content_id='" +
      staged.id +
      "' AND audience='learner'",
  );
  expect(await readAsset("mixed-pdf")).toBeTruthy();
  await f.pg.exec("UPDATE learn_releases SET active=false");
  await expect(readAsset("mixed-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
});
it("F0303-REFERENCE refuses a hidden included binding even when another reference to the same content remains visible", async () => {
  const c = structuredClone(setup.course);
  c.nodes.push({
    ...c.nodes[0],
    id: "sample-inquiry.shared",
    code: "SHARED",
    order: 20,
  });
  await save(c);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await openSessions();
  const b = (
    await f.pg.query<{
      id: string;
      condition_digest: string;
      release_nonce: string;
    }>(
      "SELECT id,condition_digest,release_nonce FROM learn_access_bindings WHERE node_id=$1 AND content_id=$2 AND audience='learner'",
      [c.nodes[0].id, c.lessons[0].blocks[0].id],
    )
  ).rows[0];
  const bytes = await readFile(
    new URL("../content/fixtures/publishing/derived.pdf", import.meta.url),
  );
  const digest = await registerAsset("bound-pdf", bytes, [
    {
      kind: "content",
      id: c.lessons[0].blocks[0].id,
      digest: sha(c.lessons[0].blocks[0].markdown),
    },
  ]);
  await f.pg.query(
    "INSERT INTO learn_artifact_use_dependencies VALUES('bound-pdf',$1,$2,$3)",
    [b.id, b.condition_digest, b.release_nonce],
  );
  await f.pg.query(
    "SELECT public.learn_register_artifact_generation('bound-pdf',$1)",
    [digest],
  );
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({
    ...plan.artifacts[0],
    assetId: "bound-pdf",
    nodeId: "sample-inquiry.shared",
  });
  await publish(f, await approve(f, await prepare(f, plan)));
  expect(await readAsset("bound-pdf")).toBeTruthy();
  await f.pg.query("UPDATE learn_nodes SET hidden=true WHERE id=$1", [
    c.nodes[0].id,
  ]);
  expect(
    await createLearnerAccess(f.db, async () => person()).authorizeAndRead(
      new Request("http://127.0.0.1:3020/test"),
      {
        kind: "content",
        resourceId: c.lessons[0].blocks[0].id,
        action: "read",
        context,
      },
    ),
  ).toBeTruthy();
  await expect(readAsset("bound-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
});
it("F0303-HISTORY rejects history selectors and old published candidates, supports stable current node links and stale-write detection", async () => {
  const first = await approve(f, await prepare(f, setup.plan));
  await publish(f, first);
  await openSessions();
  await expect(
    candidatePreview(
      f.db,
      person("reviewer"),
      "sample-inquiry",
      first.id,
      first.candidateDigest,
      "management",
    ),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.exec(`
    INSERT INTO learn_offerings VALUES('history-online','sample-inquiry','self_paced_online');
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_until)
    VALUES('history-e1','u1','sample-inquiry','history-online','self_paced_online','2099-01-01');
  `);
  const online = { kind: "self_paced", enrollmentId: "history-e1" };
  const authority = createFixtureAuthority(),
    runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db),
    cookie = "zr_xyz_session=" + authority.login("u1");
  const url =
    "http://127.0.0.1:3020/api/learner/courses/sample-inquiry?" +
    new URLSearchParams({ context: JSON.stringify(online) });
  for (const key of ["version", "candidateId", "asOf", "rollback"])
    expect(
      (
        await runtime.api(
          new Request(url + "&" + key + "=old", { headers: { cookie } }),
        )
      ).status,
    ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(url + "&nodeId=" + setup.course.nodes[0].id, {
          headers: { cookie },
        }),
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await runtime.api(
        new Request(url + "&nodeId=removed", { headers: { cookie } }),
      )
    ).status,
  ).toBe(404);
  expect(
    (
      await runtime.api(
        new Request(url, { headers: { cookie, "If-Match": "old" } }),
      )
    ).status,
  ).toBe(409);
  expect(
    (await publicationContext(f.db, person("publisher"), "sample-inquiry"))
      .currentDigest,
  ).toBe(first.candidateDigest);
});
it("F0303-AUTH guards arrangement API CSRF and denies Web direct provenance writes or base-function bypass", async () => {
  const authority = createFixtureAuthority(),
    runtime = createRuntime(readConfig({}), authority, fetch, async () => f.db),
    cookie = "zr_xyz_session=" + authority.login("manager");
  const url =
    "http://127.0.0.1:3020/api/manage/courses/sample-inquiry/arrangement";
  expect((await runtime.api(new Request(url, { method: "POST" }))).status).toBe(
    401,
  );
  const input = {
    expectedDigest: setup.draft.draftDigest,
    operation: {
      action: "rename",
      nodeId: setup.course.nodes[0].id,
      title: "当前稳定链接",
      code: "D02",
    },
  };
  expect(
    (
      await runtime.api(
        new Request(url, {
          method: "POST",
          headers: { cookie },
          body: JSON.stringify(input),
        }),
      )
    ).status,
  ).toBe(403);
  const session = await (
    await runtime.api(
      new Request("http://127.0.0.1:3020/api/manage/courses", {
        headers: { cookie },
      }),
    )
  ).json();
  const options = {
    method: "POST",
    headers: {
      cookie,
      origin: "http://127.0.0.1:3020",
      "X-CSRF-Token": session.data.csrfToken,
    },
    body: JSON.stringify(input),
  };
  expect((await runtime.api(new Request(url, options))).status).toBe(200);
  expect((await runtime.api(new Request(url, options))).status).toBe(409);
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime;CREATE ROLE learn_worker_runtime;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  try {
    await f.pg.exec("SET ROLE learn_web_runtime");
    for (const query of [
      "SELECT * FROM learn_artifact_versions",
      "SELECT public.learn_register_artifact_generation('publish-input','x')",
      "SELECT public.learn_resolve_access_base('object','publish-input','download','{}')",
    ])
      await expect(f.pg.query(query)).rejects.toMatchObject({ code: "42501" });
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});

it("F0303-REGENERATE leaves published artifacts usable during draft edits and activates a regenerated current output only after independent approval", async () => {
  const bytes = await readFile(
      new URL("../content/fixtures/publishing/derived.pdf", import.meta.url),
    ),
    source = setup.course.lessons[0].blocks[0];
  const digest = await registerAsset("current-pdf", bytes, [
    { kind: "content", id: source.id, digest: sha(source.markdown) },
  ]);
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({ ...plan.artifacts[0], assetId: "current-pdf" });
  await publish(f, await approve(f, await prepare(f, plan)));
  await openSessions();
  const d = await draft();
  d.course.lessons[0].blocks[0].markdown = "New current source B";
  await save(d.course);
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  expect(await readAsset("current-pdf")).toBeTruthy();
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await expect(readAsset("current-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.query(
    "UPDATE learn_artifact_dependencies SET source_digest=$1 WHERE output_asset_id='current-pdf'",
    [sha(d.course.lessons[0].blocks[0].markdown)],
  );
  await f.pg.query(
    "SELECT public.learn_register_artifact_generation('current-pdf',$1)",
    [digest],
  );
  const c = await prepare(f, plan);
  expect(c.targets.find((t) => t.assetId === "current-pdf")!.reuse).toBe(false);
  await publish(f, await approve(f, c));
  await expect(readAsset("current-pdf")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await confirmInitial(f);
  expect(await readAsset("current-pdf")).toBeTruthy();
});
it("F0303-PROVENANCE rejects cyclic file graphs and teacher originals embedded in learner outputs", async () => {
  const bytes = await readFile(
      new URL("../content/fixtures/publishing/derived.pdf", import.meta.url),
    ),
    teacher = setup.course.lessons[0].blocks.find(
      (b) => b.audience === "teacher",
    )!;
  await registerAsset("teacher-copy", bytes, [
    { kind: "content", id: teacher.id, digest: sha(teacher.markdown) },
  ]);
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({ ...plan.artifacts[0], assetId: "teacher-copy" });
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  const a = await registerAsset("cyclic-a", bytes, [
    {
      kind: "content",
      id: setup.course.lessons[0].blocks[0].id,
      digest: sha(setup.course.lessons[0].blocks[0].markdown),
    },
  ]);
  const b = await registerAsset("cyclic-b", bytes, [
    { kind: "object", id: "cyclic-a", digest: a },
  ]);
  await f.pg.query(
    "INSERT INTO learn_artifact_dependencies VALUES('cyclic-a','object','cyclic-b',$1)",
    [b],
  );
  await f.pg.query(
    "SELECT public.learn_register_artifact_generation('cyclic-a',$1)",
    [a],
  );
  await f.pg.query(
    "SELECT public.learn_register_artifact_generation('cyclic-b',$1)",
    [b],
  );
  plan.artifacts[1].assetId = "cyclic-a";
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
});
it("F0303-TRIAL denies shared course assets to otherwise enrolled users outside the explicit internal-trial audience", async () => {
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await openSessions();
  await expect(readAsset("publish-input", context, "u2")).rejects.toMatchObject(
    { code: "ACCESS_DENIED" },
  );
});

it("F0303-READER preserves the router's parsed cohort query object without double-encoding or dropping identity context", () => {
  expect(normalizeCourseReaderSearch({ context })).toEqual(
    normalizeCourseReaderSearch({ context: JSON.stringify(context) }),
  );
  expect(normalizeCourseReaderSearch({ context }).context?.classId).toBe(
    context.classId,
  );
  expect(() => normalizeCourseReaderSearch({ context: "123" })).toThrow(
    "INVALID_CONTEXT",
  );
  expect(() =>
    normalizeCourseReaderSearch({ context, version: "old" }),
  ).toThrow("CONTENT_HISTORY_UNAVAILABLE");
});

it("F0303-HIDDEN keeps incomplete hidden media in the source library without blocking unrelated visible content", async () => {
  const c: Course = JSON.parse(
    await readFile(
      new URL("../content/fixtures/sample-inquiry.json", import.meta.url),
      "utf8",
    ),
  );
  c.editorialState = "review_ready";
  c.nodes[1].hidden = true;
  c.nodes[2].hidden = true;
  await save(c);
  await publish(f, await approve(f, await prepare(f, setup.plan)));
  await openSessions();
  const current = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(current.nodes).toHaveLength(1);
  expect(current.lessons).toHaveLength(1);
  await edit({ action: "visibility", nodeId: c.nodes[1].id, hidden: false });
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  expect(
    (await currentCourse(f.db, person(), "learner", "sample-inquiry", context))
      .nodes,
  ).toHaveLength(1);
});
