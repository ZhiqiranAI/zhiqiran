import { beforeAll, afterAll, it, expect } from "vitest";
import { mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fixture, reset, person } from "./platform-fixture";
import * as api from "../src/server/sample-publication.server";
import {
  freezeTeachingAcceptance,
  teachingAcceptanceSchema,
} from "../src/server/teaching-acceptance.server";
import { importCourse, draftCourse } from "../src/server/courses.server";
const root = path.resolve(".artifacts/f0703"),
  sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
let f: Awaited<ReturnType<typeof fixture>>, x: any, rehearsal: any;
beforeAll(async () => {
  await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });
  f = await fixture();
  await reset(f.pg);
  const loader = new URL(
      "../scripts/sample-edition-fixture.mjs",
      import.meta.url,
    ).href,
    { setupEdition } = await import(/* @vite-ignore */ loader);
  x = await setupEdition({
    pg: f.pg,
    db: f.db,
    api,
    directory: root,
    loadEdition: api.readSamplePublication,
    openSessions: false,
    evidence: root + "/native",
  });
  const flow = new URL(
      "../scripts/sample-teaching-rehearsal.mjs",
      import.meta.url,
    ).href,
    { rehearseTeaching } = await import(/* @vite-ignore */ flow);
  rehearsal = await rehearseTeaching({
    x,
    pg: f.pg,
    db: f.db,
    api,
    directory: root,
    out: root + "/rehearsal",
  });
  await writeFile(
    root + "/p-freeze.json",
    JSON.stringify(await freezeTeachingAcceptance(), null, 2) + "\n",
  );
}, 240000);
afterAll(async () => {
  await f?.pg.close();
});
it("F0703-PAGES all 95 source pages become real 16:9 slides with private oral notes, 420 minutes per day and a separate R01", async () => {
  expect(x.edition.sourcePages).toBe(95);
  expect(x.edition.sourceMinutes).toBe(1260);
  expect(x.edition.course.experience.slides).toHaveLength(96);
  expect(
    x.edition.publication.files.filter((f: any) => f.kind === "slides_pdf"),
  ).toHaveLength(18);
  expect(
    x.edition.publication.files.filter((f: any) => f.kind === "guide_pdf"),
  ).toHaveLength(6);
  expect(
    x.edition.publication.files.filter((f: any) => f.kind === "handout_pdf"),
  ).toHaveLength(3);
  for (const day of ["D02", "D06", "D16"])
    expect(
      x.edition.course.lessons
        .find((l: any) => l.code === day)
        .blocks.some(
          (b: any) =>
            b.id.endsWith("teacher-handout") && b.audience === "teacher",
        ),
    ).toBe(true);
  expect(
    x.edition.resources.filter((r: any) => r.fileName.endsWith(".docx")),
  ).toHaveLength(5);
});
it("F0703-FILES actual PDFs, separate learner/teacher inventories, registered current source dependencies and independent use approvals", async () => {
  expect(x.edition.resources).toHaveLength(62);
  expect(x.edition.artifactPlan).toHaveLength(93);
  expect(x.receipt.reviews).toHaveLength(41);
  for (const r of x.edition.resources) {
    expect(sha(r.bytes)).toBe(r.sha256);
    if (r.mime === "application/pdf")
      expect(r.bytes.subarray(0, 5).toString()).toBe("%PDF-");
  }
  const inventories = x.edition.resources.filter((r: any) =>
    r.assetId.endsWith("file-list"),
  );
  expect(inventories).toHaveLength(9);
  for (const r of inventories.filter(
    (r: any) => r.classification === "learner",
  ))
    expect(r.bytes.toString()).not.toMatch(/教师讲义|教师备注|R01|d02-m04/);
  const deps = await f.pg.query<{ n: number }>(
    "SELECT count(*) n FROM learn_artifact_dependencies",
  );
  expect(Number(deps.rows[0].n)).toBeGreaterThan(95);
  const previews = x.receipt.reviews.filter((r: any) =>
    x.edition.publication.files.some((s: any) => s.id === r.assetId),
  );
  expect(previews).toHaveLength(27);
  expect(previews.every((r: any) => r.pageCount > 0 && r.pageCount <= 12)).toBe(
    true,
  );
});
it("F0703-REHEARSE six sessions deliberately opened in order, V0/M04 and inquiry/R01 gated, all actual role files and ten background ZIPs verified", () => {
  expect(rehearsal.result).toBe("PASS_LOCAL_TEACHING_REHEARSAL");
  expect(rehearsal.packages).toHaveLength(10);
  expect(rehearsal.files).toHaveLength(93);
  expect(
    rehearsal.events
      .filter((e: any) => e.action === "open_initial")
      .map((e: any) => e.sessionId),
  ).toEqual(
    ["d02", "d06", "d06-x01", "d06-x02", "d06-x03", "d16"].map(
      (key) => x.sessions[key],
    ),
  );
  expect(
    rehearsal.packages
      .filter((p: any) => p.role === "learner" && p.key === "d16")
      .map((p: any) => p.inputs.length),
  ).toEqual([16, 1]);
  expect(rehearsal.actualTeachingMinutes).toBe(null);
  expect(rehearsal.actualIndependentReplay).toBe(false);
  expect(rehearsal.realToolCalls).toBe(0);
  expect(rehearsal.gates).toBe("NOT_RUN");
});
it("F0703-PRIVATE learner and projection never acquire original teacher manuscript/notes/PDF even with known IDs and teacher binding", async () => {
  const downloads = api.createDownloads(
    async () => f.db,
    async () => api.fixtureDeliveryObjects(root),
  );
  for (const artifact of x.edition.artifactPlan.filter((a: any) =>
    a.assetId.endsWith(".handout"),
  )) {
    const b = await f.pg.query<{ id: string }>(
      "SELECT id FROM learn_access_bindings WHERE asset_id=$1 AND audience='teacher' AND purpose='download'",
      [artifact.assetId],
    );
    await expect(
      downloads.resource(
        person("u1"),
        "learner",
        artifact.assetId,
        b.rows[0].id,
        x.context("d16"),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  const projection = await api.presentation(
    f.db,
    person("teacher"),
    "projection",
    { classId: "fde-class-a", sessionId: x.sessions.d16 },
  );
  expect(projection.notes).toBeUndefined();
  expect(JSON.stringify(projection)).not.toMatch(
    /讲述要点|互动与节奏|视觉建议/,
  );
}, 30000);
it("F0703-FREEZE freezes 14 real-tool/independent/trial cases with source hashes and no invented execution, operators, receipts or Gate pass", async () => {
  const frozen = await freezeTeachingAcceptance();
  expect(frozen.result).toBe("FROZEN_DEFINITION_ONLY");
  expect(frozen.plan.cases).toHaveLength(14);
  expect(frozen.files).toHaveLength(62);
  expect(
    frozen.plan.cases.every(
      (c) =>
        c.execution === "NOT_RUN" &&
        !c.evidence.length &&
        c.operator === null &&
        c.reviewer === null,
    ),
  ).toBe(true);
  expect(frozen.courseGates.G1).toBe("NOT_RUN");
  expect(frozen.admission.candidateSha).toBe(null);
  const raw = JSON.parse(
    await readFile("content/private/fde-publication/p-acceptance.json", "utf8"),
  );
  for (const mutate of [
    (p: any) => (p.execution = "PASS"),
    (p: any) => p.cases.pop(),
    (p: any) => (p.cases[0].operator = "fake-independent"),
    (p: any) => p.cases[0].evidence.push("synthetic-receipt"),
    (p: any) => (p.cases[5].budgetMinutes = 0),
  ]) {
    const p = structuredClone(raw);
    mutate(p);
    expect(teachingAcceptanceSchema.safeParse(p).success).toBe(false);
  }
});
it("F0703-DEPENDENCY stale source manuscripts cannot publish old generated files or reuse current approvals", async () => {
  const draft = await draftCourse(
      f.db,
      person("manager"),
      "fde-classroom-samples",
    ),
    course = structuredClone(draft.course);
  course.lessons[0].blocks.find((b) => b.id.endsWith("slide-p01"))!.markdown +=
    "\n源改变需要重新生成与审批";
  const changed = await importCourse(
      f.db,
      person("manager"),
      course,
      draft.draftDigest,
    ),
    ctx = await api.publicationContext(
      f.db,
      person("manager"),
      "fde-classroom-samples",
    );
  await expect(
    api.publicationAction(f.db, person("manager"), "fde-classroom-samples", {
      action: "prepare",
      expectedDraftDigest: changed.draftDigest,
      expectedCurrentDigest: ctx.currentDigest,
      plan: ctx.candidates[0].plan,
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
