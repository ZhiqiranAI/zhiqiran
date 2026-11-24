import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  courseSchema,
  courseUnitSchema,
  markdownMediaSchema,
  type Course,
} from "@zhiqiranxyz/core/courses";
import { parse } from "yaml";
import { z } from "zod";
import { cleanMarkdown } from "../src/content/safe-markdown";
import {
  prerequisiteGraphSchema,
  validateGraph,
  type PrerequisiteGraph,
} from "../../../packages/core/src/courses/prerequisites";
import {
  validateCaptions,
  validateStudy,
} from "../../../packages/core/src/courses/study";

const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/)
  .max(100);
const text = z.string().trim().min(1).max(2000);
const courseHeader = z.strictObject({
  id: slug,
  title: text,
  access: z.enum(["public", "paid", "mixed"]),
  lessons: z.array(slug).min(1).max(200),
  publicLessons: z.array(slug).max(200),
  objectives: z.array(text).min(1).max(30),
  audience: text,
  prerequisites: text,
  owner: text,
  contentStatus: z.enum(["synthetic", "authored"]),
});
const lessonHeader = z.strictObject({
  id: slug,
  title: text.max(120),
  format: z.enum(["text", "video", "mixed"]),
  unit: courseUnitSchema,
  video: z
    .strictObject({
      assetId: markdownMediaSchema.shape.id,
      captionAssetId: markdownMediaSchema.shape.id,
      posterAssetId: markdownMediaSchema.shape.id,
    })
    .optional(),
  taskId: markdownMediaSchema.shape.id.optional(),
});
const mediaRegistry = z.strictObject({
  assets: z.array(markdownMediaSchema).max(600),
});
type Media = z.infer<typeof markdownMediaSchema>;
type Source = NonNullable<Course["markdownSource"]>;

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}
async function fromFile<T>(file: string, read: () => T | Promise<T>) {
  try {
    return await read();
  } catch (error) {
    return fail(file, error instanceof Error ? error.message : String(error));
  }
}
function checked<S extends z.ZodType>(
  schema: S,
  input: unknown,
  file: string,
): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success)
    fail(
      file,
      result.error.issues
        .map((issue) =>
          [issue.path.join("."), issue.message].filter(Boolean).join(": "),
        )
        .join("; "),
    );
  return result.data;
}
function markdown(raw: string) {
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/.exec(raw);
  if (!match) throw new Error("expected YAML front matter delimited by ---");
  return {
    header: parse(match[1], { maxAliasCount: 0 }),
    body: cleanMarkdown(match[2]),
  };
}

