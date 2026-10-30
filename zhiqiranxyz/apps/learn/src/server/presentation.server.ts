import type {
  ClassroomSlide,
  PresentationDTO,
} from "@zhiqiranxyz/core/courses/experience";
import { presentationInputSchema } from "@zhiqiranxyz/core/courses/experience";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { Principal } from "./auth.server";
import { currentCourseInTransaction, parseCourse } from "./courses.server";
export async function presentation(
  db: LearnDatabase,
  principal: Principal,
  surface: "presenter" | "projection",
  input: unknown,
): Promise<PresentationDTO> {
  const parsed = presentationInputSchema.safeParse(input);
  if (!parsed.success) throw new DataError("INVALID_PRESENTATION");
  const { classId, sessionId } = parsed.data;
  return db.withIdentity(principal, "projection", async (c) => {
    const scope = (
      await c.query<{
        data: {
          subjectId: string;
          classTitle: string;
          sessionTitle: string;
          lessonId: string;
        };
      }>("SELECT public.learn_projection_scope($1,$2) data", [
        classId,
        sessionId,
      ])
    ).rows[0].data;
    const context = { kind: "cohort", classId, teachingSessionId: sessionId };
    const payload = (
      await c.query<{ data: unknown }>(
        "SELECT public.learn_read_current_course($1,$2::jsonb) data",
        [scope.subjectId, JSON.stringify(context)],
      )
    ).rows[0].data;
    const course = parseCourse(payload);
    const sourceBlocks = course.lessons.find(
      (l) => l.id === scope.lessonId,
    )!.blocks;
    const pageIds = new Set(
      course.experience
        ? course.experience.slides
            .filter((s) => sourceBlocks.some((b) => b.id === s.blockId))
            .map((s) => s.blockId)
        : sourceBlocks.filter((b) => b.kind === "text").map((b) => b.id),
    );
    const dto = await currentCourseInTransaction(
      c,
      "projection",
      scope.subjectId,
      context,
      undefined,
      pageIds,
    );
    const blocks = dto.lessons
      .filter((l) => l.id === scope.lessonId)
      .flatMap((l) => l.blocks.map((b) => ({ ...b, lessonId: l.id })));
    const slides: ClassroomSlide[] = course.experience
      ? course.experience.slides.flatMap((s) => {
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
        })
      : blocks
          .filter((b) => b.kind === "text")
          .map((b) => ({
            id: b.id,
            blockId: b.id,
            lessonId: b.lessonId,
            title: b.title,
            markdown: b.markdown,
          }));
    const result: PresentationDTO = {
      surface,
      subjectId: scope.subjectId,
      subjectTitle: dto.subject.title,
      classId,
      classTitle: scope.classTitle,
      sessionId,
      sessionTitle: scope.sessionTitle,
      currentDigest: dto.currentDigest ?? "",
      slides,
      deviceScope: JSON.stringify([
        principal.userId,
        surface,
        scope.subjectId,
        classId,
        sessionId,
      ]),
    };
    if (surface === "presenter") {
      await c.query("SELECT set_config('learn.surface','teacher',true)");
      const privateIds = new Set(
        slides.flatMap((s) => {
          const explicit = course.experience?.slides.find(
            (x) => x.id === s.id,
          )?.notesBlockId;
          return explicit
            ? [explicit]
            : sourceBlocks
                .filter((b) => b.audience !== "learner")
                .map((b) => b.id);
        }),
      );
      const teacher = await currentCourseInTransaction(
        c,
        "teacher",
        scope.subjectId,
        {},
        undefined,
        privateIds,
      );
      const authorized = teacher.lessons.flatMap((l) => l.blocks);
      result.notes = slides.flatMap((s) => {
        const explicit = course.experience?.slides.find(
          (x) => x.id === s.id,
        )?.notesBlockId;
        const privateIds = explicit
          ? [explicit]
          : sourceBlocks
              .filter((b) => b.audience !== "learner")
              .map((b) => b.id);
        return authorized
          .filter((b) => privateIds.includes(b.id))
          .map((b) => ({
            slideId: s.id,
            blockId: b.id,
            title: b.title,
            markdown: b.markdown,
          }));
      });
    }
    return result;
  });
}
