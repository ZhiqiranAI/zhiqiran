import { createHash } from "node:crypto";
import type { Course, LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import type { ExperienceDTO } from "@zhiqiranxyz/core/courses/experience";
export function buildExperience(
  course: Course,
  dto: LearnerCourseDTO,
  assetIds: string[],
): ExperienceDTO {
  const readable = new Set(
      dto.lessons.flatMap((l) => l.blocks.map((b) => b.id)),
    ),
    assets = new Set(assetIds);
  const config = course.experience!;
  const practices = config.practices
    .filter((p) => readable.has(p.blockId))
    .map((p) => ({
      ...p,
      steps: p.steps.map((step) =>
        step.requiredAssets.some((id) => !assets.has(id))
          ? {
              id: step.id,
              title: step.title,
              status: "blocked" as const,
              reason: "本步必需输入当前不可下载，请刷新材料许可后再继续。",
            }
          : {
              ...step,
              status: "ready" as const,
              digest: createHash("sha256")
                .update(JSON.stringify(step))
                .digest("hex"),
            },
      ),
    }));
  const visibleLessons = new Set(
      dto.lessons.filter((l) => l.blocks.length).map((l) => l.id),
    ),
    practiceIds = new Set(practices.map((p) => p.id));
  const blocks = dto.lessons.flatMap((l) =>
    l.blocks.map((b) => ({ ...b, lessonId: l.id })),
  );
  const slides = config.slides.flatMap((s) => {
    const b = blocks.find((b) => b.id === s.blockId);
    return b
      ? [
          {
            id: s.id,
            blockId: b.id,
            lessonId: b.lessonId,
            title: b.title,
            markdown: b.markdown,
          },
        ]
      : [];
  });
  return {
    slides,
    practices,
    projects: config.projects
      .filter((p) => readable.has(p.blockId))
      .map(({ relatedLessonIds, practiceIds: ids, ...p }) => ({
        ...p,
        lessons: dto.lessons
          .filter(
            (l) => relatedLessonIds.includes(l.id) && visibleLessons.has(l.id),
          )
          .map((l) => ({ id: l.id, title: l.title })),
        practiceIds: ids.filter((id) => practiceIds.has(id)),
      })),
  };
}
