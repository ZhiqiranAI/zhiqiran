import { z } from "zod";

const uuid = z.uuid();
const target = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,127}$/);
export const practiceCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("start"), sessionId: uuid,
    mode: z.enum(["diagnostic", "random", "chapter", "focused"]),
    target: target.nullable(),
  }),
  z.strictObject({
    action: z.literal("answer"), sessionId: uuid, requestId: uuid,
    position: z.number().int().min(1).max(20),
    selected: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,19}$/)).min(1).max(8),
  }),
]);
export type PracticeCommand = z.infer<typeof practiceCommand>;
export type PracticeSession = {
  id: string;
  mode: Extract<PracticeCommand, { action: "start" }>["mode"];
  answered: number;
  total: number;
  complete: boolean;
  score: number | null;
  rules: { version: 1; pointsPerCorrect: 1; multipleChoice: "all-or-nothing" };
  questions: {
    position: number;
    type: "single" | "multiple";
    stem: string;
    options: { id: string; text: string }[];
    response?: { selected: string[]; correct: boolean; answer: string[]; explanation: string };
  }[];
};

export type PracticePerformance = {
  id: string;
  label: string;
  answered: number;
  correct: number | null;
  seenAnswered: number;
  sufficient: boolean;
};
export type PracticeReport = {
  mode: PracticeSession["mode"];
  answered: number;
  total: number;
  elapsedSeconds: number;
  first: boolean;
  seen: number;
  domains: PracticePerformance[];
  points: (PracticePerformance & { lessonIds: string[] })[];
};

const source = { sourceId: uuid, position: z.number().int().min(1).max(20) };
export const practiceReviewCommand = z.union([
  z.strictObject({ action: z.literal("drill"), sessionId: uuid, ...source }),
  z.strictObject({ action: z.literal("mark"), kind: z.literal("question"), enabled: z.boolean(), ...source }),
  z.strictObject({ action: z.literal("mark"), kind: z.enum(["lesson","self"]), enabled: z.boolean(), target }),
  z.strictObject({ target: target.nullable() }),
]);
export type PracticeReview = {
  errors: { sourceId: string; position: number; questionId: string; pointId: string; answeredAt: string; available: boolean }[];
  marks: { kind: "question" | "lesson" | "self"; target: string; sourceId: string | null; position: number | null }[];
  lessonIds: string[];
};

export function submittedMockReportPath(
  report: { id: string; owner: string; subject: string; submitted: boolean },
  scope: { owner: string; subject: string; allowed: boolean },
) {
  return scope.allowed && report.submitted && report.owner === scope.owner &&
    report.subject === scope.subject && uuid.safeParse(report.id).success
    ? "/learn/assessments/" + report.id + "/report"
    : null;
}
