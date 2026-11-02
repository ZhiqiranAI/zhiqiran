import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";
import { prerequisiteGraphSchema } from "../../../packages/core/src/courses/prerequisites";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";

let db: Awaited<ReturnType<typeof fixture>>;
let api: Awaited<ReturnType<typeof seedReviews>>;
let folder: string;
const owner = person();
const course = { subjectId: "study", enrollmentId: "study-u1", goalId: "g1" };
const assistance = { ...EMPTY_ASSISTANCE, elapsedMinutes: 12, toolsUsed: "无" };

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "learn-transitions-"));
  db = await fixture(path.join(folder, "db"));
}, 20000);
beforeEach(async () => {
  api = await seedReviews(db, folder);
});
afterAll(async () => {
  await db.pg.close();
  await rm(folder, { recursive: true, force: true });
});

async function republish(
  taskId: string,
  fields: { title?: string; criterion?: string },
) {
  const { rows } = await db.pg.query<{ graph: unknown }>(
    "SELECT graph FROM learn_prerequisite_graphs WHERE offering_id='study.online'",
  );
  const graph = prerequisiteGraphSchema.parse(rows[0].graph);
  Object.assign(graph.tasks.find((task) => task.id === taskId)!, fields);
  const admin = await api.pre.admin(person("manager"), "study");
  return api.pre.save(person("manager"), "study", {
    requestId: randomUUID(),
    expectedRevision: admin.offerings[0].revision,
    expectedSourceDigest: admin.sourceDigest,
    graph,
  });
}

async function save(id: string, text = "核对完成，原始草稿") {
  const a = await api.attempts.read(owner, id);
  return api.attempts.command(owner, id, {
    action: "save",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    text,
    assistance,
    links: [
      { url: "https://example.invalid/original", description: "本人依据" },
    ],
  });
}

async function submit(id: string) {
  const a = await api.attempts.read(owner, id);
  return api.attempts.command(owner, id, {
    action: "submit",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    confirm: "SUBMIT_ORIGINAL_EVIDENCE",
  });
}

async function migration(id: string) {
  const a = await api.attempts.read(owner, id);
  expect(a.held).toBe(true);
  expect(a.migrationFingerprint).toBeTruthy();
  return {
    action: "migrate",
    requestId: randomUUID(),
    expectedRevision: a.revision,
    targetFingerprint: a.migrationFingerprint,
    confirm: "MIGRATE_OWN_DRAFT",
  };
}

it("L20303-ORDINARY a display-only graph revision keeps the frozen draft and evaluates its actual evidence", async () => {
  const id = await api.start("study.rule");
  await save(id);
  const original = (await api.attempts.read(owner, id)).snapshot;
  const { fingerprint } = await republish("study.rule", {
    title: "修订展示标题",
  });
  expect(fingerprint).not.toBe(original?.graphFingerprint);
  expect(await api.attempts.read(owner, id)).toMatchObject({
    held: false,
    snapshot: original,
  });
  await submit(id);
  expect((await api.attempts.read(owner, id)).decision).toBe("passed");
  const result = await db.pg.query(
    "SELECT graph_fingerprint FROM learn_prerequisite_receipts WHERE evidence_id=$1",
    [id],
  );
  expect(result.rows).toEqual([{ graph_fingerprint: fingerprint }]);
});

it("L20303-MIGRATE changed criteria hold the old draft and confirmed migration creates one clean successor", async () => {
  const id = await api.start("study.rule");
  await save(id);
  const bytes = Buffer.from("旧稿的私有附件");
  const { fileId } = await api.attempts.command(owner, id, {
    action: "reserve",
    requestId: randomUUID(),
    expectedRevision: 2,
    file: {
      name: "original.txt",
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    },
  });
  await api.attempts.upload(owner, id, fileId!, new Response(bytes).body);
  await republish("study.rule", { criterion: "新标准要求核对边界" });
  await expect(submit(id)).rejects.toThrow();
  const before = await api.attempts.read(owner, id);
  expect(before).toMatchObject({
    state: "draft",
    decision: "not_submitted",
    text: "核对完成，原始草稿",
    migrationTarget: { task: { criterion: "新标准要求核对边界" } },
  });
  const command = await migration(id);
  await expect(
    api.attempts.command(owner, id, { ...command, confirm: false }),
  ).rejects.toThrow();
  const next = await api.attempts.command(owner, id, command);
  expect(await api.attempts.command(owner, id, command)).toMatchObject({
    attemptId: next.attemptId,
    replayed: true,
  });
  await expect(
    api.attempts.command(owner, id, { ...command, requestId: randomUUID() }),
  ).rejects.toThrow();
  await expect(save(id)).rejects.toThrow();
  expect(await api.attempts.read(owner, next.attemptId)).toMatchObject({
    files: [],
    migratedFrom: id,
    state: "draft",
    decision: "not_submitted",
    held: false,
    text: before.text,
    links: before.links,
    assistance: before.assistance,
    review: { feedback: [] },
  });
  expect(
    (await db.pg.query("SELECT id FROM learn_prerequisite_receipts")).rows,
  ).toEqual([]);
  expect((await api.attempts.download(owner, id, fileId!)).bytes).toEqual(
    bytes,
  );
  await submit(next.attemptId);
  expect((await api.attempts.read(owner, next.attemptId)).decision).toBe(
    "passed",
  );
  expect((await api.attempts.read(owner, id)).decision).toBe("not_submitted");
});

