import { execFileSync } from "node:child_process";
import {
  appendFile,
  cp,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Course } from "@zhiqiranxyz/core/courses";
import { compileMarkdownCourse } from "../scripts/markdown-course";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import { fixture, reset } from "./platform-fixture";

const app = fileURLToPath(new URL("../", import.meta.url));
const sample = join(app, "content/fixtures/prompt-basics");
const tasks = join(app, "content/fixtures/study-media/prerequisites.json");
const outline = "/api/manage/courses/prompt-basics";
let scratch: string;

beforeAll(async () => {
  scratch = await mkdtemp(join(tmpdir(), "learn-markdown-course-"));
});
afterAll(async () => {
  if (scratch) await rm(scratch, { recursive: true, force: true });
});

function generate(directory = sample) {
  return execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/markdown-course.ts",
      directory,
      "--tasks",
      tasks,
    ],
    { cwd: app, encoding: "utf8" },
  );
}
async function copy(name: string) {
  const directory = join(scratch, name);
  await cp(sample, directory, { recursive: true });
  return directory;
}
async function edit(
  directory: string,
  file: string,
  before: string,
  after: string,
) {
  const path = join(directory, file);
  const source = await readFile(path, "utf8");
  expect(source).toContain(before);
  await writeFile(path, source.replace(before, after));
}
function identities(course: Course) {
  const source = course.markdownSource!;
  return {
    subjectId: course.subject.id,
    offeringId: source.offeringId,
    publicLessons: source.publicLessons,
    tasks: source.prerequisites?.tasks,
    media: source.media,
    lessons: course.lessons
      .map((l) => [l.id, l.blocks.map((b) => b.id)])
      .sort(),
    nodes: course.nodes.map((n) => [n.id, n.lessonId]).sort(),
    study: source.study
      .map((s) => [s.lessonId, s.manifest.steps.map((step) => step.id)])
      .sort(),
  };
}
async function reorder(name: string) {
  const directory = await copy(name);
  await edit(
    directory,
    "course.md",
    "[what-is-a-prompt, model-demo, rewrite-a-prompt]",
    "[rewrite-a-prompt, model-demo, what-is-a-prompt]",
  );
  await rename(
    join(directory, "lessons/rewrite-a-prompt.md"),
    join(directory, "lessons/practice-renamed.md"),
  );
  return directory;
}

it("L20803-MARKDOWN-GENERATE generates byte-identical draft JSON with the three access/format combinations and an existing task", () => {
  const bytes = generate();
  expect(generate()).toBe(bytes);
  const course: Course = JSON.parse(bytes);
  expect(course.subject).toMatchObject({
    id: "prompt-basics",
    title: "提示词基础",
    contentStatus: "synthetic",
  });
  expect(
    course.lessons.map((lesson) => [
      lesson.id,
      lesson.format,
      lesson.blocks.map((block) => block.kind),
    ]),
  ).toEqual([
    ["prompt-basics.what-is-a-prompt", "text", ["text"]],
    ["prompt-basics.model-demo", "video", ["video"]],
    ["prompt-basics.rewrite-a-prompt", "mixed", ["video", "text"]],
  ]);
  expect(course.markdownSource).toMatchObject({
    access: "mixed",
    publicLessons: [
      "prompt-basics.rewrite-a-prompt",
      "prompt-basics.what-is-a-prompt",
    ],
    offeringId: "prompt-basics.online",
    prerequisites: {
      tasks: [
        {
          id: "study.submit",
          kind: "submission",
          entryLessonId: "prompt-basics.rewrite-a-prompt",
          requiredBlockIds: ["prompt-basics.rewrite-a-prompt.body"],
        },
      ],
    },
  });
});

it("L20803-MARKDOWN-IDS keeps course, lesson, node, block, media, study and task identities across reorder and rename", async () => {
  const original: Course = JSON.parse(generate());
  const moved: Course = JSON.parse(generate(await reorder("reordered")));
  expect(moved.lessons.map((lesson) => lesson.id)).toEqual(
    original.lessons.map((lesson) => lesson.id).reverse(),
  );
  expect(moved.nodes.map((node) => [node.lessonId, node.order])).toEqual(
    moved.lessons.map((lesson, order) => [lesson.id, order]),
  );
  expect(identities(moved)).toEqual(identities(original));
  expect(moved.markdownSource!.digest).not.toBe(
    original.markdownSource!.digest,
  );
});

