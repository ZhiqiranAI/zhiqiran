import { z } from "zod";

export const questionId = z.string().regex(/^q\.[a-z0-9][a-z0-9.-]{1,78}$/);
const optionId = z.string().regex(/^[a-z][a-z0-9-]{0,19}$/);
const text = (max: number) => z.string().trim().min(1).max(max)
  .refine((s) => !/[<>\u0000-\u0008\u000b-\u001f]/.test(s));
export const questionRow = z.strictObject({
  id: questionId,
  type: z.enum(["single", "multiple"]),
  stem: text(3000),
  options: z.array(z.strictObject({ id: optionId, text: text(600) })).min(2).max(8),
  answer: z.array(optionId).min(1).max(8),
  explanation: text(3000),
  pointId: z.string().regex(/^kp\.[a-z][a-z0-9-]{1,60}$/),
  pool: z.enum(["practice", "m1", "m2"]),
  difficulty: z.enum(["basic", "intermediate", "advanced"]),
  cognition: z.enum(["recall", "apply", "analyze"]),
  source: z.strictObject({
    url: z.url({ protocol: /^https$/ }).max(500).refine((u) => {
      const { username, password } = new URL(u);
      return !username && !password;
    }),
    locator: text(300),
  }),
}).superRefine((row, ctx) => {
  const ids = new Set(row.options.map((o) => o.id));
  if (ids.size !== row.options.length || new Set(row.options.map((o) => o.text)).size !== row.options.length)
    ctx.addIssue({ code: "custom", path: ["options"], message: "INVALID_OPTIONS" });
  if (new Set(row.answer).size !== row.answer.length || row.answer.some((a) => !ids.has(a)) ||
      (row.type === "single" ? row.answer.length !== 1 : row.answer.length < 2))
    ctx.addIssue({ code: "custom", path: ["answer"], message: "INVALID_ANSWER" });
});
export type QuestionRow = z.infer<typeof questionRow>;
const revision = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const questionBankCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("edit"), expectedRevision: revision.nullable(), row: z.unknown() }),
  z.strictObject({ action: z.enum(["preview", "import"]), rows: z.array(z.unknown()).min(1).max(100) }),
  z.strictObject({
    action: z.literal("review"), id: questionId, expectedRevision: revision,
    role: z.enum(["technical", "teaching", "independent"]),
    decision: z.enum(["approve", "reject"]), note: text(1200),
  }),
  z.strictObject({
    action: z.enum(["submit", "publish", "retire"]), id: questionId, expectedRevision: revision,
  }),
]);
