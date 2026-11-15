import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  hash = z.string().regex(/^[a-f0-9]{64}$/);
export const selfStudyContext = z.strictObject({
  kind: z.literal("self_paced"),
  enrollmentId: id,
});
export const studyManifestSchema = z.strictObject({
  schema: z.literal("lesson-study-v1"),
  video: z
    .strictObject({
      blockId: id,
      segments: z
        .array(z.strictObject({ assetId: id, captionAssetId: id }))
        .min(1)
        .max(128),
      posterAssetId: id,
    })
    .optional(),
  steps: z
    .array(
      z.strictObject({
        id,
        title: z.string().trim().min(1).max(120),
        blockId: id,
        startMs: z.number().int().nonnegative().optional(),
        endMs: z.number().int().positive().optional(),
      }),
    )
    .min(1)
    .max(100),
});
export type StudyManifest = z.infer<typeof studyManifestSchema>;
export const studySaveSchema = z.strictObject({
  lessonId: id,
  expectedRevision: z.number().int().nonnegative(),
  expectedLessonDigest: hash,
  requestId: z.string().uuid(),
  manifest: studyManifestSchema,
});
export type StudyView = {
  status: "ready" | "unconfigured" | "mismatch" | "blocked";
  reason?: string;
  revision?: number;
  fingerprint?: string;
  taskUrl?: string;
  steps?: StudyManifest["steps"];
  learning?: { goal: string; baseline: string };
  video?: {
    poster: string;
    durationMs: number;
    supplement?: true;
    fingerprint?: string;
    segments: {
      url: string;
      captionUrl: string;
      startMs: number;
      durationMs: number;
    }[];
  };
};
export type StudyAsset = {
  id: string;
  sha256: string;
  mime: string;
  size: number;
  durationMs: number | null;
  ready: boolean;
};
export type StudyLesson = {
  id: string;
  format: "text" | "video" | "mixed";
  blocks: {
    id: string;
    title: string;
    kind: string;
    audience: string;
    assetId?: string;
    markdown: string;
  }[];
  unit: Record<string, string>;
};
export function validateStudy(
  lesson: StudyLesson,
  manifest: StudyManifest,
  assets: StudyAsset[],
) {
  const blocks = lesson.blocks.filter((b) => b.audience === "learner"),
    ids = new Set<string>(),
    blockMap = new Map(blocks.map((b) => [b.id, b])),
    media = manifest.video,
    assetMap = new Map(assets.map((a) => [a.id, a]));
  let duration = 0;
  if ((lesson.format === "text") === !!media) throw Error("FORMAT_MISMATCH");
  if (media) {
    if (
      blockMap.get(media.blockId)?.kind !== "video" ||
      blockMap.get(media.blockId)?.assetId !== media.segments[0].assetId
    )
      throw Error("VIDEO_BLOCK_MISMATCH");
    const poster = assetMap.get(media.posterAssetId);
    if (
      !poster?.ready ||
      !["image/png", "image/jpeg"].includes(poster.mime) ||
      poster.size > 8 * 1024 * 1024
    )
      throw Error("INVALID_POSTER");
    for (const part of media.segments) {
      const video = assetMap.get(part.assetId),
        caption = assetMap.get(part.captionAssetId);
      if (
        !video?.ready ||
        !["video/mp4", "video/webm"].includes(video.mime) ||
        !video.durationMs ||
        video.durationMs > 3600000 ||
        !caption?.ready ||
        caption.mime !== "text/vtt" ||
        caption.size > 1024 * 1024
      )
        throw Error("INVALID_MEDIA_PART");
      duration += video.durationMs;
    }
  }
  let previous = 0;
  for (const step of manifest.steps) {
    const block = blockMap.get(step.blockId);
    if (!step.id.startsWith(lesson.id + ".") || ids.has(step.id) || !block)
      throw Error("INVALID_STEP_REFERENCE");
    ids.add(step.id);
    if (lesson.format !== "video" && block.kind !== "text")
      throw Error("TEXT_STEP_REQUIRED");
    if (media) {
      if (
        step.startMs === undefined ||
        step.endMs === undefined ||
        step.startMs < previous ||
        step.endMs <= step.startMs ||
        step.endMs > duration
      )
        throw Error("INVALID_TIMELINE");
      previous = step.endMs;
    } else if (step.startMs !== undefined || step.endMs !== undefined)
      throw Error("TEXT_HAS_TIMELINE");
  }
  if (
    lesson.format === "mixed" &&
    blocks
      .filter((b) => b.kind === "text")
      .some((b) => !manifest.steps.some((s) => s.blockId === b.id))
  )
    throw Error("UNMAPPED_TEXT_STEP");
  return { durationMs: duration };
}
export function validateCaptions(text: string, durationMs: number) {
  if (
    text.length > 1024 * 1024 ||
    !text.startsWith("WEBVTT\n") ||
    /[\u0000\r]/.test(text) ||
    /<(?:script|iframe)|-->\s*(?:https?:|data:)|^(?:STYLE|REGION)\b/im.test(
      text,
    )
  )
    throw Error("INVALID_CAPTIONS");
  let count = 0,
    last = 0;
  for (const line of text.split("\n"))
    if (line.includes("-->")) {
      const m = line.match(
        /^(\d{2}):(\d{2}):(\d{2})\.(\d{3}) --> (\d{2}):(\d{2}):(\d{2})\.(\d{3})$/,
      );
      if (!m) throw Error("INVALID_CAPTIONS");
      const n = m.slice(1).map(Number);
      if (n[1] > 59 || n[2] > 59 || n[5] > 59 || n[6] > 59)
        throw Error("INVALID_CAPTIONS");
      const start = ((n[0] * 60 + n[1]) * 60 + n[2]) * 1000 + n[3],
        end = ((n[4] * 60 + n[5]) * 60 + n[6]) * 1000 + n[7];
      if (start < last || end <= start || end > durationMs)
        throw Error("INVALID_CAPTIONS");
      last = end;
      count++;
    }
  if (!count) throw Error("INVALID_CAPTIONS");
}
