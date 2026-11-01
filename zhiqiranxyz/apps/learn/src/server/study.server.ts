import { createHash } from "node:crypto";
import { Readable, Transform } from "node:stream";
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
import { parseRange } from "./downloads.server";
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
};
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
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
      "SELECT public.learn_study_read($1,$2,$3::jsonb)data",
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
    const query =
        "?context=" +
        encodeURIComponent(JSON.stringify(selfStudyContext.parse(context))) +
        "&v=" +
        raw.fingerprint,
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
      ...(raw.manifest.video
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
async function captionBytes(
  objects: DeliveryObjects,
  asset: Source["assets"][number],
) {
  if (asset.size > 1024 * 1024) throw new DataError("INVALID_STUDY");
  const head = await objects.headObject(asset.objectKey);
  if (head.size !== Number(asset.size))
    throw new DataError("OBJECT_UNAVAILABLE");
  const { stream } = await objects.getObjectStream(asset.objectKey),
    chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > Number(asset.size) || size > 1024 * 1024)
        throw new DataError("OBJECT_UNAVAILABLE");
      chunks.push(Buffer.from(chunk));
    }
  } finally {
    stream.destroy();
  }
  const b = Buffer.concat(chunks);
  if (size !== Number(asset.size) || hash(b) !== asset.sha256)
    throw new DataError("OBJECT_UNAVAILABLE");
  return b;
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
        if (r.status !== "ready" || r.fingerprint !== fingerprint)
          throw new DataError("ACCESS_DENIED");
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
        return { asset, video, r };
      }
      const { asset, video, r } = await authorize(),
        store = await objects();
      const headers = new Headers({
        "Cache-Control": "private, no-store",
        Vary: "Cookie, Range",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Type": asset.mime,
        "Content-Disposition": "inline",
        "Accept-Ranges": "bytes",
      });
      const head = await store.headObject(asset.objectKey);
      if (head.size !== Number(asset.size))
        throw new DataError("OBJECT_UNAVAILABLE");
      const range = parseRange(
        request.headers.get("Range"),
        Number(asset.size),
      );
      if (range === false) {
        headers.set("Content-Range", "bytes */" + asset.size);
        return new Response(null, { status: 416, headers });
      }
      const size = range ? range.end - range.start + 1 : Number(asset.size);
      headers.set("Content-Length", String(size));
      if (range)
        headers.set(
          "Content-Range",
          `bytes ${range.start}-${range.end}/${asset.size}`,
        );
      if (request.method === "HEAD")
        return new Response(null, { status: range ? 206 : 200, headers });
      if (part.startsWith("caption-")) {
        const bytes = await captionBytes(store, asset),
          index = Number(part.slice(8)),
          duration = r.source.assets.find(
            (a) => a.id === video.segments[index].assetId,
          )!.durationMs!;
        try {
          validateCaptions(
            new TextDecoder("utf-8", { fatal: true }).decode(bytes),
            duration,
          );
        } catch {
          throw new DataError("OBJECT_UNAVAILABLE");
        }
        await authorize();
        return new Response(
          new Uint8Array(
            range ? bytes.subarray(range.start, range.end + 1) : bytes,
          ),
          { status: range ? 206 : 200, headers },
        );
      }
      const abort = new AbortController(),
        cancel = () => abort.abort();
      request.signal.addEventListener("abort", cancel, { once: true });
      if (request.signal.aborted) cancel();
      let stream: Readable | undefined,
        timer: ReturnType<typeof setInterval> | undefined;
      let checking = false;
      const meter = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          void authorize()
            .then(() => {
              count += chunk.length;
              digest.update(chunk);
              callback(
                count > size ? new DataError("OBJECT_UNAVAILABLE") : null,
                chunk,
              );
            })
            .catch(() => callback(new DataError("ACCESS_DENIED")));
        },
        flush(callback) {
          callback(
            count !== size || (!range && digest.digest("hex") !== asset.sha256)
              ? new DataError("OBJECT_UNAVAILABLE")
              : undefined,
          );
        },
      });
      let count = 0;
      const digest = createHash("sha256");
      const cleanup = () => {
        abort.signal.removeEventListener("abort", onAbort);
        clearInterval(timer);
        request.signal.removeEventListener("abort", cancel);
        abort.abort();
        stream?.destroy();
      };
      meter.once("close", cleanup);
      meter.once("end", cleanup);
      const onAbort = () => meter.destroy(new DataError("OBJECT_UNAVAILABLE"));
      abort.signal.addEventListener("abort", onAbort, { once: true });
      try {
        const result = await store.getObjectStream(asset.objectKey, {
          range: range ? `bytes=${range.start}-${range.end}` : undefined,
          signal: abort.signal,
        });
        stream = result.stream;
        if (range && result.status !== undefined && result.status !== 206)
          throw Error();
        timer = setInterval(() => {
          if (checking) return;
          checking = true;
          void authorize()
            .catch(() => meter.destroy(new DataError("ACCESS_DENIED")))
            .finally(() => {
              checking = false;
            });
        }, 1000);
        stream.on("error", () =>
          meter.destroy(new DataError("OBJECT_UNAVAILABLE")),
        );
        stream.pipe(meter);
        return new Response(
          Readable.toWeb(meter) as ReadableStream<Uint8Array>,
          { status: range ? 206 : 200, headers },
        );
      } catch {
        cleanup();
        meter.destroy();
        throw new DataError("OBJECT_UNAVAILABLE");
      }
    },
  };
}
