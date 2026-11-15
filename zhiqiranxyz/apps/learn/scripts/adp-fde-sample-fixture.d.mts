import type { PGlite } from "@electric-sql/pglite";
import type { QuestionRow } from "../../../packages/core/src/courses/question-bank";
import type { BlueprintManifest, mockBlueprint } from "../../../packages/core/src/courses/question-blueprint";

type Sample = {
  course: unknown;
  maps: Record<string, unknown>;
  graph: unknown;
  specDigest: string;
  questions: {
    sourceId: string;
    revision: number;
    status: "draft";
    lessonId: string;
    sourcePoint: string;
    reviewStepId: string;
    row: QuestionRow;
  }[];
};
export function readAdpFdeSample(): Promise<Sample>;
export function readAdpFdeCourse(): Promise<Sample & {
  questions: (Sample["questions"][number] & { paperRevision?: number; position?: number })[];
  blueprint: {
    revision: number;
    manifest: BlueprintManifest;
    rules: typeof mockBlueprint;
    papers: Record<"m1" | "m2", { revision: number }>;
  };
  practice: { units: { id: string; lessons: string[]; entryLesson: string; status: "NOT_RUN" }[];
    materials: { file: string; text: string; access: string }[] };
}>;
export function seedAdpFdeSample(pg: PGlite, learner: string, editor: string): Promise<void>;
export function seedAdpFdeCourse(pg: PGlite, learner: string, editor: string): Promise<void>;
