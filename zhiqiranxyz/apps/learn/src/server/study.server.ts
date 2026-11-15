import {
  studySaveSchema,
  studyManifestSchema,
  selfStudyContext,
  validateStudy,
  validateCaptions,
  type StudyManifest,
  type StudyLesson,
  type StudyAsset,
  type StudyView,
} from "../../../../packages/core/src/courses/study";
import type { Principal } from "./auth.server";
import {
  DataError,
  type LearnDatabase,
  type SqlConnection,
} from "./platform/database.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import { captionBytes, respondStudyAsset, type StoredStudyPart } from "./study-assets.server";
import { createStudyVideos } from "./study-videos.server";
type Source = {
  lesson: StudyLesson;
  assets: (StudyAsset & { objectKey: string })[];
  lessonDigest: string;
  sourceDigest: string;
};
type Raw = {
  status: StudyView["status"];
  manifest: StudyManifest;
  revision: number;
  fingerprint: string;
  source: Source;
  attachment?: { durationMs: number; fingerprint: string; parts: Record<"video" | "caption" | "poster", StoredStudyPart> };
};
export const studyBase = (subject: string, lesson: string) =>
  "/api/learner/courses/" +
  encodeURIComponent(subject) +
  "/study/" +
  encodeURIComponent(lesson);
