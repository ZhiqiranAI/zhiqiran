import { execFileSync } from "node:child_process";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { PublishCandidate } from "@zhiqiranxyz/core/courses/publishing";
import {
  openLocalMaterials,
  subject,
  type Use,
} from "../scripts/rv04-local/index.mjs";
import { sessionMaterials } from "../src/server/classroom.server";
import { createCourseDocuments } from "../src/server/course-documents.server";
import { fixtureDeliveryObjects } from "../src/server/delivery-objects.server";
import { createFileReviewService } from "../src/server/file-review.server";
import {
  candidatePreview,
  publicationAction,
} from "../src/server/publishing.server";
import { person } from "./platform-fixture";
import { sha } from "./publishing-fixture";
import {
  setupRV04Fixture,
  cleanupRV04Fixture,
  reopenFixture,
  reopenMaterials,
  saveDraft,
  f,
  directory,
  course,
  materials,
  downloads,
  conversion,
  people,
  issuer,
  docx,
  nodeId,
  deadline,
  offering,
  record,
  pdf,
  source,
  use,
  baseInputs,
  packet,
  submit,
  register,
  prepare,
  selection,
  approve,
  publish,
  context,
  command,
  link,
  packageRequest,
  startSession,
  open,
  hit,
  makeZip,
  type Input,
  type Artifact,
  type Context,
  type Registered,
} from "./rv04-fixture";

beforeEach(({ task }) =>
  setupRV04Fixture({ persisted: task.name.startsWith("RV04-01") }),
);
afterEach(cleanupRV04Fixture);

