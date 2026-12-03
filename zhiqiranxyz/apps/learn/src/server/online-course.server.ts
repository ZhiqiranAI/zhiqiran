import type { ReadableBlock } from "@zhiqiranxyz/core/courses";
import type { DownloadPanelData } from "@zhiqiranxyz/core/courses/downloads";
import {
  studyManifestSchema,
  validateStudy,
  type StudyAsset,
  type StudyLesson,
  type StudyManifest,
  type StudyView,
} from "../../../../packages/core/src/courses/study";
import type { OnlineCoursePage, OnlineLesson } from "../online-course";
import {
  onlineCoursePath,
  onlineCourseIdPattern,
  onlineLessonPath,
} from "../online-course";
import { cleanMarkdown } from "../content/safe-markdown";
import type { Principal } from "./auth.server";
import type { DeliveryObjects } from "./delivery-objects.server";
import { courseTiming, type CourseTiming } from "./measurements.server";
import {
  DataError,
  type LearnDatabase,
  type SqlConnection,
} from "./platform/database.server";
import { respondStudyAsset, type StoredStudyPart } from "./study-assets.server";

type Available = {
  state: "ready" | "purchase_required" | "prerequisite_required";
  title: string;
  introduction: string;
  synthetic: boolean;
  authenticated: boolean;
  entitled: boolean;
  lessons: OnlineLesson[];
  blocks?: ReadableBlock[];
  continuation?: {
    enrollmentId: string;
    fingerprint: string;
    steps: StudyManifest["steps"];
  };
  media?: {
    fingerprint: string;
    manifest: StudyManifest;
    source: {
      lesson: StudyLesson;
      assets: (StudyAsset & StoredStudyPart)[];
    };
  };
  context?: DownloadPanelData["context"];
  tasks?: { id: string; title: string; fingerprint: string }[];
  files?: DownloadPanelData["items"];
};
type Raw = Available | { state: "draft" | "withdrawn" | "not_found" };

function mappedMedia(raw: Available) {
  if (!raw.media) return;
  const { fingerprint, manifest, source } = raw.media;
  try {
    studyManifestSchema.parse(manifest);
    const { durationMs } = validateStudy(
      source.lesson,
      manifest,
      source.assets,
    );
    if (manifest.video)
      return {
        fingerprint,
        manifest,
        video: manifest.video,
        durationMs,
        assets: new Map(source.assets.map((asset) => [asset.id, asset])),
      };
  } catch {
    // The current source and player contract must both accept a mapping.
  }
}