it("L20303-STALE migration rejects an older preview and a stale saved draft without changing either attempt", async () => {
  const id = await api.start("study.rule");
  await save(id);
  await republish("study.rule", { criterion: "标准二" });
  const first = await migration(id);
  await republish("study.rule", { criterion: "标准三" });
  await expect(api.attempts.command(owner, id, first)).rejects.toThrow();
  const second = await migration(id);
  await save(id, "重新保存的文本");
  await expect(api.attempts.command(owner, id, second)).rejects.toThrow();
  expect((await api.attempts.read(owner, id)).text).toBe("重新保存的文本");
  expect(
    (
      await db.pg.query(
        "SELECT id FROM learn_attempts WHERE migrated_from=$1",
        [id],
      )
    ).rows,
  ).toEqual([]);
});

it("L20303-LATE assigned mentor feedback stays historical on its old submission and creates no new receipt", async () => {
  const id = await api.start();
  await api.submit(id);
  const original = await api.attempts.read(owner, id);
  const oldDecision = await api.decision(id);
  await republish("study.mentor", { criterion: "新版导师条件" });
  const successor = await api.start();
  await api.submit(successor);
  await api.reviews.decide(person("teacher"), id, oldDecision);
  expect(await api.attempts.read(owner, id)).toMatchObject({
    evidenceDigest: original.evidenceDigest,
    conditionsChanged: true,
    decision: "pending_mentor",
    review: { feedback: [{ valid: false, result: "mentor_confirmed" }] },
  });
  expect(await api.attempts.read(owner, successor)).toMatchObject({
    decision: "pending_mentor",
    review: { feedback: [] },
  });
  expect(
    (await db.pg.query("SELECT id FROM learn_prerequisite_receipts")).rows,
  ).toEqual([]);
  await db.pg.exec(
    "UPDATE learn_access_bindings SET site_state='withdrawn' WHERE content_id='study.text.body'",
  );
  await expect(api.reviews.read(person("teacher"), id)).rejects.toThrow();
});

async function offlineEntry() {
  await db.pg.exec(`
    INSERT INTO learn_offerings VALUES('study.offline','study','offline_cohort');
    INSERT INTO learn_classes(id,subject_id,offering_id,access_until)
    VALUES('study-class','study','study.offline','2099-01-01');
    INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES('study-class','u1','2099-01-01');
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until)
    VALUES('study-offline-u1','u1','study','study.offline','offline_cohort','study-class','2099-01-01');
    INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened)
    VALUES('study-session','study-class','study','study.offline','study.text',true);
    INSERT INTO learn_access_bindings(
      id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,
      audience,purpose,release_mode,condition_digest,release_nonce
    ) VALUES('study.offline.read','study','study.text.body','study.text.node','study.text','published',
      'learner_delivery','study.offline','offline_cohort','learner','read','inherit_lesson','condition','nonce');
  `);
  const input = {
    ...course,
    enrollmentId: "study-offline-u1",
    taskId: "study-session",
  };
  const snapshot = await api.attempts.context(owner, input);
  expect(snapshot.offline).toMatchObject({
    classId: "study-class",
    sessionId: "study-session",
  });
  const cmd = {
    ...input,
    action: "create",
    requestId: randomUUID(),
    graphFingerprint: snapshot.offlineFingerprint,
  };
  return { input, cmd };
}