it("RV04-01 admits signed bytes and rejects invalid permits, actors, owners and partial imports", async () => {
  const inputs = baseInputs();
  const permit = packet("import", inputs);
  await expect(
    openLocalMaterials(
      f.pg,
      directory,
      generateKeyPairSync("ed25519").publicKey,
    ),
  ).rejects.toThrow("RV04_ISSUER_KEY");
  await expect(submit(permit, inputs, "operator", false)).rejects.toThrow(
    "RV04_INVALID_SIGNATURE",
  );
  await expect(submit(permit, inputs, "manager")).rejects.toThrow(
    "RV04_OPERATOR_REQUIRED",
  );
  await expect(submit({ ...permit, scope: "PUBLIC" }, inputs)).rejects.toThrow(
    "RV04_INVALID_PERMIT",
  );
  await expect(
    submit({ ...permit, deliveryMethods: ["original_file"] }, inputs),
  ).rejects.toThrow("RV04_INVALID_PERMIT");
  await expect(
    submit({ ...permit, expiresAt: "2001-01-01T00:00:00Z" }, inputs),
  ).rejects.toThrow("RV04_PERMIT_INACTIVE");
  await expect(
    submit(permit, [{ ...inputs[0], bytes: pdf("wrong") }, ...inputs.slice(1)]),
  ).rejects.toThrow("RV04_FILE_MISMATCH");
  const forgedMime = [
    { ...inputs[0], bytes: Buffer.from("not PDF") },
    ...inputs.slice(1),
  ];
  await expect(
    submit(packet("bad-mime", forgedMime), forgedMime),
  ).rejects.toThrow("RV04_FILE_MISMATCH");
  const forgedDocx = [
    inputs[0],
    { ...inputs[1], bytes: Buffer.from("PK\u0003\u0004 not a DOCX") },
    inputs[2],
  ];
  await expect(
    submit(packet("bad-docx", forgedDocx), forgedDocx),
  ).rejects.toThrow("RV04_FILE_MISMATCH");
  const sourceMismatch = structuredClone(permit);
  sourceMismatch.materials[0].sources[0].sha256 = sha("wrong source");
  await expect(submit(sourceMismatch, inputs)).rejects.toThrow(
    "RV04_SOURCE_MISMATCH",
  );
  const wrongUse = structuredClone(permit);
  wrongUse.materials[2].uses[0].stageKey = "unknown";
  await expect(submit(wrongUse, inputs)).rejects.toThrow("RV04_USE_MISMATCH");
  const worksheetKey = "learn/local-editions/" + sha(docx) + ".docx";
  await f.pg.query(
    "INSERT INTO learn_storage_objects VALUES($1,'course','s1',$2,$3,'ready')",
    [worksheetKey, sha(docx), docx.length],
  );
  await expect(submit(permit, inputs)).rejects.toThrow("RV04_OBJECT_OWNER");
  expect(await readdir(path.join(directory, "local-edition-objects"))).toEqual(
    [],
  );
  for (const table of [
    "learn_rv04_permit",
    "learn_rv04_material",
    "learn_publish_candidates",
  ])
    expect((await f.pg.query("SELECT * FROM " + table)).rows).toHaveLength(0);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_storage_objects WHERE owner_id=$1",
        [subject],
      )
    ).rows,
  ).toHaveLength(0);
  await f.pg.query(
    "UPDATE learn_storage_objects SET owner_id=$1 WHERE object_key=$2",
    [subject, worksheetKey],
  );
  const concurrent = await Promise.all([
    submit(permit, inputs),
    submit(permit, inputs),
  ]);
  expect(concurrent.map((x) => x.replay).sort()).toEqual([false, true]);
  expect(concurrent[0].materials).toEqual(concurrent[1].materials);
  await expect(
    submit({ ...permit, issuer: "different" }, inputs),
  ).rejects.toThrow("RV04_PERMIT_CONFLICT");
  const plan = concurrent[0].materials.map((m) => ({
    ...use("D02"),
    assetId: m.assetId,
    required: false,
    release: "lesson" as const,
  }));
  const widened = {
    ...plan[2],
    offeringId: offering,
    release: "lesson" as const,
  };
  const { releaseMode: _mode, stageKey: _stage, ...artifact } = widened;
  await expect(prepare([artifact])).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    (await f.pg.query("SELECT * FROM learn_publish_candidates")).rows,
  ).toHaveLength(0);
  await expect(materials.revoke("manager", permit.id)).rejects.toThrow(
    "RV04_OPERATOR_REQUIRED",
  );
  expect(await materials.revoke("operator", permit.id)).toBe(true);
  expect(await materials.revoke("operator", permit.id)).toBe(false);
  await expect(submit(permit, inputs)).rejects.toThrow("RV04_PERMIT_INACTIVE");
  const packetDir = path.join(directory, "packet");
  const pem = path.join(directory, "issuer.pem");
  const manifest = Buffer.from(JSON.stringify(packet("owner-command", inputs)));
  await mkdir(packetDir);
  await writeFile(
    pem,
    issuer.publicKey.export({ type: "spki", format: "pem" }),
  );
  await writeFile(path.join(packetDir, "permit.json"), manifest);
  await writeFile(
    path.join(packetDir, "permit.sig"),
    sign(null, manifest, issuer.privateKey),
  );
  for (const input of inputs)
    await writeFile(
      path.join(packetDir, input.id + "." + input.format),
      input.bytes,
    );
  await f.pg.close();
  const options = {
    encoding: "utf8" as const,
    env: {
      PATH: process.env.PATH,
      TMPDIR: tmpdir(),
      LEARN_ADAPTER_MODE: "fixture",
      LEARN_LOCAL_FIXTURE: "1",
    },
  };
  const commandLocal = (...args: string[]) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["scripts/rv04-local/command.mjs", directory, pem, ...args],
        options,
      ),
    );
  const cli = commandLocal("import", "operator", packetDir);
  expect(cli).toMatchObject({
    permitId: "owner-command",
    digest: sha(manifest),
    replay: false,
  });
  await reopenFixture();
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_rv04_material WHERE permit_id='owner-command'",
      )
    ).rows,
  ).toHaveLength(3);
  await reopenMaterials();
  const entries = await register("owner-command", inputs);
  const candidate = await prepare(entries.map((r) => r.spec));
  const target = candidate.targets.find(
    (t) => t.assetId === entries[0].spec.assetId,
  )!;
  const fixed = selection(candidate, target);
  const selectionFile = path.join(directory, "selection.json");
  await writeFile(selectionFile, JSON.stringify(fixed));
  await f.pg.close();
  const proof = commandLocal(
    "review",
    "reviewer",
    selectionFile,
    path.join(packetDir, "guide.pdf"),
    "Offline owner command",
  );
  expect(proof).toMatchObject({
    reviewer: "reviewer",
    permitDigest: cli.digest,
    fileSha256: sha(inputs[0].bytes),
  });
  await reopenFixture();
  await candidatePreview(
    f.db,
    person("reviewer"),
    subject,
    candidate.id,
    candidate.candidateDigest,
    "management",
  );
  await publicationAction(f.db, person("reviewer"), subject, {
    action: "artifact-review",
    ...fixed,
    approved: true,
    evidence: proof.evidence,
  });
  record("approval", { ...fixed, ...proof });
  await f.pg.close();
  expect(commandLocal("revoke", "operator", "owner-command")).toEqual({
    revoked: true,
  });
  await reopenFixture();
  expect(
    (
      await f.pg.query(
        "SELECT revoked FROM learn_rv04_permit WHERE id='owner-command'",
      )
    ).rows,
  ).toEqual([{ revoked: true }]);
  record("case", {
    group: "01",
    result: "PASS",
    inputs: 3,
    rollback: "PASS",
    concurrentReplay: "PASS",
    ownerCommand: { ...cli, review: "PASS", revoke: "PASS" },
  });
}, 30000);