export async function studyRaw(
  c: SqlConnection,
  subject: string,
  lesson: string,
  context: unknown,
): Promise<Raw> {
  const v = selfStudyContext.safeParse(context);
  if (!v.success) throw new DataError("ACCESS_DENIED");
  return (
    await c.query<{ data: Raw }>(
      "SELECT public.learn_study_delivery_read($1,$2,$3::jsonb)data",
      [subject, lesson, JSON.stringify(v.data)],
    )
  ).rows[0].data;
}
export async function studyView(
  c: SqlConnection,
  subject: string,
  lesson: string,
  context: unknown,
): Promise<StudyView> {
  if (
    !(
      await c.query<{ allowed: boolean }>(
        "SELECT public.learn_prerequisite_allowed($1,$2,$3::jsonb)allowed",
        [subject, lesson, JSON.stringify(context)],
      )
    ).rows[0].allowed
  )
    return {
      status: "blocked",
      reason: "本课节个人前置尚未满足或规则待重新校验。",
    };
  const raw = await studyRaw(c, subject, lesson, context);
  if (raw.status !== "ready")
    return {
      status: raw.status,
      reason:
        raw.status === "unconfigured"
          ? "本课节尚未校验学习入口。"
          : "正文、媒体或映射已变化，请等待修订校验；受影响任务已暂停。",
    };
  try {
    studyManifestSchema.parse(raw.manifest);
    const { durationMs } = validateStudy(
      raw.source.lesson,
      raw.manifest,
      raw.source.assets,
    );
    const reference = "?context=" + encodeURIComponent(JSON.stringify(selfStudyContext.parse(context))) + "&v=",
      query = reference + raw.fingerprint,
      base = studyBase(subject, lesson);
    let start = 0;
    return {
      status: "ready",
      revision: raw.revision,
      fingerprint: raw.fingerprint,
      steps: raw.manifest.steps,
      learning: {
        goal: raw.source.lesson.unit.knowledge,
        baseline: raw.source.lesson.unit.baseline,
      },
      taskUrl: base + "/task" + query,
      ...(raw.attachment ? {
        video: {
          supplement: true,
          fingerprint: raw.attachment.fingerprint,
          durationMs: raw.attachment.durationMs,
          poster: base + "/parts/poster" + reference + raw.attachment.fingerprint,
          segments: [{
            url: base + "/parts/segment-0" + reference + raw.attachment.fingerprint,
            captionUrl: base + "/parts/caption-0" + reference + raw.attachment.fingerprint,
            startMs: 0,
            durationMs: raw.attachment.durationMs,
          }],
        },
      } : raw.manifest.video
        ? {
            video: {
              durationMs,
              poster: base + "/parts/poster" + query,
              segments: raw.manifest.video.segments.map((p, i) => {
                const asset = raw.source.assets.find(
                  (a) => a.id === p.assetId,
                )!;
                const r = {
                  url: base + "/parts/segment-" + i + query,
                  captionUrl: base + "/parts/caption-" + i + query,
                  startMs: start,
                  durationMs: asset.durationMs!,
                };
                start += asset.durationMs!;
                return r;
              }),
            },
          }
        : {}),
    };
  } catch {
    return {
      status: "mismatch",
      reason: "当前媒体映射无法核对，任务入口已暂停。",
    };
  }
}
export function createStudy(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
) {
  const raw = (
    principal: Principal,
    subject: string,
    lesson: string,
    context: unknown,
  ) =>
    database().then((db) =>
      db.withIdentity(principal, "learner", (c) =>
        studyRaw(c, subject, lesson, context),
      ),
    );
  const prepare = async (
    principal: Principal,
    subject: string,
    lesson: string,
    manifest: StudyManifest,
  ) =>
    (await database()).withIdentity(
      principal,
      "management",
      async (c) =>
        (
          await c.query<{ data: Source }>(
            "SELECT public.learn_study_prepare($1,$2,$3::jsonb)data",
            [subject, lesson, JSON.stringify(manifest)],
          )
        ).rows[0].data,
    );
  return {
    videos: createStudyVideos(database, objects),
    async admin(principal: Principal, subject: string) {
      const data = await (
        await database()
      ).withIdentity(
        principal,
        "management",
        async (c) =>
          (
            await c.query<{
              data: {
                subjectId: string;
                lessons: {
                  source: Source;
                  revision: number;
                  manifest: StudyManifest | null;
                  state: string;
                }[];
                assets: StudyAsset[];
              };
            }>("SELECT public.learn_study_admin($1)data", [subject])
          ).rows[0].data,
      );
      return {
        subjectId: subject,
        assets: data.assets,
        lessons: data.lessons.map((l) => ({
          lessonId: l.source.lesson.id,
          title: (l.source.lesson as StudyLesson & { title: string }).title,
          format: l.source.lesson.format,
          blocks: l.source.lesson.blocks.map((b) => ({
            id: b.id,
            title: b.title,
            kind: b.kind,
            assetId: b.assetId,
          })),
          lessonDigest: l.source.lessonDigest,
          revision: l.revision,
          manifest: l.manifest,
          state: l.state,
        })),
      };
    },
    async save(principal: Principal, subject: string, input: unknown) {
      const parsed = studySaveSchema.safeParse(input);
      if (!parsed.success) throw new DataError("INVALID_STUDY");
      const v = parsed.data,
        source = await prepare(principal, subject, v.lessonId, v.manifest);
      if (source.lessonDigest !== v.expectedLessonDigest)
        throw new DataError("CONTENT_CHANGED");
      try {
        validateStudy(source.lesson, v.manifest, source.assets);
      } catch {
        throw new DataError("INVALID_STUDY");
      }
      for (const segment of v.manifest.video?.segments ?? []) {
        const current = await prepare(
          principal,
          subject,
          v.lessonId,
          v.manifest,
        );
        if (current.sourceDigest !== source.sourceDigest)
          throw new DataError("CONTENT_CHANGED");
        const asset = current.assets.find(
            (a) => a.id === segment.captionAssetId,
          )!,
          video = current.assets.find((a) => a.id === segment.assetId)!;
        const bytes = await captionBytes(await objects(), asset);
        try {
          validateCaptions(
            new TextDecoder("utf-8", { fatal: true }).decode(bytes),
            video.durationMs!,
          );
        } catch {
          throw new DataError("INVALID_STUDY");
        }
      }
      return (await database()).withIdentity(
        principal,
        "management",
        async (c) =>
          (
            await c.query<{
              data: {
                revision: number;
                fingerprint: string;
                replayed?: boolean;
              };
            }>("SELECT public.learn_study_apply($1,$2::jsonb,$3)data", [
              subject,
              JSON.stringify(v),
              source.sourceDigest,
            ])
          ).rows[0].data,
      );
    },
    async task(
      principal: Principal,
      subject: string,
      lesson: string,
      context: unknown,
      fingerprint: string,
    ) {
      const db = await database();
      return db.withIdentity(principal, "learner", async (c) => {
        const view = await studyView(c, subject, lesson, context);
        if (view.status !== "ready" || view.fingerprint !== fingerprint)
          throw new DataError("ACCESS_DENIED");
        return (
          await c.query<{
            data: {
              unit: Record<string, string>;
              outcome: string;
              kind: string;
              lessonId: string;
              fingerprint: string;
            };
          }>("SELECT public.learn_study_task_access($1,$2,$3::jsonb,$4)data", [
            subject,
            lesson,
            JSON.stringify(selfStudyContext.parse(context)),
            fingerprint,
          ])
        ).rows[0].data;
      });
    },
    async respond(
      request: Request,
      principal: Principal,
      verify: () => Promise<Principal | null>,
      subject: string,
      lesson: string,
      context: unknown,
      fingerprint: string,
      part: string,
    ) {
      async function authorize() {
        const identity = await verify();
        if (
          !identity ||
          identity.userId !== principal.userId ||
          identity.sessionId !== principal.sessionId
        )
          throw new DataError("ACCESS_DENIED");
        const r = await raw(identity, subject, lesson, context);
        if (r.status !== "ready" || (r.attachment?.fingerprint ?? r.fingerprint) !== fingerprint)
          throw new DataError("ACCESS_DENIED");
        if (r.attachment) {
          switch (part) {
            case "segment-0": return { asset: r.attachment.parts.video };
            case "poster": return { asset: r.attachment.parts.poster };
            case "caption-0": return { asset: r.attachment.parts.caption, captionDuration: r.attachment.durationMs };
            default: throw new DataError("ACCESS_DENIED");
          }
        }
        try {
          validateStudy(
            r.source.lesson,
            studyManifestSchema.parse(r.manifest),
            r.source.assets,
          );
        } catch {
          throw new DataError("ACCESS_DENIED");
        }
        const video = r.manifest.video;
        if (!video) throw new DataError("ACCESS_DENIED");
        const m = /^(segment|caption)-(0|[1-9][0-9]{0,2})$/.exec(part);
        let id: string | undefined;
        if (part === "poster") id = video.posterAssetId;
        else if (m) {
          const seg = video.segments[Number(m[2])];
          id = seg?.[m[1] === "segment" ? "assetId" : "captionAssetId"];
        }
        const asset = r.source.assets.find((a) => a.id === id);
        if (!asset?.ready) throw new DataError("ACCESS_DENIED");
        const captionDuration = m?.[1] === "caption"
          ? r.source.assets.find((a) => a.id === video.segments[Number(m[2])].assetId)!.durationMs!
          : undefined;
        return { asset, captionDuration };
      }
      return respondStudyAsset(request, await objects(), authorize);
    },
  };
}
