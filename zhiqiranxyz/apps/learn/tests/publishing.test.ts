import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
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
import {
  publicationAction,
  publicationContext,
  candidatePreview,
} from "../src/server/publishing.server";
import {
  currentCourse,
  importCourse,
  draftCourse,
} from "../src/server/courses.server";
import { createLearnerAccess } from "../src/server/access.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import type { PublishCandidate } from "@zhiqiranxyz/core/courses/publishing";
let f: Store;
let setup: Awaited<ReturnType<typeof setupPublishing>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  setup = await setupPublishing(f);
});
const ctx = () =>
  publicationContext(f.db, person("reviewer"), "sample-inquiry");
const fresh = async (c: PublishCandidate) =>
  (await ctx()).candidates.find((x) => x.id === c.id)!;
const review = (c: PublishCandidate, kind = "content", approved = true) =>
  publicationAction(f.db, person("reviewer"), "sample-inquiry", {
    action: "review",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    kind,
    approved,
    evidence: "LOCAL_TEST_ONLY",
  });
async function openSession() {
  await f.pg.exec(
    "INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES('publish-session','publish-class','sample-inquiry','publish-offline','sample-inquiry.lesson-1',true)",
  );
}
async function download(c: PublishCandidate, user = "u1") {
  return createLearnerAccess(f.db, async () => person(user)).authorizeAndRead(
    new Request("http://127.0.0.1:3020/test"),
    {
      kind: "object",
      resourceId: c.targets[0].assetId,
      action: "download",
      context: {
        ...context,
        enrollmentId: user === "u2" ? "publish-e2" : context.enrollmentId,
      },
    },
  );
}
it("F0302-ATOMIC prepares/inspects/reviews immutable candidates and atomically activates the same approved nonce", async () => {
  const candidate = await prepare(f, setup.plan);
  expect(
    (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(0);
  expect(candidate.targets[0].fileSha256).toBe(setup.fileSha);
  await expect(download(candidate)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(review(candidate)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  const approved = await approve(f, candidate);
  expect((await publish(f, approved))!.publishNonce).toBe(
    candidate.publishNonce,
  );
  await openSession();
  const current = await currentCourse(
    f.db,
    person(),
    "learner",
    "sample-inquiry",
    context,
  );
  expect(JSON.stringify(current)).toContain("独立编写的学员正文");
  expect(JSON.stringify(current)).not.toMatch(
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|source|assetId/,
  );
  expect(await download(candidate)).not.toHaveProperty("objectKey");
  const target = await f.pg.query<{ approval_nonce: string }>(
    "SELECT approval_nonce FROM learn_download_targets WHERE id=$1",
    [candidate.targets[0].id],
  );
  expect(target.rows[0].approval_nonce).toBe(
    candidate.targets[0].approvalNonce,
  );
  expect((await ctx()).siteState).toBe("trial");
  expect(
    (
      await f.pg.query<{ payload: unknown }>(
        "SELECT payload FROM learn_publish_candidates WHERE id=$1",
        [candidate.id],
      )
    ).rows[0].payload,
  ).toBeNull();
});
it("F0302-AUDIENCE limits internal trial to registered explicit users with existing rights and preserves teacher/learner separation", async () => {
  const candidate = await approve(f, await prepare(f, setup.plan));
  await publish(f, candidate);
  await openSession();
  await expect(
    currentCourse(f.db, person("u2"), "learner", "sample-inquiry", {
      ...context,
      enrollmentId: "publish-e2",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    JSON.stringify(
      await currentCourse(f.db, person("teacher"), "teacher", "sample-inquiry"),
    ),
  ).toContain("TEACHER_ONLY_SENTINEL");
  const bad = structuredClone(setup.plan);
  bad.trialUsers.push({ userId: "u2", surface: "learner" });
  await expect(prepare(f, bad)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await f.pg.exec(
    "UPDATE learn_trial_test_accounts SET revoked=true WHERE user_id='u1'",
  );
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await expect(
    currentCourse(f.db, person(), "learner", "sample-inquiry", context),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_trial_test_accounts SET revoked=false WHERE user_id='u1'",
  );
  await expect(
    currentCourse(f.db, person(), "learner", "sample-inquiry", context),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0302-PREVIEW returns role-specific fixed candidate projections and requires management inspection before approval", async () => {
  const c = await prepare(f, setup.plan);
  const learner = await candidatePreview(
    f.db,
    person("reviewer"),
    "sample-inquiry",
    c.id,
    c.candidateDigest,
    "learner",
  );
  expect(JSON.stringify(learner)).not.toMatch(
    /TEACHER_ONLY|INTERNAL_ANSWER|STAGED_ANSWER|private\/|source|assetId/,
  );
  await expect(review(c, "safety")).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  const teacher = await candidatePreview(
    f.db,
    person("reviewer"),
    "sample-inquiry",
    c.id,
    c.candidateDigest,
    "teacher",
  );
  expect(JSON.stringify(teacher)).toContain("TEACHER_ONLY_SENTINEL");
  await candidatePreview(
    f.db,
    person("reviewer"),
    "sample-inquiry",
    c.id,
    c.candidateDigest,
    "management",
  );
  await review(c, "safety");
  await expect(
    candidatePreview(
      f.db,
      person(),
      "sample-inquiry",
      c.id,
      c.candidateDigest,
      "management",
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0302-REVIEW blocks required unapproved inputs but leaves optional downloads unavailable without blocking unrelated text", async () => {
  const required = await approve(f, await prepare(f, setup.plan), false);
  await expect(publish(f, required)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  const plan = structuredClone(setup.plan);
  plan.artifacts[0].required = false;
  const optional = await approve(f, await prepare(f, plan), false);
  await publish(f, optional);
  await openSession();
  expect(
    (await currentCourse(f.db, person(), "learner", "sample-inquiry", context))
      .lessons[0].blocks,
  ).toHaveLength(1);
  await expect(download(optional)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
});
it("F0302-FINGERPRINT rejects a stale artifact fingerprint, wrong nonce, stale review sequence and replay after success", async () => {
  const c = await prepare(f, setup.plan);
  await candidatePreview(
    f.db,
    person("reviewer"),
    "sample-inquiry",
    c.id,
    c.candidateDigest,
    "management",
  );
  await expect(
    publicationAction(f.db, person("reviewer"), "sample-inquiry", {
      action: "artifact-review",
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      targetId: c.targets[0].id,
      fingerprint: "a".repeat(64),
      approved: true,
      evidence: "fixed",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const ready = await approve(f, c);
  await expect(
    publish(f, { ...ready, publishNonce: "incorrect-nonce" }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await review(ready, "content", false);
  await expect(publish(f, ready)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await expect(publish(f, await fresh(ready))).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await review(ready, "content", true);
  const latest = await fresh(ready);
  await publish(f, latest);
  await expect(publish(f, latest)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
});
it("F0302-CONFLICT never revives a prepared candidate when the work draft changes A -> B -> A", async () => {
  const c = await approve(f, await prepare(f, setup.plan));
  const b = structuredClone(setup.course);
  b.lessons[0].blocks[0].markdown = "draft B";
  const second = await importCourse(
    f.db,
    person("manager"),
    b,
    setup.draft.draftDigest,
  );
  const restored = await importCourse(
    f.db,
    person("manager"),
    setup.course,
    second.draftDigest,
  );
  expect(restored.draftDigest).toBe(setup.draft.draftDigest);
  await expect(publish(f, c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await ctx()).candidates[0].state).toBe("stale");
  expect(
    (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(0);
});
it("F0302-NONCE retires old download permission for file A -> B -> A and requires a fresh explicitly approved nonce", async () => {
  const c = await approve(f, await prepare(f, setup.plan));
  await publish(f, c);
  await openSession();
  await f.pg.exec(
    "UPDATE learn_assets SET current_sha256=repeat('b',64) WHERE id='publish-input';UPDATE learn_assets SET current_sha256='" +
      setup.fileSha +
      "' WHERE id='publish-input'",
  );
  await expect(download(c)).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const next = await prepare(f, setup.plan);
  expect(next.targets[0].reuse).toBe(false);
  expect(next.targets[0].approvalNonce).not.toBe(c.targets[0].approvalNonce);
  await expect(publish(f, await approve(f, next, false))).rejects.toMatchObject(
    { code: "DATA_CONFLICT" },
  );
  const ready = await approve(f, next);
  await publish(f, ready);
  await expect(download(ready)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await confirmInitial(f);
  expect(await download(ready)).toBeTruthy();
});
it("F0302-POLICY refuses prepared approvals after live file, condition or permission changes rather than overwriting newer state", async () => {
  for (const change of [
    "UPDATE learn_assets SET mime='application/octet-stream' WHERE id='publish-input'",
    "UPDATE learn_publish_grants SET revoked=true WHERE capability='publish'",
    "UPDATE learn_memberships SET active=false WHERE class_id='publish-class' AND user_id='u1'",
  ]) {
    setup = await setupPublishing(f);
    const c = await approve(f, await prepare(f, setup.plan));
    await f.pg.exec(change);
    await expect(publish(f, c)).rejects.toHaveProperty(
      "code",
      change.includes("learn_publish_grants")
        ? "ACCESS_DENIED"
        : "DATA_CONFLICT",
    );
    expect(
      (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
    ).toHaveLength(0);
  }
});
it("F0302-REUSE preserves unchanged approved references through sorting while a single usage condition gets a new nonce", async () => {
  setup.course.nodes.push({
    ...setup.course.nodes[0],
    id: "sample-inquiry.chapter-second",
    order: 20,
  });
  await importCourse(
    f.db,
    person("manager"),
    setup.course,
    setup.draft.draftDigest,
  );
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({
    ...plan.artifacts[0],
    nodeId: setup.course.nodes[1].id,
  });
  const first = await approve(f, await prepare(f, plan));
  await publish(f, first);
  const d = await draftCourse(f.db, person("manager"), "sample-inquiry");
  d.course.nodes.reverse();
  d.course.nodes[0].title = "renamed";
  await importCourse(f.db, person("manager"), d.course, d.draftDigest);
  const sorted = await prepare(f, plan);
  expect(
    sorted.targets.every(
      (t) =>
        t.reuse &&
        first.targets.some(
          (old) =>
            old.bindingId === t.bindingId &&
            old.approvalNonce === t.approvalNonce,
        ),
    ),
  ).toBe(true);
  const changed = structuredClone(plan);
  changed.artifacts[0].release = "manual_stage";
  const next = await prepare(f, changed);
  expect(
    next.targets.find((t) => t.nodeId === setup.course.nodes[0].id)!
      .approvalNonce,
  ).not.toBe(
    first.targets.find((t) => t.nodeId === setup.course.nodes[0].id)!
      .approvalNonce,
  );
  expect(
    next.targets.find((t) => t.nodeId === setup.course.nodes[1].id)!.reuse,
  ).toBe(true);
});
it("F0302-ROLLBACK rolls back current body, graph, permissions, audit and outbox together on a late commit failure", async () => {
  const first = await approve(f, await prepare(f, setup.plan));
  await publish(f, first);
  await openSession();
  const d = await draftCourse(f.db, person("manager"), "sample-inquiry");
  d.course.lessons[0].blocks[0].markdown = "NEW_CURRENT_SENTINEL";
  await importCourse(f.db, person("manager"), d.course, d.draftDigest);
  const next = await approve(f, await prepare(f, setup.plan));
  await f.pg.exec(
    "CREATE FUNCTION public.learn_test_late_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'INJECTED_LATE_FAILURE'; END $$; CREATE TRIGGER test_late_failure BEFORE INSERT ON learn_publication_outbox FOR EACH ROW EXECUTE FUNCTION public.learn_test_late_failure()",
  );
  try {
    await expect(publish(f, next)).rejects.toMatchObject({
      code: "DATABASE_UNAVAILABLE",
    });
  } finally {
    await f.pg.exec(
      "DROP TRIGGER test_late_failure ON learn_publication_outbox;DROP FUNCTION public.learn_test_late_failure()",
    );
  }
  expect((await ctx()).currentDigest).toBe(first.candidateDigest);
  expect(
    JSON.stringify(
      await currentCourse(f.db, person(), "learner", "sample-inquiry", context),
    ),
  ).not.toContain("NEW_CURRENT_SENTINEL");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_audit_events WHERE action='course.publish.trial'",
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (await f.pg.query("SELECT * FROM learn_publication_outbox")).rows,
  ).toHaveLength(2);
  expect((await fresh(next)).state).toBe("prepared");
  await publish(f, next);
  expect(
    JSON.stringify(
      await currentCourse(f.db, person(), "learner", "sample-inquiry", context),
    ),
  ).toContain("NEW_CURRENT_SENTINEL");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_publication_outbox WHERE NOT delivered",
      )
    ).rows,
  ).toHaveLength(4);
});
it("F0302-FORMAL ignores editable teaching flags and requires teaching review plus independently registered matching admission", async () => {
  const d = await draftCourse(f.db, person("manager"), "sample-inquiry");
  d.course.subject.contentStatus = "authored";
  d.course.teachingCheck = {
    state: "verified",
    evidence: ["FORGED_EDITABLE_FLAG"],
  };
  await importCourse(f.db, person("manager"), d.course, d.draftDigest);
  const plan = { ...setup.plan, target: "formal" as const, trialUsers: [] };
  const c = await approve(f, await prepare(f, plan), true, true);
  await expect(publish(f, c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.query(
    "INSERT INTO learn_publish_formal_admissions VALUES($1,$2,'wrong-nonce','L1-offline-teaching','LOCAL_TEST_TEACHING','LOCAL_TEST_FUNCTION','LOCAL_TEST_CAPACITY','LOCAL_TEST_PILOT','LOCAL_SYNTHETIC_OWNER','2099-01-01',false)",
    [c.id, c.candidateDigest],
  );
  await expect(publish(f, c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.query(
    "UPDATE learn_publish_formal_admissions SET publish_nonce=$1 WHERE candidate_id=$2",
    [c.publishNonce, c.id],
  );
  expect((await publish(f, c))!.siteState).toBe("formal");
  expect(
    (
      await f.pg.query<{ check: unknown }>(
        "SELECT payload->'teachingCheck' AS check FROM learn_current_courses",
      )
    ).rows[0].check,
  ).toEqual({ state: "verified", evidence: ["LOCAL_SYNTHETIC_REVIEW_ONLY"] });
});
it("F0302-AUTH separates editor, reviewer and publisher duties and denies live table access to the Web role", async () => {
  const c = await prepare(f, setup.plan);
  await expect(
    publicationAction(f.db, person("manager"), "sample-inquiry", {
      action: "review",
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      kind: "content",
      approved: true,
      evidence: "not allowed",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const ready = await approve(f, c);
  await expect(
    publicationAction(f.db, person("reviewer"), "sample-inquiry", {
      action: "publish",
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      publishNonce: c.publishNonce,
      expectedDraftDigest: c.draftDigest,
      expectedCurrentDigest: c.baseDigest,
      expectedReviewRevision: ready.reviewRevision,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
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
    await expect(
      f.pg.query("SELECT * FROM learn_publish_candidates"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      f.pg.query(
        "SELECT public.learn_publish_capability('sample-inquiry','publish')",
      ),
    ).rejects.toMatchObject({ code: "42501" });
    expect((await ctx()).candidates).toHaveLength(1);
  } finally {
    await f.pg.exec("RESET ROLE");
  }
});
it("F0302-PREPARE rejects malformed scope, missing media, stale fixed outputs and source dependency mismatch before current writes", async () => {
  const invalid = structuredClone(setup.plan);
  invalid.artifacts[0].audience = "teacher";
  await expect(prepare(f, invalid)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='deleted' WHERE object_key='learn/local/publish-input'",
  );
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await f.pg.exec(
    "UPDATE learn_storage_objects SET state='ready' WHERE object_key='learn/local/publish-input';INSERT INTO learn_artifact_dependencies VALUES('publish-input','content','sample-inquiry.lesson-1.intro','stale-digest')",
  );
  await expect(prepare(f, setup.plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  expect(
    (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(0);
});
it("F0302-PERSIST survives an actual local SQL close/reopen without losing the fixed candidate, review or publish nonce", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "publish-persist-"));
  let store: Store | undefined;
  try {
    store = await fixture(dir);
    const data = await setupPublishing(store);
    const c = await approve(store, await prepare(store, data.plan));
    await store.pg.close();
    store = await fixture(dir, false);
    expect(
      (
        await publicationContext(
          store.db,
          person("publisher"),
          "sample-inquiry",
        )
      ).candidates[0].publishNonce,
    ).toBe(c.publishNonce);
    await publish(store, c);
    expect(
      (
        await store.pg.query<{ publish_nonce: string }>(
          "SELECT publish_nonce FROM learn_course_publications",
        )
      ).rows[0].publish_nonce,
    ).toBe(c.publishNonce);
  } finally {
    await store?.pg.close();
    await rm(dir, { recursive: true, force: true });
  }
});
it("F0302-API uses same-origin CSRF, fixed management routes, candidate-bound previews and no-store errors", async () => {
  const authority = createFixtureAuthority();
  const runtime = createRuntime(
    readConfig({}),
    authority,
    fetch,
    async () => f.db,
  );
  const managerCookie = "zr_xyz_session=" + authority.login("manager");
  const url =
    "http://127.0.0.1:3020/api/manage/courses/sample-inquiry/publication";
  expect((await runtime.api(new Request(url))).status).toBe(401);
  const response = await runtime.api(
    new Request(url, { headers: { cookie: managerCookie } }),
  );
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.status).toBe(200);
  const session = await (
    await runtime.api(
      new Request("http://127.0.0.1:3020/api/manage/courses", {
        headers: { cookie: managerCookie },
      }),
    )
  ).json();
  const body = {
    action: "prepare",
    expectedDraftDigest: setup.draft.draftDigest,
    expectedCurrentDigest: "unpublished",
    plan: setup.plan,
  };
  expect(
    (
      await runtime.api(
        new Request(url, {
          method: "POST",
          headers: { cookie: managerCookie },
          body: JSON.stringify(body),
        }),
      )
    ).status,
  ).toBe(403);
  const init = {
    method: "POST",
    headers: {
      cookie: managerCookie,
      origin: "http://127.0.0.1:3020",
      "X-CSRF-Token": session.data.csrfToken,
    },
    body: JSON.stringify(body),
  };
  expect((await runtime.api(new Request(url, init))).status).toBe(200);
  expect(
    (
      await runtime.api(
        new Request(url, {
          ...init,
          body: JSON.stringify({ ...body, unexpectedRole: "publisher" }),
        }),
      )
    ).status,
  ).toBe(400);
  const c = (await ctx()).candidates[0];
  const learnerCookie = "zr_xyz_session=" + authority.login("u1");
  expect(
    (
      await runtime.api(
        new Request(
          url +
            `?candidateId=${c.id}&candidateDigest=${c.candidateDigest}&view=management`,
          { headers: { cookie: learnerCookie } },
        ),
      )
    ).status,
  ).toBe(403);
});

it("F0302-OUTPUT requires a derived output's own fingerprint and approval, not its input's permission", async () => {
  const bytes = await readFile(
      new URL("../content/fixtures/publishing/output.txt", import.meta.url),
    ),
    digest = sha(bytes);
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES('learn/local/derived-output','course','sample-inquiry',$1,$2,'ready')",
    [digest, bytes.length],
  );
  await f.pg.query(
    "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES('publish-derived','sample-inquiry','learn/local/derived-output',$1,'text/plain','learner')",
    [digest],
  );
  await f.pg.query(
    "INSERT INTO learn_artifact_dependencies VALUES('publish-derived','content','sample-inquiry.lesson-1.intro',$1)",
    [sha(setup.course.lessons[0].blocks[0].markdown)],
  );
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({ ...plan.artifacts[0], assetId: "publish-derived" });
  const c = await approve(f, await prepare(f, plan), false);
  const input = c.targets.find((t) => t.assetId === "publish-input")!,
    output = c.targets.find((t) => t.assetId === "publish-derived")!;
  await publicationAction(f.db, person("reviewer"), "sample-inquiry", {
    action: "artifact-review",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    targetId: input.id,
    fingerprint: input.fingerprint,
    approved: true,
    evidence: "LOCAL_INPUT",
  });
  await expect(publish(f, await fresh(c))).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await publicationAction(f.db, person("reviewer"), "sample-inquiry", {
    action: "artifact-review",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    targetId: output.id,
    fingerprint: input.fingerprint,
    approved: true,
    evidence: "CANNOT_REUSE_INPUT_APPROVAL",
  }).then(
    () => {
      throw new Error("accepted wrong fingerprint");
    },
    (error) => expect(error.code).toBe("DATA_CONFLICT"),
  );
  await publicationAction(f.db, person("reviewer"), "sample-inquiry", {
    action: "artifact-review",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    targetId: output.id,
    fingerprint: output.fingerprint,
    approved: true,
    evidence: "LOCAL_DERIVED_OUTPUT:" + digest,
  });
  await publish(f, await fresh(c));
  const d = await draftCourse(f.db, person("manager"), "sample-inquiry");
  d.course.lessons[0].blocks[0].markdown =
    "Changed source, old output bytes unchanged";
  await importCourse(f.db, person("manager"), d.course, d.draftDigest);
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
});
it("F0302-REVOKE retires current approvals without resurrection and invalidates an already reviewed candidate", async () => {
  const first = await approve(f, await prepare(f, setup.plan));
  await publish(f, first);
  await openSession();
  const waiting = await approve(f, await prepare(f, setup.plan));
  expect(waiting.targets[0].reuse).toBe(true);
  await f.pg.query(
    "UPDATE learn_download_approvals SET approved=false WHERE target_id=$1 AND approval_nonce=$2",
    [first.targets[0].id, first.targets[0].approvalNonce],
  );
  await expect(publish(f, waiting)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await f.pg.query(
    "UPDATE learn_download_approvals SET approved=true WHERE target_id=$1 AND approval_nonce=$2",
    [first.targets[0].id, first.targets[0].approvalNonce],
  );
  await expect(download(first)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  const next = await prepare(f, setup.plan);
  expect(next.targets[0].approvalNonce).not.toBe(
    first.targets[0].approvalNonce,
  );
});

it("F0302-MEDIA refuses wider-stage media references and mismatched resource types", async () => {
  const d = await draftCourse(f.db, person("manager"), "sample-inquiry");
  d.course.lessons[0].format = "mixed";
  d.course.lessons[0].blocks.push({
    ...d.course.lessons[0].blocks[0],
    id: "sample-inquiry.lesson-1.video",
    kind: "video",
    assetId: "publish-input",
    release: "manual_stage",
  });
  await importCourse(f.db, person("manager"), d.course, d.draftDigest);
  const plan = structuredClone(setup.plan);
  plan.artifacts.push({
    ...plan.artifacts[0],
    purpose: "play",
    release: "lesson",
  });
  await f.pg.exec(
    "UPDATE learn_assets SET play_ready=true WHERE id='publish-input'",
  );
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await f.pg.exec(
    "UPDATE learn_assets SET mime='video/mp4' WHERE id='publish-input'",
  );
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  plan.artifacts[1].release = "manual_stage";
  plan.artifacts[1].stageKey = "different-stage";
  await expect(prepare(f, plan)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
});

it("F0302-POLICY fences a changed source-dependency snapshot and does not invalidate other courses for an unrelated account", async () => {
  const c = await approve(f, await prepare(f, setup.plan));
  await f.pg.exec(
    "UPDATE learn_accounts SET active=true WHERE user_id='inactive'",
  );
  expect((await fresh(c)).state).toBe("prepared");
  await f.pg.query(
    "INSERT INTO learn_artifact_dependencies VALUES('publish-input','content','sample-inquiry.lesson-1.intro',$1)",
    [sha(setup.course.lessons[0].blocks[0].markdown)],
  );
  await expect(publish(f, c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect(
    (await f.pg.query("SELECT * FROM learn_current_courses")).rows,
  ).toHaveLength(0);
});