it("RV04-02 requires an independent byte review and preserves file-review guards", async () => {
  const entries = await register("review");
  const c = await prepare(entries.map((r) => r.spec));
  const t = c.targets.find((a) => a.assetId === entries[0].spec.assetId)!;
  const input = selection(c, t);
  const artifact = (
    evidence: string,
    actor = "reviewer",
    fingerprint = t.fingerprint,
  ) =>
    publicationAction(f.db, person(actor), subject, {
      action: "artifact-review",
      ...input,
      fingerprint,
      approved: true,
      evidence,
    });
  await expect(
    materials.offlineReview("manager", input, entries[0].bytes, "Self"),
  ).rejects.toThrow("RV04_REVIEWER_REQUIRED");
  await expect(
    materials.offlineReview("reviewer", input, pdf("different"), "Wrong file"),
  ).rejects.toThrow("RV04_REVIEW_FILE_MISMATCH");
  await expect(
    materials.offlineReview(
      "reviewer",
      { ...input, fingerprint: sha("wrong") },
      entries[0].bytes,
      "Wrong use",
    ),
  ).rejects.toThrow("RV04_REVIEW_FILE_MISMATCH");
  const proof = await materials.offlineReview(
    "reviewer",
    input,
    entries[0].bytes,
    "Independent offline inspection",
  );
  await expect(artifact(proof.evidence)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });
  await candidatePreview(
    f.db,
    person("reviewer"),
    subject,
    c.id,
    c.candidateDigest,
    "management",
  );
  await expect(artifact("TEXT_ONLY_CANNOT_ATTEST")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(artifact(proof.evidence, "manager")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    artifact(proof.evidence, "reviewer", sha("wrong")),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const other = c.targets.find((candidate) => candidate.id !== t.id)!;
  await expect(
    publicationAction(f.db, person("reviewer"), subject, {
      action: "artifact-review",
      ...selection(c, other),
      approved: true,
      evidence: proof.evidence,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await artifact(proof.evidence);
  const approved = await approve(c, entries);
  await expect(publish(approved, "reviewer")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await publish(approved);
  await expect(artifact(proof.evidence)).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });

  // Use the unconfigured file-review service with the local database. No converter, Worker or object source is wired.
  const files = createFileReviewService(async () => f.db, "real");
  const binding = (
    await files.index(person("reviewer"), subject)
  ).bindings.find((b) => b.id === t.bindingId)!;
  const pending = (await files.action(person("reviewer"), subject, {
    action: "prepare",
    requestId: randomUUID(),
    bindingId: binding.id,
    expectedFingerprint: binding.fingerprint,
    deliveryMethod: "original_file",
  })) as {
    reviewId: string;
    fingerprint: string;
    approvalNonce: string;
    state: string;
    pageCount: number;
    previewDigest: string;
  };
  expect(pending).toMatchObject({
    state: "prepared",
    pageCount: 0,
    previewDigest: "",
  });
  await expect(
    files.page(person("reviewer"), subject, pending.reviewId, 1),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    files.action(person("reviewer"), subject, {
      action: "approve",
      requestId: randomUUID(),
      reviewId: pending.reviewId,
      fingerprint: pending.fingerprint,
      approvalNonce: pending.approvalNonce,
      previewDigest: sha("missing"),
      attested: true,
      note: "no rendered pages",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });

  // Verify existing guards directly against ordinary source/controlled inputs in the same local SQL.
  const sqlGuard = async (
    target: Artifact,
    candidate: PublishCandidate,
    reason: string,
  ) => {
    let message: unknown;
    await expect(
      f.db.withIdentity(person("reviewer"), "management", async (sql) => {
        try {
          await sql.query(
            "SELECT learn_review_publish($1,$2,'artifact',$3,$4,true,$5)",
            [
              candidate.id,
              candidate.candidateDigest,
              target.id,
              target.fingerprint,
              "RV04_SYNTHETIC",
            ],
          );
        } catch (error) {
          message = (error as Error).message;
          throw error;
        }
      }),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    expect(message).toBe(reason);
  };
  const objects = fixtureDeliveryObjects(directory);
  const generator = createCourseDocuments(
    async () => f.db,
    async () => objects,
    async () => pdf("RV04 injected generator output"),
  );
  const generated = await generator.generate({
    subjectId: subject,
    nodeId: nodeId("D02"),
    kind: "guide_pdf",
    blockIds: [source("D02")],
  });
  const next = await prepare(entries.map((r) => r.spec));
  const candidateTarget = next.targets.find((r) => r.assetId === t.assetId)!;
  // Owner-only setup isolates each existing wrapper in the disposable database.
  await f.pg.query(
    "UPDATE learn_document_exports SET asset_id=$1 WHERE asset_id=$2",
    [t.assetId, generated.assetId],
  );
  await sqlGuard(candidateTarget, next, "CURRENT_FILE_REVIEW_REQUIRED");
  await f.pg.query(
    "UPDATE learn_document_exports SET asset_id=$1 WHERE asset_id=$2",
    [generated.assetId, t.assetId],
  );
  const manifestDigest = sha("synthetic source manifest");
  await f.pg.exec(
    "INSERT INTO learn_subjects VALUES('rv04-source','Synthetic source','v1')",
  );
  await f.pg.query(
    "INSERT INTO learn_course_source_imports(subject_id,manifest,manifest_digest,imported_by) VALUES('rv04-source','{}',$1,'manager')",
    [manifestDigest],
  );
  await f.pg.query(
    "INSERT INTO learn_controlled_courses VALUES($1,'rv04-source',$2,$3)",
    [subject, manifestDigest, sha("controlled fixture")],
  );
  await sqlGuard(candidateTarget, next, "CURRENT_FILE_REVIEW_REQUIRED");
  await f.pg.query("DELETE FROM learn_controlled_courses WHERE subject_id=$1", [
    subject,
  ]);
  // Simulate a legacy page already stored by an earlier reviewer. Its retirement needs no conversion.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXu0AAAAASUVORK5CYII=",
    "base64",
  );
  await f.db.transaction((sql) =>
    sql.query("SELECT learn_register_file_review($1,$2,$3::jsonb,$4)", [
      pending.reviewId,
      pending.fingerprint,
      JSON.stringify([{ png: png.toString("base64"), width: 1, height: 1 }]),
      "local-seeded-page",
    ]),
  );
  expect(
    await files.page(person("reviewer"), subject, pending.reviewId, 1),
  ).toEqual(png);
  const rendered = (
    await files.index(person("reviewer"), subject)
  ).reviews.find((r) => r.id === pending.reviewId)!;
  await expect(
    files.action(person("reviewer"), subject, {
      action: "approve",
      requestId: randomUUID(),
      reviewId: pending.reviewId,
      fingerprint: pending.fingerprint,
      approvalNonce: pending.approvalNonce,
      previewDigest: rendered.previewDigest,
      attested: true,
      note: "Legacy review must not replace offline approval",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await materials.revoke("operator", "review");
  await hit(
    "reviewer",
    "/api/manage/courses/" +
      subject +
      "/file-reviews/" +
      pending.reviewId +
      "/pages/1",
    403,
  );
  expect(conversion).not.toHaveBeenCalled();
  record("case", {
    group: "02",
    result: "PASS",
    fixturePreviewWorker: "NOT_CONFIGURED",
    previewConversionCalls: 0,
    fileReviewState: pending.state,
    pageCount: pending.pageCount,
    generatedGuard: "CURRENT_FILE_REVIEW_REQUIRED",
    controlledGuard: "CURRENT_FILE_REVIEW_REQUIRED",
    retiredLegacyPage: "HTTP_403",
  });
}, 30000);

it("RV04-03 traverses the formal SQL gate only with independent synthetic admission", async () => {
  const entries = await register(
    "formal",
    baseInputs().map((item) => ({ ...item, required: item.id === "guide" })),
  );
  let c = await approve(
    await prepare(
      entries.map((r) => r.spec),
      "formal",
    ),
    entries,
  );
  await expect(publish(c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.query(
    `INSERT INTO learn_publish_formal_admissions
    VALUES($1,$2,$3,$4,'SYNTHETIC_TEACHING','SYNTHETIC_FUNCTION','SYNTHETIC_CAPACITY','SYNTHETIC_PILOT','fixture-admitter','2099-01-01',false)`,
    [c.id, c.candidateDigest, c.publishNonce, c.plan.releaseScope],
  );
  await expect(publish(c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  c = await approve(c, [], ["teaching"]);
  for (const [column, value, restore] of [
    ["publish_nonce", "wrong-nonce", c.publishNonce],
    ["candidate_digest", sha("wrong"), c.candidateDigest],
    ["release_scope", "wrong-scope", c.plan.releaseScope],
    ["revoked", true, false],
  ] as const) {
    await f.pg.query(
      "UPDATE learn_publish_formal_admissions SET " +
        column +
        "=$1 WHERE candidate_id=$2",
      [value, c.id],
    );
    await expect(publish(c)).rejects.toMatchObject({ code: "DATA_CONFLICT" });
    await f.pg.query(
      "UPDATE learn_publish_formal_admissions SET " +
        column +
        "=$1 WHERE candidate_id=$2",
      [restore, c.id],
    );
  }
  await f.pg.exec(
    "UPDATE learn_rv04_permit SET expires_at='2001-01-01' WHERE id='formal'",
  );
  await expect(publish(c)).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.query(
    "UPDATE learn_rv04_permit SET expires_at=$1 WHERE id='formal'",
    [deadline],
  );
  const result = await publish(c);
  expect(result).toMatchObject({ siteState: "formal", subjectId: subject });
  record("case", {
    group: "03",
    result: "PASS",
    mode: "LOCAL_SYNTHETIC_FORMAL_BRANCH",
    candidateId: c.id,
    candidateDigest: c.candidateDigest,
    publishNonce: c.publishNonce,
    formalIntegration: "NOT_RUN",
  });
}, 30000);

it("RV04-04 retires old PDFs, links and ZIPs across source changes, replays and permit revocation", async () => {
  const first = await register("edition-a");
  const initial = await approve(await prepare(first.map((r) => r.spec)), first);
  await publish(initial);
  for (const i of [0, 1, 2]) await startSession(context(i));
  await f.pg.exec(
    "UPDATE learn_classes SET state='archived',alumni_access_enabled=true WHERE id='rv04-c'",
  );
  const guide = (c: PublishCandidate, entries: Registered) =>
    c.targets.find((t) => t.assetId === entries[0].spec.assetId)!;
  const worksheet = (c: PublishCandidate, entries: Registered) =>
    c.targets.find((t) => t.assetId === entries[1].spec.assetId)!;
  const a = guide(initial, first);
  const oldPackages = [];
  for (const [i, p] of people.entries()) {
    expect(sha(await hit(p.user, link(a, context(i)), 200))).toBe(a.fileSha256);
    oldPackages.push(await makeZip(i, [a, worksheet(initial, first)]));
  }
  const src = course.lessons[0].blocks[0];
  const originalText = src.markdown;
  async function replaceSource(text: string) {
    src.markdown = text;
    await saveDraft();
    await publish(await approve(await prepare([]), []));
    for (const i of [0, 1]) await open(context(i));
  }
  await replaceSource("RV04 updated source B");
  const next = await register("edition-b", baseInputs("B"));
  const pending = await approve(await prepare(next.map((r) => r.spec)), []);
  await publish(pending);
  for (const i of [0, 1]) await open(context(i));
  const b = guide(pending, next);
  for (const [i, p] of people.entries()) {
    for (const url of [link(a, context(i)), oldPackages[i]]) {
      await hit(p.user, url, 403);
      await hit(p.user, url, 403, "HEAD");
      await hit(p.user, url, 403, "GET", "bytes=0-7");
    }
    await hit(p.user, link(b, context(i)), 403);
    await expect(
      downloads.enqueue(
        person(p.user),
        "learner",
        packageRequest([b], context(i)),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  const approved = await approve(await prepare(next.map((r) => r.spec)), next);
  await publish(approved);
  for (const i of [0, 1]) await open(context(i));
  const bPackages = [];
  for (const [i, p] of people.entries()) {
    expect(sha(await hit(p.user, link(b, context(i)), 200))).toBe(b.fileSha256);
    bPackages.push(await makeZip(i, [b, worksheet(approved, next)]));
    await hit(p.user, oldPackages[i], 403);
  }
  await hit("u2", link(b, context(0)), 403);
  await hit("anonymous", link(b, context(0)), 401);
  await f.pg.exec(
    "UPDATE learn_classes SET alumni_access_enabled=false WHERE id='rv04-c'",
  );
  await hit("alumni", link(b, context(2)), 403);
  await f.pg.exec(
    "UPDATE learn_classes SET alumni_access_enabled=true WHERE id='rv04-c'",
  );
  await replaceSource(originalText);
  const staleReplay = await register("edition-a");
  expect(staleReplay[0].spec.assetId).toBe(a.assetId);
  await expect(prepare(staleReplay.map((r) => r.spec))).rejects.toMatchObject({
    code: "DATA_CONFLICT",
  });

  const restored = await register("edition-a-restored");
  const afterReturn = await approve(
    await prepare(restored.map((r) => r.spec)),
    restored,
  );
  await publish(afterReturn);
  for (const i of [0, 1]) await open(context(i));
  const restoredGuide = guide(afterReturn, restored);
  expect(restoredGuide.fileSha256).toBe(a.fileSha256);
  expect(restoredGuide.bindingId).not.toBe(a.bindingId);
  for (const [i, p] of people.entries()) {
    await hit(p.user, link(a, context(i)), 403);
    await hit(p.user, oldPackages[i], 403);
    await hit(p.user, link(b, context(i)), 403);
    await hit(p.user, bPackages[i], 403);
    await hit(p.user, link(restoredGuide, context(i)), 200);
  }
  const revokedPackage = await makeZip(0, [restoredGuide]);
  expect(await materials.revoke("operator", "edition-a-restored")).toBe(true);
  await hit("u1", link(restoredGuide, context(0)), 403);
  await hit("u1", revokedPackage, 403);
  await expect(prepare(restored.map((r) => r.spec))).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  const relicensed = await register("edition-a-relicensed");
  const newCandidate = await prepare(relicensed.map((r) => r.spec));
  expect(newCandidate.targets.every((t) => !t.approved)).toBe(true);
  const independent = await approve(newCandidate, relicensed);
  await publish(independent);
  for (const i of [0, 1]) await open(context(i));
  const newGuide = guide(independent, relicensed);
  const freshZip = await makeZip(0, [newGuide]);
  await hit("u1", link(newGuide, context(0)), 200);
  await hit("u1", link(restoredGuide, context(0)), 403);
  await hit("u1", revokedPackage, 403);
  // Move the synthetic expiry to the past to exercise read-time authorization without a timer.
  await f.pg.exec(
    "UPDATE learn_rv04_permit SET expires_at='2001-01-01' WHERE id='edition-a-relicensed'",
  );
  await hit("u1", link(newGuide, context(0)), 403);
  await hit("u1", freshZip, 403);
  expect(
    (await f.pg.query("SELECT state FROM learn_classes WHERE id='rv04-c'"))
      .rows[0],
  ).toEqual({ state: "archived" });
  record("case", {
    group: "04",
    result: "PASS",
    sourceReplay: "A→B→A",
    archivedCohort: true,
    relicense: "FRESH_APPROVAL",
    expiredDownloads: "DENIED",
    expiredZip: "DENIED",
  });
}, 30000);

it("RV04-05 verifies synthetic teaching stages, branch isolation and D16 ZIP 16+1", async () => {
  const txt = (
    id: string,
    code: string,
    stage: string | null = null,
    audience: Use["audience"] = "learner",
  ): Input => ({
    id,
    format: "txt",
    bytes: Buffer.from("RV04 " + id),
    uses: [use(code, stage, audience)],
    sources: [
      source(code, audience === "teacher" ? "teacher" : (stage ?? "intro")),
    ],
  });
  const chapters: Input[] = [
    ...baseInputs(),
    txt("M05", "D02", "d02-c"),
    txt("D02-review", "D02", "d02-review"),
    txt("R01", "D06-X01", "d06-r01"),
    txt("teacher-handout", "D02", null, "teacher"),
    ...["D06", "D06-X01", "D06-X02", "D06-X03"].map((code) =>
      txt(code + "-initial", code),
    ),
  ];
  const d16: Input[] = Array.from({ length: 17 }, (_, index) => {
    const id = "D16-M" + String(index + 1).padStart(2, "0");
    if ([0, 4].includes(index))
      return { ...txt(id, "D16"), format: "pdf", bytes: pdf(id) };
    if ([1, 9].includes(index))
      return { ...txt(id, "D16"), format: "docx", bytes: docx };
    return txt(id, "D16", index === 16 ? "d16-review" : null);
  });
  const registered = await register("teaching", [...chapters, ...d16]);
  const c = await approve(
    await prepare(registered.map((r) => r.spec)),
    registered,
  );
  await publish(c);
  const target = (index: number) =>
    c.targets.find((t) => t.assetId === registered[index].spec.assetId)!;
  const ctx = context(0);
  await startSession(ctx);
  const initial = async (context: Context) =>
    JSON.stringify(
      await sessionMaterials(f.db, person("u1"), {
        classId: context.classId,
        enrollmentId: context.enrollmentId,
        sessionId: context.teachingSessionId,
      }),
    );
  for (const i of [2, 3, 4]) {
    expect(await initial(ctx)).not.toContain(target(i).assetId);
    await hit("u1", link(target(i), ctx), 403);
  }
  expect(await initial(ctx)).not.toContain("RV04 D02 teacher");
  expect(await initial(ctx)).not.toContain("RV04 D02 internal_answer");
  await hit("u1", link(target(6), ctx), 403);
  for (const block of [source("D02", "teacher"), source("D02", "answer")]) {
    await expect(
      f.db.withIdentity(person("u1"), "learner", (sql) =>
        sql.query(
          "SELECT learn_resolve_access('content',$1,'read',$2::jsonb)",
          [block, JSON.stringify(ctx)],
        ),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  const release = (context: Context, stageKey: string) =>
    command(context, {
      action: "release_stage",
      sessionId: context.teachingSessionId,
      stageKey,
    });
  const checkpoint = (context: Context, checkpointKey: string) =>
    command(context, {
      action: "record_checkpoint",
      sessionId: context.teachingSessionId,
      enrollmentId: context.enrollmentId,
      checkpointKey,
      fileName: checkpointKey + ".txt",
      fileSha256: sha(checkpointKey),
      attested: true,
    });
  await release(ctx, "d02-c");
  await hit("u1", link(target(3), ctx), 200);
  await expect(release(ctx, "d02-m04")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await checkpoint(ctx, "v0-saved");
  await hit("u1", link(target(2), ctx), 403);
  await release(ctx, "d02-m04");
  await hit("u1", link(target(2), ctx), 200);
  await release(ctx, "d02-review");
  await hit("u1", link(target(4), ctx), 200);
  await command(ctx, { action: "close", sessionId: ctx.teachingSessionId });

  for (const [offset, code] of [
    "D06",
    "D06-X01",
    "D06-X02",
    "D06-X03",
  ].entries()) {
    const branch = context(0, code);
    await startSession(branch, code);
    await hit("u1", link(target(7 + offset), branch), 200);
    await hit("u1", link(target(5), branch), 403);
    expect(await initial(branch)).not.toContain(target(5).assetId);
    if (code === "D06-X01") {
      await expect(release(branch, "d06-r01")).rejects.toMatchObject({
        code: "ACCESS_DENIED",
      });
      await checkpoint(branch, "inquiry-saved");
      await hit("u1", link(target(5), branch), 403);
      await release(branch, "d06-r01");
      await hit("u1", link(target(5), branch), 200);
      await hit("u2", link(target(5), branch), 403);
    }
    await command(branch, {
      action: "close",
      sessionId: branch.teachingSessionId,
    });
  }

  const ctx16 = context(0, "D16");
  await startSession(ctx16, "D16");
  const d16Targets = d16.map((_, index) => target(chapters.length + index));
  for (const [i, original] of d16.slice(0, 10).entries())
    expect(sha(await hit("u1", link(d16Targets[i], ctx16), 200))).toBe(
      sha(original.bytes),
    );
  await hit("u1", link(d16Targets[16], ctx16), 403);
  expect(await initial(ctx16)).not.toContain(d16Targets[16].assetId);
  await release(ctx16, "d16-review");
  await expect(
    downloads.enqueue(
      person("u1"),
      "learner",
      packageRequest(d16Targets, ctx16),
    ),
  ).rejects.toMatchObject({ code: "INVALID_PACKAGE" });
  await makeZip(0, d16Targets.slice(0, 16), ctx16);
  await makeZip(0, d16Targets.slice(16), ctx16);
  await hit("anonymous", link(d16Targets[0], ctx16), 401);
  await hit("u2", link(d16Targets[0], ctx16), 403);
  record("case", {
    group: "05",
    result: "PASS",
    source: "SYNTHETIC",
    branches: ["D06", "D06-X01", "D06-X02", "D06-X03"],
    d16Originals: d16
      .slice(0, 10)
      .map((i) => ({ id: i.id, format: i.format, sha256: sha(i.bytes) })),
    d16ZipSizes: [16, 1],
  });
}, 30000);
