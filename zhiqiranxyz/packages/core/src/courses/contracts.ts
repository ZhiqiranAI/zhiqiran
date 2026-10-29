import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const text = z.string().trim().min(1).max(2000);
const unit = z.strictObject({
  problem: text,
  baseline: text,
  knowledge: text,
  task: text,
  aiAssistance: text,
  deliverable: text,
  rubric: text,
  retest: text,
  transfer: text,
});
export const courseSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    subject: z.strictObject({
      id,
      title: text,
      introduction: text,
      objectives: z.array(text).min(1).max(30),
      audience: text,
      prerequisites: text,
      owner: text,
      deliveryModes: z
        .array(z.enum(["cohort", "self_paced"]))
        .min(1)
        .max(2),
      contentStatus: z.enum(["preparing", "synthetic", "authored"]),
    }),
    editorialState: z.enum(["draft", "review_ready"]),
    teachingCheck: z.strictObject({
      state: z.enum(["NOT_RUN", "verified", "changes_required"]),
      evidence: z.array(text).max(30),
    }),
    lessons: z
      .array(
        z.strictObject({
          id,
          code: text,
          title: text,
          format: z.enum(["text", "video", "mixed"]),
          unit,
          requirements: z
            .strictObject({
              lessons: z.array(id).max(100),
              assets: z.array(id).max(100),
            })
            .optional(),
          blocks: z
            .array(
              z.strictObject({
                id,
                title: text,
                kind: z.enum(["text", "video", "caption"]),
                audience: z.enum(["learner", "teacher", "internal_answer"]),
                release: z.enum(["lesson", "manual_stage"]),
                stageKey: id.optional(),
                source: z.strictObject({
                  ref: text,
                  kind: z.enum([
                    "learner_authored",
                    "teacher_manuscript",
                    "internal_answer",
                  ]),
                }),
                markdown: z.string().max(100000),
                // Logical private asset references, never a URL or object key.
                assetId: id.optional(),
              }),
            )
            .min(1)
            .max(200),
        }),
      )
      .min(1)
      .max(200),
    nodes: z
      .array(
        z.strictObject({
          id,
          code: text,
          title: text,
          audience: z.enum(["learner", "teacher"]),
          parentId: id.nullable(),
          lessonId: id.nullable(),
          order: z.number().int().min(0).max(100000),
          hidden: z.boolean(),
        }),
      )
      .max(500),
  })
  .superRefine((course, ctx) => {
    const ids = new Set<string>();
    const claim = (value: string) => {
      if (!value.startsWith(course.subject.id + ".") || ids.has(value))
        ctx.addIssue({
          code: "custom",
          message: "IDs must be unique and subject-namespaced",
        });
      ids.add(value);
    };
    for (const lesson of course.lessons) {
      claim(lesson.id);
      if (
        lesson.requirements &&
        (new Set(lesson.requirements.lessons).size !==
          lesson.requirements.lessons.length ||
          new Set(lesson.requirements.assets).size !==
            lesson.requirements.assets.length ||
          lesson.requirements.lessons.some(
            (value) => !value.startsWith(course.subject.id + "."),
          ))
      )
        ctx.addIssue({
          code: "custom",
          message: "Invalid required references",
        });
      for (const block of lesson.blocks) {
        claim(block.id);
        if (
          block.audience === "learner" &&
          block.source.kind !== "learner_authored"
        )
          ctx.addIssue({
            code: "custom",
            message:
              "Teacher originals and internal answers cannot be learner content",
          });
        if (block.kind !== "text" && !block.assetId)
          ctx.addIssue({
            code: "custom",
            message: "Media requires a logical asset ID",
          });
      }
    }
    const nodes = new Map(course.nodes.map((node) => [node.id, node]));
    const lessons = new Set(course.lessons.map((lesson) => lesson.id));
    for (const node of course.nodes) {
      claim(node.id);
      if (
        (node.parentId && !nodes.has(node.parentId)) ||
        (node.lessonId && !lessons.has(node.lessonId))
      )
        ctx.addIssue({
          code: "custom",
          message: "Missing node or lesson reference",
        });
      const path = new Set<string>([node.id]);
      let parent = node.parentId;
      while (parent && nodes.has(parent)) {
        if (path.has(parent)) {
          ctx.addIssue({ code: "custom", message: "Directory cycle" });
          break;
        }
        path.add(parent);
        parent = nodes.get(parent)!.parentId;
      }
    }
  });
export type Course = z.infer<typeof courseSchema>;
export type CourseBlock = Course["lessons"][number]["blocks"][number];
export type ReadableBlock = Pick<
  CourseBlock,
  "id" | "title" | "kind" | "markdown"
>;
export type LearnerCourseDTO = {
  subject: Course["subject"];
  currentDigest?: string;
  nodes: Course["nodes"];
  lessons: {
    id: string;
    code: string;
    title: string;
    format: "text" | "video" | "mixed";
    blocks: ReadableBlock[];
    availability?: "ready" | "not_open" | "blocked";
  }[];
};
export type TeacherCourseDTO = LearnerCourseDTO & { surface: "teacher" };
export type ManagementCourseDTO = {
  surface: "management";
  draftDigest: string;
  course: Course;
  siteState: "draft";
};
