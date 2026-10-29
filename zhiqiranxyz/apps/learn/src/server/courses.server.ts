import { visibleNodes } from "@zhiqiranxyz/core/courses/arrangement";
import { createHash } from "node:crypto";
import {
  courseSchema,
  type Course,
  type LearnerCourseDTO,
  type TeacherCourseDTO,
  type ManagementCourseDTO,
} from "@zhiqiranxyz/core/courses";
import { cleanMarkdown } from "../content/safe-markdown";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import { type LearningContext } from "./access.server";

export const digestCourse = (course: Course) =>
  createHash("sha256").update(JSON.stringify(course)).digest("hex");
export function parseCourse(input: unknown): Course {
  const result = courseSchema.safeParse(input);
  if (!result.success) throw new DataError("INVALID_COURSE");
  try {
    for (const lesson of result.data.lessons)
      for (const block of lesson.blocks)
        block.markdown = cleanMarkdown(block.markdown);
  } catch {
    throw new DataError("UNSAFE_MANUSCRIPT");
  }
  return result.data;
}
export async function importCourse(
  db: LearnDatabase,
  principal: Principal,
  input: unknown,
  expectedDigest: string | null,
) {
  const course = parseCourse(input);
  const digest = digestCourse(course);
  await db.withIdentity(principal, "management", (c) =>
    c.query("SELECT public.learn_import_course($1::jsonb,$2,$3)", [
      JSON.stringify(course),
      digest,
      expectedDigest,
    ]),
  );
  return {
    subjectId: course.subject.id,
    draftDigest: digest,
    siteState: "draft" as const,
  };
}
export async function draftCourse(
  db: LearnDatabase,
  principal: Principal,
  subjectId: string,
): Promise<ManagementCourseDTO> {
  return db.withIdentity(principal, "management", async (c) => {
    const result = await c.query<{ data: { payload: Course; digest: string } }>(
      "SELECT public.learn_read_course_draft($1) AS data",
      [subjectId],
    );
    if (!result.rows[0]?.data) throw new DataError("COURSE_NOT_FOUND");
    return {
      surface: "management",
      course: parseCourse(result.rows[0].data.payload),
      draftDigest: result.rows[0].data.digest,
      siteState: "draft",
    };
  });
}
// Only a route-fixed surface may call this. Metadata and every individual block
// are reauthorized in the same SQL transaction; request.role cannot elevate it.
export async function currentCourse(
  db: LearnDatabase,
  principal: Principal,
  surface: "learner" | "teacher",
  subjectId: string,
  context?: LearningContext,
  expectedDigest?: string,
): Promise<LearnerCourseDTO | TeacherCourseDTO> {
  return db.withIdentity(principal, surface, async (c) => {
    const row = await c.query<{
      data: {
        course: Course;
        digest: string;
        readiness: Record<string, boolean>;
      } | null;
    }>("SELECT public.learn_current_course_snapshot($1,$2::jsonb) AS data", [
      subjectId,
      JSON.stringify(context ?? {}),
    ]);
    if (!row.rows[0]?.data) throw new DataError("COURSE_NOT_FOUND");
    const snapshot = row.rows[0].data;
    if (expectedDigest && expectedDigest !== snapshot.digest)
      throw new DataError("CONTENT_CHANGED");
    const course = parseCourse(snapshot.course);
    const nodes = visibleNodes(course, surface);
    const lessons: LearnerCourseDTO["lessons"] = [];
    for (const lesson of course.lessons.filter(
      (l) =>
        nodes.some((n) => n.lessonId === l.id) &&
        (surface === "teacher" ||
          l.blocks.some((b) => b.audience === "learner")),
    )) {
      const blocks: LearnerCourseDTO["lessons"][number]["blocks"] = [];
      for (const block of lesson.blocks) {
        if (surface === "learner" && block.audience !== "learner") continue;
        const result = await c.query<{ data: { body?: string } | null }>(
          "SELECT public.learn_read_course_block($1,$2::jsonb) AS data",
          [block.id, JSON.stringify(context ?? {})],
        );
        const allowed = result.rows[0]?.data;
        if (allowed)
          blocks.push({
            id: block.id,
            title: block.title,
            kind: block.kind,
            markdown: cleanMarkdown(allowed.body ?? ""),
          });
      }
      const ready = snapshot.readiness[lesson.id] !== false;
      lessons.push({
        id: lesson.id,
        code: lesson.code,
        title: lesson.title,
        format: lesson.format,
        blocks: ready ? blocks : [],
        availability: !ready ? "blocked" : blocks.length ? "ready" : "not_open",
      });
    }
    // Allowlisted projection: no source paths, media keys, verification records,
    // internal answers or teacher-only directory entries enter learner DTOs.
    const filteredNodes = nodes.filter(
      (n) => !n.lessonId || lessons.some((l) => l.id === n.lessonId),
    );
    const dto: LearnerCourseDTO = {
      subject: course.subject,
      currentDigest: snapshot.digest,
      nodes: filteredNodes,
      lessons,
    };
    return surface === "teacher" ? { ...dto, surface: "teacher" } : dto;
  });
}

export type ManagementIndex = {
  canCreate: boolean;
  subjects: {
    id: string;
    title: string;
    draftDigest: string | null;
    canEdit?: boolean;
  }[];
};
export async function managementIndex(
  db: LearnDatabase,
  principal: Principal,
): Promise<ManagementIndex> {
  return db.withIdentity(principal, "management", async (c) => {
    const row = await c.query<{ data: ManagementIndex }>(
      "SELECT public.learn_course_management_index() AS data",
    );
    if (!row.rows[0]?.data) throw new DataError("ACCESS_DENIED");
    return row.rows[0].data;
  });
}