it("L20303-OFFLINE an enrolled class member submits via the shared immutable pipeline without an online outcome", async () => {
  const { input, cmd } = await offlineEntry();
  await expect(api.attempts.context(person("u2"), input)).rejects.toThrow();
  await expect(
    api.attempts.context(owner, { ...input, taskId: "session2" }),
  ).rejects.toThrow();
  const { attemptId } = await api.attempts.command(owner, null, cmd);
  await save(attemptId, "线下本人原始成果");
  await submit(attemptId);
  expect(await api.attempts.read(owner, attemptId)).toMatchObject({
    mode: "offline_cohort",
    state: "submitted",
    decision: "submitted",
    review: { feedback: [{ method: "submission" }] },
  });
  expect(
    (await db.pg.query("SELECT id FROM learn_prerequisite_receipts")).rows,
  ).toEqual([]);
  await db.pg.exec(
    "UPDATE learn_memberships SET active=false WHERE class_id='study-class'",
  );
  await expect(api.attempts.context(owner, input)).rejects.toThrow();
  expect(await api.attempts.read(owner, attemptId)).toMatchObject({
    snapshotRestricted: true,
    text: "线下本人原始成果",
  });
});

it("L20303-REFERENCE a cross-mode reference carries identity only and the destination still needs its own submission", async () => {
  const original = await api.start("study.rule");
  await api.submit(original);
  const onlineDraft = await api.start("study.rule");
  const { cmd } = await offlineEntry();
  const { attemptId } = await api.attempts.command(owner, null, cmd);
  const link = {
    action: "reference",
    requestId: randomUUID(),
    expectedRevision: 1,
    sourceAttemptId: original,
    confirm: "REFERENCE_OWN_EVIDENCE",
  };
  await expect(
    api.attempts.command(owner, onlineDraft, link),
  ).rejects.toThrow();
  await api.attempts.command(owner, attemptId, link);
  expect(await api.attempts.read(owner, attemptId)).toMatchObject({
    text: "",
    referenceAttemptId: original,
    decision: "not_submitted",
    review: { feedback: [] },
  });
  await expect(submit(attemptId)).rejects.toThrow();
  await save(attemptId);
  await submit(attemptId);
  const stored = await db.pg.query<{ reference: string }>(
    "SELECT submission->>'referenceAttemptId' reference FROM learn_attempts WHERE id=$1",
    [attemptId],
  );
  expect(stored.rows).toEqual([{ reference: original }]);
  expect((await api.attempts.read(owner, attemptId)).decision).toBe(
    "submitted",
  );
});

it("L20303-FORWARD reapplying SQL025 preserves existing submitted originals and migration lineage", async () => {
  const id = await api.start("study.submit");
  await api.submit(id);
  const draft = await api.start("study.rule");
  await save(draft);
  await republish("study.rule", { criterion: "迁移标准" });
  const next = await api.attempts.command(owner, draft, await migration(draft));
  const original = await api.attempts.read(owner, id);
  await db.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/025-attempt-transitions.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(await api.attempts.read(owner, id)).toEqual(original);
  expect(await api.attempts.read(owner, next.attemptId)).toMatchObject({
    migratedFrom: draft,
    text: "核对完成，原始草稿",
  });
});

it("L20303-HISTORY a changed rule preserves the completed result as history and invalidates its use under new criteria", async () => {
  const id = await api.start("study.rule");
  await api.submit(id);
  const original = await api.attempts.read(owner, id);
  const draft = await api.start("study.rule");
  const changeRule = async (token: string) =>
    db.pg.query(
      "UPDATE learn_review_policies SET config=jsonb_set(config,'{rule,textIncludes}',to_jsonb(ARRAY[$1::text])) WHERE task_id='study.rule'",
      [token],
    );
  await changeRule("新条件");
  const first = await migration(draft);
  expect(
    (await api.attempts.read(owner, draft)).migrationRule?.textIncludes,
  ).toEqual(["新条件"]);
  await changeRule("再修订");
  await expect(api.attempts.command(owner, draft, first)).rejects.toThrow();
  const view = await api.attempts.read(owner, id);
  expect(view.evidenceDigest).toBe(original.evidenceDigest);
  expect(view.conditionsChanged).toBe(true);
  expect(view.review?.feedback[0].result).toBe("passed");
  expect(view.review?.currentResult).toBeNull();
  const result = await api.pre.view(owner, "study", {
    kind: "self_paced",
    enrollmentId: "study-u1",
  });
  expect(result.tasks.find((task) => task.id === "study.rule")?.satisfied).toBe(
    false,
  );
});
