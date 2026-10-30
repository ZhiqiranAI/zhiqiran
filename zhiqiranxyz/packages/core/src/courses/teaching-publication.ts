import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  hash = z.string().regex(/^[a-f0-9]{64}$/),
  file = z
    .string()
    .regex(/^manuscripts\/D(?:02|06|16)-P\d{2}-(?:上屏|教师备注)\.md$/);
export const publicationSourceSchema = z.strictObject({
  version: z.literal(1),
  scope: z.literal("LOCAL_CONTROLLED_ONLY"),
  rights: z.literal("UNKNOWN_RELEASE_RIGHTS"),
  sourceManifestDigest: hash,
  sourcePages: z.literal(95),
  sourceMinutes: z.literal(1260),
  pages: z
    .array(
      z.strictObject({
        day: z.enum(["D02", "D06", "D16"]),
        page: z.string().regex(/^P\d{2}$/),
        title: z.string().min(1),
        minutes: z.number().int().positive().max(30),
        lesson: id,
        stageKey: id.nullable(),
        sourceFileId: id,
        sourceSha256: hash,
        screenFile: file,
        screenSha256: hash,
        notesFile: file,
        notesSha256: hash,
      }),
    )
    .length(95),
  teacherHandouts: z
    .array(
      z.strictObject({
        day: z.enum(["D02", "D06", "D16"]),
        sourceFileId: id,
        sha256: hash,
      }),
    )
    .length(3),
});

const ids = [
  "P-D02-TOOLS",
  "P-D06-TOOLS",
  "P-D16-READ",
  "P-D16-WORD",
  "P-D16-QA",
  "P-D02-REPLAY",
  "P-D06-REPLAY",
  "P-D16-REPLAY",
  "P-D02-TEACH",
  "P-D06-TEACH",
  "P-D16-TEACH",
  "P-RIGHTS-ENV",
  "P-REVISION-CLOSE",
  "P-DEVICE",
];
const text = z.string().trim().min(1).max(2000);
export const teachingAcceptanceSchema = z
  .strictObject({
    version: z.literal(1),
    task: z.literal("L1-P02"),
    scope: z.literal("THREE_SAMPLE_TEACHING_ONLY"),
    execution: z.literal("NOT_RUN"),
    externalAuthorization: z.literal("NOT_GRANTED"),
    sourceManifestDigest: z.string().regex(/^[a-f0-9]{64}$/),
    cases: z
      .array(
        z.strictObject({
          id: z.enum(ids as [string, ...string[]]),
          day: z.enum(["D02", "D06", "D16", "ALL"]),
          kind: z.enum([
            "real_tool",
            "independent_replay",
            "classroom_trial",
            "admission",
            "revision_closeout",
            "target_device",
          ]),
          budgetMinutes: z.number().int().positive().nullable(),
          execution: z.literal("NOT_RUN"),
          operator: z.null(),
          reviewer: z.null(),
          scheduledAt: z.null(),
          evidence: z.array(z.never()).length(0),
          sourceIds: z.array(text).min(1),
          passCriteria: z.array(text).min(3),
          requiredEvidence: z.array(text).min(3),
        }),
      )
      .length(14),
  })
  .superRefine((p, ctx) => {
    if (new Set(p.cases.map((c) => c.id)).size !== 14)
      ctx.addIssue({
        code: "custom",
        message: "Each required teaching case must occur exactly once",
      });
    for (const [day, budget] of [
      ["D02", 120],
      ["D06", 180],
      ["D16", 240],
    ] as const) {
      if (
        p.cases.find((c) => c.id === "P-" + day + "-REPLAY")?.budgetMinutes !==
          budget ||
        p.cases.find((c) => c.id === "P-" + day + "-TEACH")?.budgetMinutes !==
          420
      )
        ctx.addIssue({
          code: "custom",
          message: "Original sample replay/trial budgets must be preserved",
        });
    }
  });
