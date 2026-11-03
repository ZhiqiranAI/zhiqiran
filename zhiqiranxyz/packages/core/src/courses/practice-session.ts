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
