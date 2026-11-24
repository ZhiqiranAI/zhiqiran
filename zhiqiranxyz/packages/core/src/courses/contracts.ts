import type { PrerequisiteView } from "./prerequisites";
import type { StudyView } from "./study";
import { z } from "zod";
import { experienceSchema, type ExperienceDTO } from "./experience";
import { prerequisiteGraphSchema } from "./prerequisites";
import { studyManifestSchema } from "./study";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const text = z.string().trim().min(1).max(2000);
export const courseUnitSchema = z.strictObject({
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
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const markdownMediaSchema = z.strictObject({
  id,
  file: z
    .string()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
    .optional(),
  sha256,
  mime: z.enum([
    "video/mp4",
    "video/webm",
    "text/vtt",
    "image/png",
    "image/jpeg",
  ]),
  size: z.number().int().positive(),
  durationMs: z.number().int().positive().max(3600000).nullable(),
});
const markdownSource = z.strictObject({
  digest: sha256,
  access: z.enum(["public", "paid", "mixed"]),
  publicLessons: z.array(id).max(200),
  offeringId: id.max(120),
  media: z.array(markdownMediaSchema).max(600),
  study: z
    .array(z.strictObject({ lessonId: id, manifest: studyManifestSchema }))
    .max(200),
  prerequisites: prerequisiteGraphSchema.optional(),
});
export const courseSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    markdownSource: markdownSource.optional(),
    experience: experienceSchema.optional(),
    localSource: z
      .strictObject({
        subjectId: id,
        manifestDigest: z.string().regex(/^[a-f0-9]{64}$/),
        editionDigest: z.string().regex(/^[a-f0-9]{64}$/),
      })
      .optional(),
    deliveryRules: z
      .array(
        z.strictObject({
          lessonId: id,
          stageKey: id,
          checkpointKey: id,
          label: text,
        }),
      )
      .max(30)
      .optional(),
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
      distributionScope: z.literal("local_controlled").optional(),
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
          unit: courseUnitSchema,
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
    if (
      !!course.localSource !==
      (course.subject.distributionScope === "local_controlled")
    )
      ctx.addIssue({
        code: "custom",
        message: "Local sources require a controlled distribution scope",
      });
    const rules = new Set<string>();
    for (const rule of course.deliveryRules ?? []) {
      const key = rule.lessonId + ":" + rule.stageKey;
      if (
        rules.has(key) ||
        !course.lessons
          .find((l) => l.id === rule.lessonId)
          ?.blocks.some(
            (b) =>
              b.audience === "learner" &&
              b.release === "manual_stage" &&
              b.stageKey === rule.stageKey,
          )
      )
        ctx.addIssue({
          code: "custom",
          message:
            "Delivery checkpoint requires a unique current learner stage",
        });
      rules.add(key);
    }
    if (course.experience) {
      const blocks = new Map(
        course.lessons.flatMap((l) => l.blocks.map((b) => [b.id, b] as const)),
      );
      const learner = (value: string) => {
        if (blocks.get(value)?.audience !== "learner")
          ctx.addIssue({
            code: "custom",
            message: "Experience requires an independent learner block",
          });
      };
      for (const slide of course.experience.slides) {
        claim(slide.id);
        learner(slide.blockId);
        if (
          slide.notesBlockId &&
          !["teacher", "internal_answer"].includes(
            blocks.get(slide.notesBlockId)?.audience ?? "",
          )
        )
          ctx.addIssue({
            code: "custom",
            message: "Notes require a private source block",
          });
      }
      for (const practice of course.experience.practices) {
        claim(practice.id);
        learner(practice.blockId);
        for (const step of practice.steps) claim(step.id);
      }
      const practiceIds = new Set(course.experience.practices.map((p) => p.id));
      for (const project of course.experience.projects) {
        claim(project.id);
        learner(project.blockId);
        if (
          project.relatedLessonIds.some(
            (id) => !course.lessons.some((l) => l.id === id),
          ) ||
          project.practiceIds.some((id) => !practiceIds.has(id))
        )
          ctx.addIssue({
            code: "custom",
            message: "Missing project continuation reference",
          });
      }
    }
    const nodes = new Map(course.nodes.map((node) => [node.id, node]));
    const lessons = new Set(course.lessons.map((lesson) => lesson.id));
    if (course.markdownSource) {
      const { access, publicLessons, offeringId, prerequisites } =
        course.markdownSource;
      const publicIds = new Set(publicLessons);
      if (
        publicIds.size !== publicLessons.length ||
        publicLessons.some((lessonId) => !lessons.has(lessonId)) ||
        (access === "public" && publicIds.size !== lessons.size) ||
        (access === "paid" && publicIds.size !== 0) ||
        (access === "mixed" &&
          (publicIds.size === 0 || publicIds.size === lessons.size))
      )
        ctx.addIssue({
          code: "custom",
          path: ["markdownSource", "publicLessons"],
          message: "Invalid public lesson list for course access mode",
        });
      if (prerequisites && prerequisites.offeringId !== offeringId)
        ctx.addIssue({
          code: "custom",
          path: ["markdownSource", "prerequisites", "offeringId"],
          message: "Task graph must use the course offering",
        });
    }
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
  prerequisites?: PrerequisiteView;
  currentDigest?: string;
  experience?: ExperienceDTO;
  nodes: Course["nodes"];
  lessons: {
    id: string;
    code: string;
    title: string;
    format: "text" | "video" | "mixed";
    study?: StudyView;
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
