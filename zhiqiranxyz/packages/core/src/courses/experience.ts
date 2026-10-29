import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  text = z.string().trim().min(1).max(4000);
const tool = z.strictObject({
  label: text,
  url: z
    .string()
    .url()
    .refine((value) => {
      const u = new URL(value);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash
      );
    }, "Tool links require HTTPS without credentials or query data"),
});
export const experienceSchema = z.strictObject({
  slides: z
    .array(z.strictObject({ id, blockId: id, notesBlockId: id.optional() }))
    .max(200),
  practices: z
    .array(
      z.strictObject({
        id,
        blockId: id,
        taskCode: text,
        dayScope: text,
        resumeFrom: text,
        keepForNext: text,
        steps: z
          .array(
            z.strictObject({
              id,
              title: text,
              input: text,
              action: text,
              expected: text,
              check: text,
              failure: text,
              save: text,
              prompt: text.optional(),
              tool: tool.optional(),
              requiredAssets: z.array(id).max(16).default([]),
            }),
          )
          .min(1)
          .max(50),
      }),
    )
    .max(100),
  projects: z
    .array(
      z.strictObject({
        id,
        blockId: id,
        code: text,
        title: text,
        requirement: text,
        relatedLessonIds: z.array(id).min(1).max(30),
        practiceIds: z.array(id).max(30),
        continueFrom: text,
        keepFiles: text,
        updateRecord: text,
      }),
    )
    .max(30),
});
export type Experience = z.infer<typeof experienceSchema>;
export type PracticeStep = Experience["practices"][number]["steps"][number];
export type ClassroomSlide = {
  id: string;
  blockId: string;
  lessonId: string;
  title: string;
  markdown: string;
};
export type PracticeDTO = Omit<Experience["practices"][number], "steps"> & {
  steps: (
    | { id: string; title: string; status: "blocked"; reason: string }
    | (PracticeStep & { status: "ready"; digest: string })
  )[];
};
export type ProjectDTO = Omit<
  Experience["projects"][number],
  "relatedLessonIds" | "practiceIds"
> & { lessons: { id: string; title: string }[]; practiceIds: string[] };
export type ExperienceDTO = {
  slides?: ClassroomSlide[];
  practices: PracticeDTO[];
  projects: ProjectDTO[];
};
export type PresentationDTO = {
  surface: "projection" | "presenter" | "learner";
  subjectId: string;
  subjectTitle: string;
  classId: string;
  classTitle: string;
  sessionId: string;
  sessionTitle: string;
  currentDigest: string;
  slides: ClassroomSlide[];
  deviceScope: string;
  returnUrl?: string;
  notes?: {
    slideId: string;
    blockId: string;
    title: string;
    markdown: string;
  }[];
};
export const presentationInputSchema = z.strictObject({
  classId: id,
  sessionId: id,
});
export function normalizePresentationSearch(search: Record<string, unknown>) {
  if (Object.keys(search).length) throw Error("INVALID_PRESENTATION_SEARCH");
  return {};
}
