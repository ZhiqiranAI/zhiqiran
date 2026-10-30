import { z } from "zod";
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const id = z.string().regex(/^fde\.source\.[a-f0-9]{12}$/);
const day = z.enum(["D02", "D06", "D16"]);
const relative = z
  .string()
  .min(1)
  .max(600)
  .refine(
    (p) =>
      !p.startsWith("/") &&
      !p.includes("\\") &&
      !p.includes("\0") &&
      p.split("/").every((s) => s !== ".." && s !== "." && s.length > 0),
    "Invalid source path",
  );
export const sourceBundleSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    subjectId: z.literal("fde-samples"),
    capturedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    scope: z.literal("SOURCE_IMPORT_ONLY"),
    sourceOrigin: z.string().min(1).max(2000),
    originalRoot: z.literal("originals"),
    sources: z
      .array(
        z.strictObject({
          id: z.string().regex(/^SRC-(?:0[1-9]|10)$/),
          purpose: z.string().min(1).max(200),
          fileId: id,
        }),
      )
      .length(10),
    days: z
      .array(
        z.strictObject({
          day,
          lessonId: z.string().regex(/^fde-samples\.d(?:02|06|16)$/),
          entryFileId: id,
          slots: z.strictObject({
            handout: id,
            teachingPlan: id,
            slideScript: id,
            materialIndex: id,
            practiceGuide: id,
            answers: id,
          }),
          inputFileIds: z.array(id).min(1).max(20),
        }),
      )
      .length(3),
    files: z
      .array(
        z.strictObject({
          id,
          path: relative,
          sha256: hash,
          size: z
            .number()
            .int()
            .min(1)
            .max(5 * 1024 * 1024),
          mime: z.enum([
            "text/markdown",
            "text/plain",
            "application/json",
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          ]),
          day: day.nullable(),
          category: z.enum([
            "support",
            "course_basis",
            "entry",
            "material_index",
            "handout",
            "teaching_plan",
            "slide_script",
            "practice_guide",
            "internal_answer",
            "rights_record",
            "raw_input",
          ]),
          classification: z.enum(["teacher", "internal_answer"]),
          versionHint: z.string().max(2000).nullable(),
          rights: z.strictObject({
            localUse: z.literal("USER_AUTHORIZED_SOURCE_IMPORT"),
            declaration: z.enum([
              "AUTHOR_DECLARED_CONTEXT",
              "NO_FILE_SPECIFIC_LICENSE",
            ]),
            evidence: z
              .array(
                z.strictObject({
                  fileId: id,
                  quote: z.string().min(1).max(2000),
                }),
              )
              .max(10),
            publication: z.literal("NOT_AUTHORIZED"),
            download: z.literal("NOT_APPROVED"),
          }),
          priorSnapshot: z
            .strictObject({ size: z.number().int().positive(), sha256: hash })
            .nullable(),
        }),
      )
      .min(1)
      .max(200),
    gaps: z
      .array(
        z.strictObject({
          id: z.string().regex(/^GAP-\d{2}$/),
          state: z.enum([
            "CLOSED_SOURCE_IMPORT",
            "OPEN_F07_02",
            "UNKNOWN_RELEASE_RIGHTS",
            "NOT_RUN",
            "NOT_STARTED",
            "OPEN_F07_02_03",
          ]),
          detail: z.string().min(1).max(2000),
        }),
      )
      .length(6),
  })
  .superRefine((bundle, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const files = new Map(bundle.files.map((f) => [f.id, f]));
    if (
      files.size !== bundle.files.length ||
      new Set(bundle.files.map((f) => f.path)).size !== bundle.files.length
    )
      fail("Duplicate source file");
    if (
      new Set(bundle.sources.map((s) => s.id)).size !== 10 ||
      new Set(bundle.sources.map((s) => s.fileId)).size !== 10
    )
      fail("Ten distinct sources required");
    if (new Set(bundle.days.map((d) => d.day)).size !== 3)
      fail("Three distinct sample days required");
    for (const s of bundle.sources)
      if (!files.has(s.fileId)) fail("Missing master source");
    for (const f of bundle.files) {
      if (
        f.category === "internal_answer" &&
        f.classification !== "internal_answer"
      )
        fail("Private answer classification");
      for (const e of f.rights.evidence)
        if (files.get(e.fileId)?.category !== "rights_record")
          fail("Missing rights evidence");
      if (
        f.rights.evidence.length > 0 !==
        (f.rights.declaration === "AUTHOR_DECLARED_CONTEXT")
      )
        fail("Rights declaration mismatch");
    }
    for (const d of bundle.days) {
      if (
        d.lessonId !== "fde-samples." + d.day.toLowerCase() ||
        files.get(d.entryFileId)?.day !== d.day
      )
        fail("Day scope mismatch");
      for (const [slot, fileId] of Object.entries(d.slots)) {
        const f = files.get(fileId);
        if (
          f?.day !== d.day ||
          (slot === "answers" && f.classification !== "internal_answer")
        )
          fail("Missing or cross-day slot");
      }
      if (new Set(Object.values(d.slots)).size !== 6)
        fail("Six distinct materials required");
      if (
        d.inputFileIds.length !== { D02: 6, D06: 5, D16: 10 }[d.day] ||
        new Set(d.inputFileIds).size !== d.inputFileIds.length
      )
        fail("Original material count mismatch");
      for (const fileId of d.inputFileIds)
        if (
          files.get(fileId)?.day !== d.day ||
          files.get(fileId)?.category !== "raw_input"
        )
          fail("Missing original input");
    }
  });
export type SourceBundle = z.infer<typeof sourceBundleSchema>;

const editionFile = z.strictObject({
  file: z
    .string()
    .regex(/^(?:manuscripts|files)\/[a-zA-Z0-9\u4e00-\u9fff.-]+$/),
  sha256: hash,
  sources: z.array(id).min(1).max(10),
});
export const editionAuthoringSchema = z.strictObject({
  version: z.literal(1),
  subjectId: z.literal("fde-classroom-samples"),
  sourceSubjectId: z.literal("fde-samples"),
  sourceManifestDigest: hash,
  scope: z.literal("LOCAL_CONTROLLED_ONLY"),
  rights: z.literal("UNKNOWN_RELEASE_RIGHTS"),
  manuscripts: z.array(editionFile).length(12),
  derivedInputs: z.array(editionFile).length(2),
});
export type EditionAuthoring = z.infer<typeof editionAuthoringSchema>;
