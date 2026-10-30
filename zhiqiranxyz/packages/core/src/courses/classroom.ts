import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const base = {
  requestId: id,
  expectedRevision: z.number().int().nonnegative(),
  expectedPolicy: z.string().regex(/^[a-f0-9]{64}$/),
};
export const classroomCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({
    ...base,
    action: z.literal("record_checkpoint"),
    sessionId: id,
    enrollmentId: id,
    checkpointKey: id,
    fileName: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((v) => !/[\\/\r\n\0]/.test(v)),
    fileSha256: z.string().regex(/^[a-f0-9]{64}$/),
    attested: z.literal(true),
  }),
  z.strictObject({
    ...base,
    action: z.literal("record_offline"),
    sessionId: id,
    bindingIds: z
      .array(id)
      .min(1)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, "Duplicate material"),
    occurredAt: z.iso.datetime({ offset: true }),
    note: z.string().trim().min(1).max(1000),
    attested: z.literal(true),
  }),
  z.strictObject({
    ...base,
    action: z.literal("create_session"),
    lessonId: id,
    title: z.string().trim().min(1).max(160),
    scheduledAt: z.iso.datetime({ offset: true }),
  }),
  z.strictObject({
    ...base,
    action: z.enum(["open_initial", "close"]),
    sessionId: id,
  }),
  z.strictObject({
    ...base,
    action: z.enum(["release_stage", "revoke_stage"]),
    sessionId: id,
    stageKey: id,
  }),
]);
export type ClassroomCommand = z.infer<typeof classroomCommandSchema>;
export type ClassroomBinding = {
  id: string;
  lessonId: string;
  targetId: string;
  title: string;
  kind: "content" | "object";
  purpose: "read" | "preview" | "play" | "download";
  releaseMode: "inherit_lesson" | "manual_stage";
  stageKey: string | null;
  generation: number;
  downloadApproved: boolean;
};
export type ClassroomContext = {
  classId: string;
  classTitle: string;
  subjectId: string;
  currentDigest: string;
  revision: number;
  policyFingerprint: string;
  lessons: { id: string; title: string; requiredInputsReady: boolean }[];
  bindings: ClassroomBinding[];
  sessions: {
    id: string;
    lessonId: string;
    title: string;
    scheduledAt: string | null;
    opened: boolean;
    releasedBindingIds: string[];
  }[];
  checkpointRequirements?: {
    sessionId: string;
    checkpointKey: string;
    stageKey: string;
    label: string;
    participants: { enrollmentId: string; userId: string; saved: boolean }[];
  }[];
  offlineNotes?: {
    id: string;
    actorId: string;
    sessionId: string;
    bindingIds: string[];
    occurredAt: string;
    recordedAt: string;
    note: string;
  }[];
  events: {
    id: string;
    action: string;
    actorId: string;
    sessionId: string;
    bindingIds: string[];
    createdAt: string;
  }[];
};
export const classroomReadSchema = z.strictObject({
  enrollmentId: id,
  classId: id,
  sessionId: id,
});
export type ClassroomRead = z.infer<typeof classroomReadSchema>;
export type SessionMaterials = {
  classId: string;
  classTitle: string;
  sessionId: string;
  sessionTitle: string;
  subjectId: string;
  lessonId: string;
  currentDigest: string;
  materials: {
    bindingId: string;
    targetId: string;
    title: string;
    kind: "content" | "object";
    purpose: string;
    stageKey: string | null;
    generation: number;
    body?: string;
    mime?: string;
    digest: string;
  }[];
};