export function createOnlineCourseReader(
  database: () => Promise<LearnDatabase>,
  objects: () => Promise<DeliveryObjects>,
  developmentTrial = false,
) {
  async function read(
    principal: Principal | null,
    subject: string,
    lesson: string | null,
    mediaOnly = false,
    timing?: CourseTiming,
  ) {
    if (
      !onlineCourseIdPattern.test(subject) ||
      (lesson !== null && !onlineCourseIdPattern.test(lesson))
    )
      return { state: "not_found" } as const;
    const db = await database();
    const load = async (c: SqlConnection) => {
      if (developmentTrial && subject === "prompt-basics") {
        await c.query("SELECT set_config('learn.i02_development_reader','on',true)");
      }
      return (
        await c.query<{ data: Raw }>(
          "SELECT public.learn_read_online_course($1,$2,$3) AS data",
          [subject, lesson, mediaOnly],
        )
      ).rows[0].data;
    };
    if (!mediaOnly) {
      return db.readCourse(principal, load, timing ?? courseTiming());
    }
    return principal
      ? db.withIdentity(principal, "learner", load)
      : db.transaction(async (c) => {
          await c.query(
            "SELECT set_config('learn.actor_id','',true), set_config('learn.surface','public_reader',true)",
          );
          return load(c);
        });
  }
  return {
    async legacyTarget(subject: string, ref?: string) {
      if (!onlineCourseIdPattern.test(subject)) return null;
      const db = await database();
      return db.transaction(async (c) => {
        await c.query(
          "SELECT set_config('learn.actor_id','',true), set_config('learn.surface','public_reader',true)",
        );
        const target = (
          await c.query<{
            data: { lessonId: string | null; anchor: string | null } | null;
          }>("SELECT public.learn_online_legacy_target($1,$2) AS data", [
            subject,
            ref && onlineCourseIdPattern.test(ref) ? ref : null,
          ])
        ).rows[0].data;
        if (!target) return null;
        return {
          href:
            (target.lessonId
              ? onlineLessonPath(subject, target.lessonId)
              : onlineCoursePath(subject)) +
            (target.anchor ? "#" + encodeURIComponent(target.anchor) : ""),
          missing: !!ref && !target.lessonId,
        };
      });
    },
    async page(
      principal: Principal | null,
      subject: string,
      lessonId: string | null,
      timing = courseTiming(),
    ): Promise<OnlineCoursePage> {
      const result = await timing.measure("course-db", () =>
        read(principal, subject, lessonId, false, timing),
      );
      if (!("lessons" in result)) return { state: result.state };
      const {
        state,
        title,
        introduction,
        synthetic,
        authenticated,
        entitled,
        lessons,
      } = result;
      const page: OnlineCoursePage = {
        state,
        course: { title, introduction, synthetic },
        authenticated,
        entitled,
        directory: lessons,
      };
      if (state !== "ready" || lessonId === null) return page;
      const entry = lessons.find((item) => item.id === lessonId);
      if (!entry || !result.blocks?.length) return { state: "withdrawn" };
      const media = mappedMedia(result);
      const continuation = result.continuation;
      let study: StudyView | undefined = continuation && {
        status: "ready",
        fingerprint: continuation.fingerprint,
        steps: continuation.steps,
      };
      if (media) {
        const base = "/api" + onlineLessonPath(subject, lessonId) + "/media/";
        const part = (name: string) => base + name + "?v=" + media.fingerprint;
        let startMs = 0;
        study = {
          status: "ready",
          fingerprint: continuation?.fingerprint,
          steps: media.manifest.steps,
          video: {
            durationMs: media.durationMs,
            fingerprint: media.fingerprint,
            poster: part("poster"),
            segments: media.video.segments.map((segment, i) => {
              const durationMs = media.assets.get(segment.assetId)!.durationMs!;
              const value = {
                durationMs,
                startMs,
                url: part("segment-" + i),
                captionUrl: part("caption-" + i),
              };
              startMs += durationMs;
              return value;
            }),
          },
        };
      }
      page.lesson = {
        id: entry.id,
        code: entry.id,
        title: entry.title,
        format: entry.format,
        blocks: result.blocks.map((block) => ({
          ...block,
          markdown: cleanMarkdown(block.markdown),
        })),
        ...(study ? { study } : {}),
      };
      if (continuation)
        page.continuationEnrollmentId = continuation.enrollmentId;
      if (result.context) {
        if (result.files?.length)
          page.downloads = { items: result.files, context: result.context };
        page.tasks = result.tasks?.map(({ id, title, fingerprint }) => {
          const url =
            "/api/learner/courses/" +
            encodeURIComponent(subject) +
            "/prerequisites/tasks/" +
            encodeURIComponent(id) +
            "?" +
            new URLSearchParams({
              context: JSON.stringify(result.context),
              v: fingerprint,
            });
          return {
            id,
            title,
            url: "/workspace/attempts?task=" + encodeURIComponent(url),
          };
        });
      }
      return page;
    },
    async respond(
      request: Request,
      verify: () => Promise<Principal | null>,
      subject: string,
      lesson: string,
      part: string,
      version: string,
    ) {
      if (!/^[a-f0-9]{64}$/.test(version)) throw new DataError("ACCESS_DENIED");
      const authorize = async () => {
        const raw = await read(await verify(), subject, lesson, true);
        const media =
          raw.state === "ready" && "media" in raw
            ? mappedMedia(raw)
            : undefined;
        if (!media || media.fingerprint !== version)
          throw new DataError("ACCESS_DENIED");
        if (part === "poster")
          return { asset: media.assets.get(media.video.posterAssetId)! };
        const match = /^(segment|caption)-(0|[1-9][0-9]{0,2})$/.exec(part);
        const segment = match && media.video.segments[Number(match[2])];
        if (!segment) throw new DataError("ACCESS_DENIED");
        const video = media.assets.get(segment.assetId)!;
        return match[1] === "segment"
          ? { asset: video }
          : {
              asset: media.assets.get(segment.captionAssetId)!,
              captionDuration: video.durationMs!,
            };
      };
      return respondStudyAsset(request, objects, authorize);
    },
  };
}