export async function compileMarkdownCourse(
  directory: string,
  taskCatalog?: string,
): Promise<Course> {
  const root = await fromFile(directory, () => realpath(directory));
  const hashes: Record<string, string> = {};
  async function localFile(file: string) {
    const path = join(root, file);
    if ((await realpath(path)) !== path || !(await stat(path)).isFile())
      throw new Error("expected a regular file inside the course directory");
    return path;
  }
  async function source(file: string) {
    const raw = await readFile(await localFile(file), "utf8");
    hashes[file] = sha256(raw);
    return raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  }
  const courseFile = "course.md";
  const main = await fromFile(courseFile, async () =>
    markdown(await source(courseFile)),
  );
  const {
    id,
    access,
    lessons: order,
    publicLessons,
    ...subject
  } = checked(courseHeader, main.header, courseFile);
  if (!main.body || main.body.length > 2000)
    fail(courseFile, "course introduction must contain 1–2000 characters");
  const orderedIds = new Set(order);
  const publicIds = new Set(publicLessons);
  if (orderedIds.size !== order.length)
    fail(courseFile, "duplicate lesson ID in lessons");
  if (publicIds.size !== publicLessons.length)
    fail(courseFile, "duplicate lesson ID in publicLessons");
  for (const lessonId of publicLessons)
    if (!orderedIds.has(lessonId))
      fail(courseFile, `publicLessons references unknown lesson ${lessonId}`);
  if (
    (access === "public" && publicIds.size !== order.length) ||
    (access === "paid" && publicIds.size !== 0) ||
    (access === "mixed" &&
      (publicIds.size === 0 || publicIds.size === order.length))
  )
    fail(courseFile, `publicLessons conflicts with access: ${access}`);

  const lessonFiles = await fromFile("lessons/", async () =>
    (await readdir(join(root, "lessons")))
      .filter((file) => file.endsWith(".md"))
      .sort(),
  );
  const manuscripts = new Map<
    string,
    { file: string; header: z.infer<typeof lessonHeader>; body: string }
  >();
  for (const name of lessonFiles) {
    const file = `lessons/${name}`;
    const input = await fromFile(file, async () =>
      markdown(await source(file)),
    );
    const header = checked(lessonHeader, input.header, file);
    if (id.length + 1 + header.id.length + ".video".length > 128)
      fail(
        file,
        `lesson ${header.id}: course and lesson IDs are too long when combined`,
      );
    if (manuscripts.has(header.id))
      fail(
        file,
        `duplicate lesson ID ${header.id} (also in ${manuscripts.get(header.id)!.file})`,
      );
    if (!orderedIds.has(header.id))
      fail(file, `lesson ${header.id} is missing from course.md lessons`);
    if ((header.format === "text") === !!header.video)
      fail(
        file,
        `lesson ${header.id}: video is required for video and mixed formats only`,
      );
    if (
      (header.format !== "video" && !input.body) ||
      input.body.length > 100000
    )
      fail(
        file,
        `lesson ${header.id}: invalid Markdown body length for ${header.format} format`,
      );
    manuscripts.set(header.id, { file, header, body: input.body });
  }
  for (const lessonId of order)
    if (!manuscripts.has(lessonId))
      fail(
        courseFile,
        `lessons references missing lesson ${lessonId} in lessons/`,
      );

  const registryFile = "media/manifest.yml";
  const registry = [...manuscripts.values()].some(({ header }) => header.video)
    ? checked(
        mediaRegistry,
        await fromFile(registryFile, async () =>
          parse(await source(registryFile), { maxAliasCount: 0 }),
        ),
        registryFile,
      ).assets
    : [];
  const assets = new Map<string, Media>();
  for (const asset of registry) {
    if (assets.has(asset.id))
      fail(registryFile, `duplicate asset ID ${asset.id}`);
    if (asset.mime.startsWith("video/") !== (asset.durationMs !== null))
      fail(
        registryFile,
        `asset ${asset.id}: durationMs is required for video only`,
      );
    assets.set(asset.id, asset);
  }
  const usedAssets = new Map<string, Media>();
  const captions = new Map<string, string>();
  async function media(
    assetId: string,
    kind: "video" | "poster" | "caption",
    file: string,
    lessonId: string,
  ) {
    const asset = assets.get(assetId);
    const mimes = {
      video: ["video/mp4", "video/webm"],
      poster: ["image/png", "image/jpeg"],
      caption: ["text/vtt"],
    };
    if (!asset || !mimes[kind].includes(asset.mime))
      fail(
        file,
        `lesson ${lessonId}: invalid ${kind} reference ${assetId} in ${registryFile}`,
      );
    if (asset.file && !usedAssets.has(assetId)) {
      const mediaFile = `media/${asset.file}`;
      await fromFile(mediaFile, async () => {
        const path = await localFile(mediaFile);
        const hash = createHash("sha256");
        let size = 0;
        for await (const bytes of createReadStream(path)) {
          size += bytes.length;
          hash.update(bytes);
        }
        if (size !== asset.size || hash.digest("hex") !== asset.sha256)
          throw new Error(
            `version mismatch for ${assetId} in ${registryFile} (referenced by ${file}, lesson ${lessonId})`,
          );
        if (kind === "caption" && size <= 1024 * 1024)
          captions.set(assetId, await readFile(path, "utf8"));
      });
    }
    usedAssets.set(assetId, asset);
    return asset;
  }

  const catalog = taskCatalog
    ? await fromFile(taskCatalog, async () => {
        const raw = await readFile(taskCatalog, "utf8");
        const graph = prerequisiteGraphSchema.parse(JSON.parse(raw));
        validateGraph(graph);
        hashes["task-catalog"] = sha256(raw);
        return new Map(graph.tasks.map((task) => [task.id, task]));
      })
    : new Map<string, PrerequisiteGraph["tasks"][number]>();
  const tasks = new Map<
    string,
    { file: string; task: PrerequisiteGraph["tasks"][number] }
  >();
  const lessons: Course["lessons"] = [];
  const study: Source["study"] = [];
  for (const slug of order) {
    const { file, header, body } = manuscripts.get(slug)!;
    const lessonId = id + "." + slug;
    const block = (
      suffix: "video" | "body",
      kind: "video" | "text",
      markdown: string,
    ) => ({
      id: lessonId + "." + suffix,
      title: header.title,
      kind,
      audience: "learner" as const,
      release: "lesson" as const,
      source: { ref: file, kind: "learner_authored" as const },
      markdown,
    });
    const blocks: Course["lessons"][number]["blocks"] = [];
    const manifest: Source["study"][number]["manifest"] = {
      schema: "lesson-study-v1",
      steps: [],
    };
    const lessonAssets: Media[] = [];
    const step = {
      id: lessonId + ".step",
      title: header.title,
      blockId: lessonId + (header.format === "video" ? ".video" : ".body"),
    };
    if (header.video) {
      const { assetId, captionAssetId, posterAssetId } = header.video;
      const video = await media(assetId, "video", file, lessonId);
      const caption = await media(captionAssetId, "caption", file, lessonId);
      const poster = await media(posterAssetId, "poster", file, lessonId);
      lessonAssets.push(video, caption, poster);
      const captionText = captions.get(captionAssetId);
      if (captionText !== undefined)
        await fromFile(`media/${caption.file} (${file})`, () =>
          validateCaptions(captionText, video.durationMs!),
        );
      blocks.push({
        ...block("video", "video", header.format === "video" ? body : ""),
        assetId,
      });
      manifest.video = {
        blockId: lessonId + ".video",
        segments: [{ assetId, captionAssetId }],
        posterAssetId,
      };
      manifest.steps.push({ ...step, startMs: 0, endMs: video.durationMs! });
    } else {
      manifest.steps.push(step);
    }
    if (header.format !== "video") blocks.push(block("body", "text", body));
    const lesson = {
      id: lessonId,
      code: slug,
      title: header.title,
      format: header.format,
      unit: header.unit,
      blocks,
    };
    await fromFile(file, () =>
      validateStudy(
        lesson,
        manifest,
        // Offline validation checks the supplied metadata and local bytes.
        // Learn still verifies registered asset readiness at publication.
        lessonAssets.map((asset) => ({ ...asset, ready: true })),
      ),
    );
    lessons.push(lesson);
    study.push({ lessonId, manifest });
    if (header.taskId) {
      const task = catalog.get(header.taskId);
      if (!task)
        fail(
          file,
          `lesson ${lessonId}: unknown task ${header.taskId}; supply its existing graph with --tasks`,
        );
      if (tasks.has(task.id))
        fail(
          file,
          `lesson ${lessonId}: task ${task.id} already has an entry lesson`,
        );
      tasks.set(task.id, {
        file,
        task: {
          ...task,
          entryLessonId: lessonId,
          requiredBlockIds: [step.blockId],
        },
      });
    }
  }
  for (const { file, task } of tasks.values())
    for (const dependency of task.requires)
      if (!tasks.has(dependency))
        fail(file, `task ${task.id} requires missing task ${dependency}`);

  const offeringId = id + ".online";
  const course = checked(
    courseSchema,
    {
      schemaVersion: 1,
      subject: {
        ...subject,
        id,
        introduction: main.body,
        deliveryModes: ["self_paced"],
      },
      editorialState: "draft",
      teachingCheck: { state: "NOT_RUN", evidence: [] },
      lessons,
      nodes: lessons.map((lesson, order) => ({
        id: lesson.id + ".node",
        code: lesson.code,
        title: lesson.title,
        audience: "learner",
        parentId: null,
        lessonId: lesson.id,
        order,
        hidden: false,
      })),
      markdownSource: {
        digest: sha256(JSON.stringify(Object.entries(hashes).sort())),
        access,
        publicLessons: [...publicIds].sort().map((slug) => id + "." + slug),
        offeringId,
        media: [...usedAssets.keys()]
          .sort()
          .map((assetId) => usedAssets.get(assetId)!),
        study,
        ...(tasks.size
          ? {
              prerequisites: {
                schema: "personal-prerequisites-v1",
                offeringId,
                tasks: [...tasks.keys()]
                  .sort()
                  .map((taskId) => tasks.get(taskId)!.task),
                lessonGates: [],
              },
            }
          : {}),
      },
    },
    courseFile,
  );
  if (
    JSON.stringify({ course, expectedDigest: "0".repeat(64) }).length >
    2_000_000
  )
    fail(courseFile, "candidate exceeds the Learn management import limit");
  return course;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const { positionals, values } = parseArgs({
      options: { tasks: { type: "string" } },
      allowPositionals: true,
    });
    if (positionals.length !== 1)
      throw new Error(
        "Usage: pnpm run course:markdown <course-directory> [--tasks <existing-prerequisites.json>]",
      );
    const course = await compileMarkdownCourse(positionals[0], values.tasks);
    process.stdout.write(JSON.stringify(course, null, 2) + "\n");
  } catch (error) {
    process.stderr.write(
      (error instanceof Error ? error.message : String(error)) + "\n",
    );
    process.exitCode = 1;
  }
}
