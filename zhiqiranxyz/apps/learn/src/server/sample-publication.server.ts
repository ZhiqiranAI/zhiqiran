import {
  readFile,
  writeFile,
  mkdir,
  lstat,
  readdir,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { publicationSourceSchema as configSchema } from "@zhiqiranxyz/core/courses/teaching-publication";
import type { Course } from "@zhiqiranxyz/core/courses";
import type { DocumentModel } from "@zhiqiranxyz/core/courses/documents";
import { readSampleEdition } from "./sample-edition.server";
import { readSourceBundle } from "./source-import.server";
import { parseCourse } from "./courses.server";
import { renderCourseDocument } from "./course-document-renderer.server";
import { DataError } from "./platform/database.server";
export {
  createDatabase,
  importSourceBundle,
  importCourse,
  currentCourse,
  publicationAction,
  publicationContext,
  candidatePreview,
  createFileReviewService,
  convertDocument,
  classroomContext,
  classroomCommand,
  sessionMaterials,
} from "./sample-edition.server";
export { presentation } from "./presentation.server";
export { createDownloads } from "./downloads.server";
export { fixtureDeliveryObjects } from "./delivery-objects.server";
export { createPackageWorker } from "./package-worker.server";
const sha = (b: Buffer | string) =>
  createHash("sha256").update(b).digest("hex");
const S = "fde-classroom-samples",
  root = () => path.resolve("content/private/fde-publication");
type Resource = Awaited<
  ReturnType<typeof readSampleEdition>
>["resources"][number] & {
  classification?: "learner" | "teacher";
  sourceBlocks?: { id: string; digest: string }[];
};
type Spec = {
  id: string;
  day: string;
  lessonId: string;
  nodeId: string;
  kind: "slides_pdf" | "guide_pdf" | "handout_pdf";
  audience: "learner" | "teacher";
  stageKey: string | null;
  blockIds: string[];
  fileName: string;
};
async function recipe() {
  const parent = await readSampleEdition(),
    source = await readSourceBundle(),
    raw = await readFile(path.join(root(), "publication.json")),
    config = configSchema.parse(JSON.parse(raw.toString()));
  if (config.sourceManifestDigest !== source.manifestDigest)
    throw new DataError("PUBLICATION_SOURCE_CHANGED");
  const texts = new Map<string, string>();
  for (const p of config.pages) {
    const src = source.data.get(p.sourceFileId);
    if (!src || sha(src) !== p.sourceSha256)
      throw new DataError("PUBLICATION_SOURCE_CHANGED");
    for (const [name, digest] of [
      [p.screenFile, p.screenSha256],
      [p.notesFile, p.notesSha256],
    ]) {
      const loc = path.join(root(), name);
      if ((await lstat(loc)).isSymbolicLink())
        throw new DataError("PUBLICATION_LINK_REFUSED");
      const b = await readFile(loc);
      if (sha(b) !== digest)
        throw new DataError("PUBLICATION_MANUSCRIPT_CHANGED");
      texts.set(name, b.toString());
    }
    const n = Number(p.page.slice(1));
    let expectedLesson = p.day.toLowerCase(),
      expectedStage: string | null = null;
    if (p.day === "D02")
      expectedStage =
        n === 13
          ? "d02-c"
          : n === 28 || n === 29
            ? "d02-m04"
            : n >= 30
              ? "d02-review"
              : null;
    if (p.day === "D06") {
      if (n >= 25 && n <= 27) expectedLesson = "d06-x0" + (n - 24);
      else if (n >= 28) expectedStage = "d06-review";
    }
    if (p.day === "D16" && n >= 27) expectedStage = "d16-review";
    if (p.lesson !== expectedLesson || p.stageKey !== expectedStage)
      throw new DataError("PUBLICATION_RELEASE_MAP_CHANGED");
    // Screen extraction is exact: oral notes/answers never become learner slides.
    const original = src
      .toString()
      .split(new RegExp("^#{2,3} " + p.page + " ", "m"))[1]
      ?.split(/^#{2,3} P\d{2} /m)[0];
    const screen = original
      ?.match(/\*\*上屏文字\*\*\s*\n([\s\S]*?)(?=\n\*\*讲述要点)/)?.[1]
      .trim();
    if (screen !== texts.get(p.screenFile)!.trim())
      throw new DataError("PUBLICATION_SCREEN_CHANGED");
  }
  for (const [day, count] of [
    ["D02", 33],
    ["D06", 32],
    ["D16", 30],
  ] as const) {
    const rows = config.pages.filter((p) => p.day === day);
    if (
      rows.length !== count ||
      new Set(rows.map((p) => p.page)).size !== count ||
      rows.reduce((n, p) => n + p.minutes, 0) !== 420
    )
      throw new DataError("PUBLICATION_PAGE_MAP_CHANGED");
  }
  const course = structuredClone(parent.course),
    specs: Spec[] = [];
  const groups = new Map<string, string[]>();
  for (const p of config.pages) {
    const lesson = course.lessons.find((l) => l.id === S + "." + p.lesson);
    if (!lesson) throw new DataError("PUBLICATION_LESSON_CHANGED");
    const blockId =
        S + "." + p.day.toLowerCase() + ".slide-" + p.page.toLowerCase(),
      notesId = blockId + ".notes";
    lesson.blocks.push({
      id: blockId,
      title: p.day + " " + p.page + " " + p.title,
      kind: "text",
      audience: "learner",
      release: p.stageKey ? "manual_stage" : "lesson",
      ...(p.stageKey ? { stageKey: p.stageKey } : {}),
      source: { ref: p.sourceFileId + "#" + p.page, kind: "learner_authored" },
      markdown: texts.get(p.screenFile)!,
    });
    lesson.blocks.push({
      id: notesId,
      title: p.day + " " + p.page + " 教师备注",
      kind: "text",
      audience: "teacher",
      release: "lesson",
      source: {
        ref: p.sourceFileId + "#" + p.page,
        kind: "teacher_manuscript",
      },
      markdown: texts.get(p.notesFile)!,
    });
    course.experience!.slides.push({
      id: blockId + ".frame",
      blockId,
      notesBlockId: notesId,
    });
    const key = p.lesson + ":" + (p.stageKey ?? "initial");
    groups.set(key, [...(groups.get(key) ?? []), blockId]);
  }
  // R01 is a separate extra slide, never part of the 95 source-page initial PDFs.
  const r01 = parent.resources.find((r) => r.assetId === S + ".d06-x01.R01")!,
    x01 = course.lessons.find((l) => l.code === "D06-X01")!,
    r01Id = S + ".d06-x01.reply-slide";
  x01.blocks.push({
    id: r01Id,
    title: "X01 收到协调员回复",
    kind: "text",
    audience: "learner",
    release: "manual_stage",
    stageKey: "d06-r01",
    source: { ref: r01.sourceIds.join(","), kind: "learner_authored" },
    markdown: r01.bytes.toString(),
  });
  course.experience!.slides.push({ id: r01Id + ".frame", blockId: r01Id });
  groups.set("d06-x01:d06-r01", [r01Id]);
  for (const day of config.teacherHandouts) {
    const bytes = source.data.get(day.sourceFileId);
    if (!bytes || sha(bytes) !== day.sha256)
      throw new DataError("PUBLICATION_HANDOUT_CHANGED");
    const lesson = course.lessons.find((l) => l.code === day.day)!,
      blockId = S + "." + day.day.toLowerCase() + ".teacher-handout";
    lesson.blocks.push({
      id: blockId,
      title: day.day + " 教师完整讲义",
      kind: "text",
      audience: "teacher",
      release: "lesson",
      source: { ref: day.sourceFileId, kind: "teacher_manuscript" },
      markdown: bytes.toString(),
    });
    specs.push({
      id: S + "." + day.day.toLowerCase() + ".handout",
      day: day.day,
      lessonId: lesson.id,
      nodeId: lesson.id + ".node",
      kind: "handout_pdf",
      audience: "teacher",
      stageKey: null,
      blockIds: [blockId],
      fileName: day.day + "-教师讲义.pdf",
    });
  }
  for (const [key, blockIds] of groups) {
    const [lessonCode, phase] = key.split(":"),
      lesson = course.lessons.find((l) => l.id === S + "." + lessonCode)!,
      stageKey = phase === "initial" ? null : phase,
      day = lessonCode.slice(0, 3).toUpperCase();
    // Keep the converter's existing 12-page bound. Large initial decks are
    // separate explicit uses; no expansion of native resource limits.
    for (let offset = 0; offset < blockIds.length; offset += 10) {
      const part = Math.floor(offset / 10) + 1;
      specs.push({
        id: S + "." + lessonCode + "." + phase + ".slides-" + part,
        day,
        lessonId: lesson.id,
        nodeId: lesson.id + ".node",
        kind: "slides_pdf",
        audience: "learner",
        stageKey,
        blockIds: blockIds.slice(offset, offset + 10),
        fileName:
          lessonCode.toUpperCase() + "-" + phase + "-课件-" + part + ".pdf",
      });
    }
    if (phase === "initial")
      specs.push({
        id: S + "." + lessonCode + ".initial.guide",
        day,
        lessonId: lesson.id,
        nodeId: lesson.id + ".node",
        kind: "guide_pdf",
        audience: "learner",
        stageKey: null,
        blockIds: [lesson.id + ".reader"],
        fileName: lessonCode.toUpperCase() + "-学员指导.pdf",
      });
  }

  const renderer = await readFile("scripts/render-course-document.py"),
    builder = await readFile("src/server/sample-publication.server.ts");
  const recipeDigest = sha(
    Buffer.concat([
      raw,
      Buffer.from(parent.editionDigest),
      Buffer.from(sha(renderer)),
      Buffer.from(sha(builder)),
    ]),
  );
  course.localSource!.editionDigest = recipeDigest;
  return {
    parent,
    source,
    config,
    course: parseCourse(course),
    specs,
    recipeDigest,
  };
}
function model(course: Course, s: Spec): DocumentModel {
  const blocks = course.lessons.flatMap((l) => l.blocks);
  return {
    version: 1,
    subjectId: S,
    nodeId: s.nodeId,
    lessonId: s.lessonId,
    title: s.fileName.replace(/\.pdf$/, ""),
    kind: s.kind,
    audience: s.audience,
    sections: s.blockIds.map((id) => {
      const b = blocks.find((b) => b.id === id)!;
      return {
        id,
        title: b.title,
        markdown: b.markdown,
        digest: sha(b.markdown),
        release: b.release,
        stageKey: s.stageKey,
      };
    }),
  };
}
export async function buildSamplePublication() {
  if (
    (process.env.LEARN_ADAPTER_MODE ?? "fixture") !== "fixture" ||
    process.env.NODE_ENV === "production"
  )
    throw new DataError("PUBLICATION_FIXTURE_ONLY");
  const a = await recipe(),
    files = [];
  await mkdir(path.join(root(), "files"), { recursive: true });
  for (const spec of a.specs) {
    const m = model(a.course, spec),
      bytes = await renderCourseDocument(m);
    await writeFile(path.join(root(), "files", spec.fileName), bytes);
    files.push({
      ...spec,
      file: "files/" + spec.fileName,
      sha256: sha(bytes),
      size: bytes.length,
      sourceBlocks: m.sections.map((s) => ({ id: s.id, digest: s.digest })),
      sourceRecipeDigest: sha(JSON.stringify(m)),
    });
  }
  for (const name of await readdir(path.join(root(), "files")))
    if (!files.some((f) => f.fileName === name))
      await unlink(path.join(root(), "files", name));
  const result = {
    version: 1,
    scope: "LOCAL_CONTROLLED_ONLY",
    rights: "UNKNOWN_RELEASE_RIGHTS",
    recipeDigest: a.recipeDigest,
    sourcePages: a.config.sourcePages,
    sourceMinutes: a.config.sourceMinutes,
    files,
  };
  await writeFile(
    path.join(root(), "generated.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  return result;
}
export async function readSamplePublication() {
  const a = await recipe(),
    raw = await readFile(path.join(root(), "generated.json")),
    generated = JSON.parse(raw.toString());
  if (
    generated.recipeDigest !== a.recipeDigest ||
    generated.files.length !== a.specs.length
  )
    throw new DataError("PUBLICATION_RECIPE_CHANGED");
  const resources: Resource[] = [...a.parent.resources],
    artifactPlan = [...a.parent.artifactPlan];
  for (const spec of a.specs) {
    const f = generated.files.find((f: Spec) => f.id === spec.id),
      m = model(a.course, spec);
    if (
      !f ||
      f.file !== "files/" + spec.fileName ||
      f.sourceRecipeDigest !== sha(JSON.stringify(m))
    )
      throw new DataError("PUBLICATION_RECIPE_CHANGED");
    const bytes = await readFile(path.join(root(), f.file));
    if (sha(bytes) !== f.sha256 || bytes.length !== f.size)
      throw new DataError("PUBLICATION_OUTPUT_CHANGED");
    resources.push({
      assetId: spec.id,
      mime: "application/pdf",
      bytes,
      sha256: f.sha256,
      size: f.size,
      kind: "branch_authored",
      classification: spec.audience,
      sourceIds: spec.blockIds,
      fileName: spec.fileName,
      sourceBlocks: m.sections.map((s) => ({ id: s.id, digest: s.digest })),
    });
    artifactPlan.push({
      assetId: spec.id,
      nodeId: spec.nodeId,
      audience: spec.audience,
      purpose: "download",
      offeringId: spec.audience === "learner" ? "fde-samples-offline" : null,
      release: spec.stageKey ? "manual_stage" : "lesson",
      ...(spec.stageKey ? { stageKey: spec.stageKey } : {}),
      required: !spec.stageKey && spec.audience === "learner",
    });
    if (!spec.stageKey && spec.audience === "learner")
      a.course.lessons
        .find((l) => l.id === spec.lessonId)!
        .requirements!.assets.push(spec.id);
  }
  // Teachers receive separate explicit original-file uses; no source teacher Word is reclassified.
  for (const r of a.parent.resources.filter((r) => r.kind !== "worksheet")) {
    const day = r.assetId.includes(".d02.")
      ? "d02"
      : r.assetId.includes(".d16.")
        ? "d16"
        : "d06";
    artifactPlan.push({
      assetId: r.assetId,
      nodeId: S + "." + day + ".node",
      audience: "teacher",
      purpose: "download",
      offeringId: null,
      release: "lesson",
      required: false,
    });
  }
  const inventories = [];
  for (const lesson of a.course.lessons) {
    const base = artifactPlan.filter(
        (b) =>
          b.nodeId === lesson.id + ".node" &&
          b.audience === "learner" &&
          b.release === "lesson",
      ),
      rows = base.map((b) => {
        const r = resources.find((r) => r.assetId === b.assetId)!;
        return `${r.fileName}\t${r.mime}\t${r.size}\t${r.sha256}`;
      });
    inventories.push({
      id: lesson.id + ".file-list",
      lessonId: lesson.id,
      audience: "learner" as const,
      rows,
      title: lesson.code + " 初始文件清单",
    });
  }
  for (const day of ["d02", "d06", "d16"]) {
    const rows = artifactPlan
      .filter(
        (b) =>
          b.nodeId === S + "." + day + ".node" ||
          b.nodeId.startsWith(S + "." + day + "-"),
      )
      .map((b) => {
        const r = resources.find((r) => r.assetId === b.assetId)!;
        return `${b.audience}\t${b.nodeId}\t${b.stageKey ?? "initial"}\t${r.fileName}\t${r.sha256}`;
      });
    inventories.push({
      id: S + "." + day + ".teacher-file-list",
      lessonId: S + "." + day,
      audience: "teacher" as const,
      rows,
      title: day.toUpperCase() + " 教师分时与分支文件清单",
    });
  }
  for (const list of inventories) {
    const bytes = Buffer.from(
      `# ${list.title}\n\n仅本地受控使用；外部发布权UNKNOWN_RELEASE_RIGHTS。原件自身版本/适用范围须逐件核对；此清单不含自身摘要，外层发布清单保存本件SHA。\n\n` +
        list.rows.join("\n") +
        "\n",
    );
    resources.push({
      assetId: list.id,
      mime: "text/markdown",
      bytes,
      sha256: sha(bytes),
      size: bytes.length,
      kind: "branch_authored",
      classification: list.audience,
      sourceIds: [],
      fileName: list.title + ".md",
    });
    artifactPlan.push({
      assetId: list.id,
      nodeId: list.lessonId + ".node",
      audience: list.audience,
      purpose: "download",
      offeringId: list.audience === "learner" ? "fde-samples-offline" : null,
      release: "lesson",
      required: list.audience === "learner",
    });
    if (list.audience === "learner")
      a.course.lessons
        .find((l) => l.id === list.lessonId)!
        .requirements!.assets.push(list.id);
  }
  return {
    ...a.parent,
    course: parseCourse(a.course),
    resources,
    artifactPlan,
    editionDigest: a.recipeDigest,
    publication: generated,
    sourcePages: a.config.sourcePages,
    sourceMinutes: a.config.sourceMinutes,
  };
}
