// Fixture-owner setup is explicit; all review/publication/session decisions use
// the actual application boundaries and independent synthetic identities.
import { randomUUID, createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
export const subject = "fde-classroom-samples";
export async function setupEdition({
  pg,
  db,
  api,
  directory,
  evidence,
  actors = {
    editor: "manager",
    reviewer: "reviewer",
    publisher: "publisher",
    teacher: "teacher",
    learners: ["u1", "u2"],
  },
}) {
  if (
    (process.env.LEARN_ADAPTER_MODE ?? "fixture") !== "fixture" ||
    process.env.NODE_ENV === "production"
  )
    throw Error("EDITION_FIXTURE_ONLY");
  const who = (userId) => ({
    userId,
    sessionId: "session-" + userId,
    displayName: userId,
    expiresAt: "2099-01-01T00:00:00Z",
  });
  const { editor, reviewer, publisher, teacher, learners } = actors;
  await pg.query(
    "INSERT INTO learn_course_creators VALUES($1,'2099-01-01',false) ON CONFLICT DO NOTHING",
    [editor],
  );
  const prior = (
    await pg.query(
      "SELECT manifest_digest FROM learn_course_source_imports WHERE subject_id='fde-samples'",
    )
  ).rows[0];
  if (!prior) await api.importSourceBundle(db, who(editor), null, null);
  const edition = await api.readSampleEdition();
  const optional = structuredClone(edition.course);
  for (const lesson of optional.lessons) lesson.requirements.assets = [];
  let draft = await api.importCourse(db, who(editor), optional, null);
  for (const id of [reviewer, publisher, ...learners])
    await pg.query(
      "INSERT INTO learn_accounts(user_id) VALUES($1) ON CONFLICT DO NOTHING",
      [id],
    );
  await pg.query(
    "INSERT INTO learn_subject_grants VALUES($1,$2,'teacher','read',false,'2099-01-01') ON CONFLICT DO NOTHING",
    [teacher, subject],
  );
  await pg.query(
    "INSERT INTO learn_offerings VALUES('fde-samples-offline',$1,'offline_cohort')",
    [subject],
  );
  for (const cls of ["fde-class-a", "fde-class-b"]) {
    await pg.query(
      "INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES($1,$2,'fde-samples-offline','2099-01-01')",
      [cls, subject],
    );
    await pg.query(
      "INSERT INTO learn_class_teachers VALUES($1,$2,'2099-01-01',false)",
      [cls, teacher],
    );
    for (const [n, id] of learners.entries()) {
      await pg.query(
        "INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES($1,$2,'2099-01-01')",
        [cls, id],
      );
      await pg.query(
        "INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES($1,$2,$3,'fde-samples-offline','offline_cohort',$4,'2099-01-01')",
        [cls + "-e" + (n + 1), id, subject, cls],
      );
    }
  }
  for (const id of [...learners, teacher])
    await pg.query(
      "INSERT INTO learn_trial_test_accounts VALUES($1,'2099-01-01',false) ON CONFLICT DO NOTHING",
      [id],
    );
  for (const cap of [
    "content_review",
    "safety_review",
    "teaching_review",
    "artifact_review",
  ])
    await pg.query(
      "INSERT INTO learn_publish_grants VALUES($1,$2,$3,'2099-01-01',false)",
      [reviewer, subject, cap],
    );
  await pg.query(
    "INSERT INTO learn_publish_grants VALUES($1,$2,'publish','2099-01-01',false)",
    [publisher, subject],
  );
  const byKey = new Map();
  await mkdir(path.join(directory, "local-edition-objects"), {
    recursive: true,
  });
  if (evidence) await mkdir(evidence, { recursive: true });
  for (const r of edition.resources) {
    const ext =
      r.mime === "application/pdf"
        ? "pdf"
        : r.mime.includes("wordprocessingml")
          ? "docx"
          : r.mime === "text/markdown"
            ? "md"
            : "txt";
    const key = "learn/local-editions/" + r.sha256 + "." + ext;
    byKey.set(key, r.bytes);
    await writeFile(
      path.join(directory, "local-edition-objects", r.sha256 + "." + ext),
      r.bytes,
      { mode: 0o600 },
    );
    await pg.query(
      "INSERT INTO learn_storage_objects VALUES($1,'course',$2,$3,$4,'ready') ON CONFLICT DO NOTHING",
      [key, subject, r.sha256, r.size],
    );
    await pg.query(
      "INSERT INTO learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES($1,$2,$3,$4,$5,'learner')",
      [r.assetId, subject, key, r.sha256, r.mime],
    );
  }
  const plan = {
    target: "trial",
    releaseScope: "L1-offline-teaching",
    offeringIds: ["fde-samples-offline"],
    trialUsers: [
      ...learners.map((userId) => ({ userId, surface: "learner" })),
      { userId: teacher, surface: "teacher" },
    ],
    trialUntil: "2098-01-01T00:00:00Z",
    artifacts: edition.artifactPlan.map((a) => ({ ...a, required: false })),
  };
  const native = new Set(
    edition.resources
      .filter((r) => /pdf|wordprocessingml/.test(r.mime))
      .map((r) => r.assetId),
  );
  async function publish(currentPlan) {
    const ctx = await api.publicationContext(db, who(editor), subject);
    const prepared = await api.publicationAction(db, who(editor), subject, {
      action: "prepare",
      expectedDraftDigest: draft.draftDigest,
      expectedCurrentDigest: ctx.currentDigest,
      plan: currentPlan,
    });
    let c = (
      await api.publicationContext(db, who(reviewer), subject)
    ).candidates.find((c) => c.id === prepared.candidateId);
    await api.candidatePreview(
      db,
      who(reviewer),
      subject,
      c.id,
      c.candidateDigest,
      "management",
    );
    for (const kind of ["content", "safety"])
      await api.publicationAction(db, who(reviewer), subject, {
        action: "review",
        candidateId: c.id,
        candidateDigest: c.candidateDigest,
        kind,
        approved: true,
        evidence:
          "LOCAL_SYNTHETIC_LEARNER_EDITION_REVIEW; HUMAN_TEACHING_NOT_RUN",
      });
    for (const t of c.targets.filter((t) => !native.has(t.assetId)))
      await api.publicationAction(db, who(reviewer), subject, {
        action: "artifact-review",
        candidateId: c.id,
        candidateDigest: c.candidateDigest,
        targetId: t.id,
        fingerprint: t.fingerprint,
        approved: true,
        evidence: "ACTUAL_UTF8_SOURCE_INSPECTED:" + t.fileSha256,
      });
    c = (
      await api.publicationContext(db, who(reviewer), subject)
    ).candidates.find((x) => x.id === c.id);
    await api.publicationAction(db, who(publisher), subject, {
      action: "publish",
      candidateId: c.id,
      candidateDigest: c.candidateDigest,
      publishNonce: c.publishNonce,
      expectedDraftDigest: c.draftDigest,
      expectedCurrentDigest: c.baseDigest,
      expectedReviewRevision: c.reviewRevision,
    });
    return c;
  }
  await publish(plan);
  const converted = new Map(),
    reviews = [];
  const service = api.createFileReviewService(async () => db, "fixture", {
    registrar: async () => db,
    source: async (ref) => {
      const b = byKey.get(ref.objectKey);
      if (!b) throw Error("UNKNOWN_LOCAL_EDITION_OBJECT");
      return b;
    },
    convert: async (input) => {
      const digest = createHash("sha256").update(input.bytes).digest("hex");
      if (!converted.has(digest))
        converted.set(digest, await api.convertDocument(input));
      return converted.get(digest);
    },
  });
  for (const b of (await service.index(who(reviewer), subject)).bindings) {
    if (!native.has(b.assetId)) continue;
    const r = await service.action(who(reviewer), subject, {
      action: "prepare",
      requestId: randomUUID(),
      bindingId: b.id,
      expectedFingerprint: b.fingerprint,
      deliveryMethod: "original_file",
    });
    for (let n = 1; n <= r.pageCount; n++) {
      const png = await service.page(who(reviewer), subject, r.reviewId, n);
      if (evidence)
        await writeFile(
          path.join(evidence, b.assetId + "-" + b.id + "-page-" + n + ".png"),
          png,
        );
    }
    await service.action(who(reviewer), subject, {
      action: "approve",
      requestId: randomUUID(),
      reviewId: r.reviewId,
      fingerprint: r.fingerprint,
      previewDigest: r.previewDigest,
      approvalNonce: r.approvalNonce,
      attested: true,
      note: "LOCAL_ALL_ACTUAL_NATIVE_PAGES_RETRIEVED; HUMAN_TEACHING_NOT_RUN",
    });
    reviews.push({ assetId: b.assetId, bindingId: b.id, ...r });
  }
  draft = await api.importCourse(
    db,
    who(editor),
    edition.course,
    draft.draftDigest,
  );
  await publish({ ...plan, artifacts: edition.artifactPlan });
  const command = async (input, cls = "fde-class-a", actor = teacher) => {
    const ctx = await api.classroomContext(db, who(actor), cls);
    return api.classroomCommand(db, who(actor), cls, {
      requestId: randomUUID(),
      expectedRevision: ctx.revision,
      expectedPolicy: ctx.policyFingerprint,
      ...input,
    });
  };
  const sessions = {};
  for (const lesson of edition.course.lessons) {
    const made = await command({
      action: "create_session",
      lessonId: lesson.id,
      title: lesson.title,
      scheduledAt: "2090-01-01T09:00:00Z",
    });
    sessions[lesson.code.toLowerCase()] = made.sessionId;
    await command({ action: "open_initial", sessionId: made.sessionId });
  }
  const context = (key, n = 1, cls = "fde-class-a") => ({
    kind: "cohort",
    classId: cls,
    enrollmentId: cls + "-e" + n,
    teachingSessionId: sessions[key],
  });
  const materials = (key, n = 1) =>
    api.sessionMaterials(db, who(learners[n - 1]), {
      classId: "fde-class-a",
      enrollmentId: "fde-class-a-e" + n,
      sessionId: sessions[key],
    });
  const receipt = {
    scope: "LOCAL_CONTROLLED_ONLY",
    rights: "UNKNOWN_RELEASE_RIGHTS",
    sourceManifestDigest: edition.sourceManifestDigest,
    editionDigest: edition.editionDigest,
    resources: edition.resources.map(({ bytes, ...r }) => r),
    reviews,
    sessions,
    externalServiceCalls: 0,
  };
  if (evidence)
    await writeFile(
      path.join(evidence, "edition-receipt.json"),
      JSON.stringify(receipt, null, 2) + "\n",
    );
  return {
    edition,
    command,
    sessions,
    context,
    materials,
    who,
    service,
    receipt,
    actors,
  };
}