it("L20803-MARKDOWN-REFERENCES reports bad lesson, media and existing task references against their source files", async () => {
  const broken = await copy("broken");
  await edit(
    broken,
    "course.md",
    "publicLessons: [what-is-a-prompt, rewrite-a-prompt]",
    "publicLessons: [typo]",
  );
  await expect(compileMarkdownCourse(broken, tasks)).rejects.toThrow(
    "course.md: publicLessons references unknown lesson typo",
  );
  await edit(
    broken,
    "course.md",
    "publicLessons: [typo]",
    "publicLessons: [what-is-a-prompt, rewrite-a-prompt]",
  );

  const video = "lessons/model-demo.md";
  await edit(
    broken,
    video,
    "assetId: prompt-basics.segment-1",
    "assetId: prompt-basics.unknown",
  );
  await expect(compileMarkdownCourse(broken, tasks)).rejects.toThrow(
    video +
      ": lesson prompt-basics.model-demo: invalid video reference prompt-basics.unknown",
  );
  await edit(
    broken,
    video,
    "assetId: prompt-basics.unknown",
    "assetId: prompt-basics.segment-1",
  );

  const practice = "lessons/rewrite-a-prompt.md";
  await edit(broken, practice, "taskId: study.submit", "taskId: study.unknown");
  await expect(compileMarkdownCourse(broken, tasks)).rejects.toThrow(
    practice +
      ": lesson prompt-basics.rewrite-a-prompt: unknown task study.unknown",
  );
  await edit(broken, practice, "taskId: study.unknown", "taskId: study.submit");

  await appendFile(join(broken, "media/segment-1.webm"), "modified fixture");
  await expect(compileMarkdownCourse(broken, tasks)).rejects.toThrow(
    "media/segment-1.webm: version mismatch for prompt-basics.segment-1",
  );
});

it("L20803-MARKDOWN-IMPORT imports and reimports through the authenticated management API as a private draft in PGlite", async () => {
  const f = await fixture();
  try {
    await reset(f.pg);
    await f.pg.exec(
      "INSERT INTO learn_course_creators VALUES('manager','2099-01-01',false)",
    );
    const authority = createFixtureAuthority();
    const runtime = createRuntime(
      readConfig({}),
      authority,
      fetch,
      async () => f.db,
    );
    const origin = "http://127.0.0.1:3020";
    const cookie = "zr_xyz_session=" + authority.login("manager");
    const call = (path: string, init?: RequestInit) =>
      runtime.api(new Request(origin + path, init));
    const session = await (
      await call("/api/manage/courses", { headers: { cookie } })
    ).json();
    const save = (course: Course, expectedDigest: string | null) =>
      call("/api/manage/courses", {
        method: "POST",
        headers: {
          cookie,
          origin,
          "Content-Type": "application/json",
          "X-CSRF-Token": session.data.csrfToken,
        },
        body: JSON.stringify({ course, expectedDigest }),
      });
    const course: Course = JSON.parse(generate());
    const response = await save(course, null);
    expect(response.status).toBe(200);
    const { data: imported } = await response.json();
    expect(imported).toMatchObject({
      subjectId: course.subject.id,
      siteState: "draft",
    });
    const read = await call(outline, { headers: { cookie } });
    expect(read.status).toBe(200);
    expect(read.headers.get("cache-control")).toBe("private, no-store");
    expect((await read.json()).data).toMatchObject({
      course,
      draftDigest: imported.draftDigest,
      siteState: "draft",
    });
    expect((await call(outline)).status).toBe(401);

    expect((await save(course, null)).status).toBe(409);
    expect(
      (await (await save(course, imported.draftDigest)).json()).data
        .draftDigest,
    ).toBe(imported.draftDigest);
    const reordered: Course = JSON.parse(
      generate(await reorder("reordered-import")),
    );
    expect((await save(reordered, imported.draftDigest)).status).toBe(200);
    expect(
      (await (await call(outline, { headers: { cookie } })).json()).data.course,
    ).toEqual(reordered);
    const ids = await f.pg.query<{ id: string }>(
      "SELECT id FROM learn_course_ids WHERE subject_id=$1 ORDER BY id",
      [course.subject.id],
    );
    expect(ids.rows.map((row) => row.id)).toEqual(
      [
        ...course.nodes.map((node) => node.id),
        ...course.lessons.flatMap((lesson) => [
          lesson.id,
          ...lesson.blocks.map((block) => block.id),
        ]),
      ].sort(),
    );
    const publication = await call(outline + "/publication", {
      headers: { cookie },
    });
    expect(publication.status).toBe(200);
    expect((await publication.json()).data).toMatchObject({
      currentDigest: "unpublished",
      siteState: "draft",
      candidates: [],
    });
  } finally {
    await f.pg.close();
  }
}, 30000);
