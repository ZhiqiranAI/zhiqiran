import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
export const continuationCommandSchema = z.strictObject({
  requestId: z.string().uuid(),
  lessonId: id,
  expectedRevision: z.number().int().nonnegative(),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  readingBlockId: id.nullable(),
  positionMs: z.number().int().min(0).max(86400000).nullable(),
  draft: z.string().max(20000),
  preparation: z.enum(["not_started", "drafting", "ready_to_submit"]),
});
export const completionPolicySchema = z.strictObject({
  offeringId: id,
  expectedRevision: z.number().int().nonnegative(),
  graphFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  requestId: z.string().uuid(),
  requiredTaskIds: z.array(id).min(1).max(100),
  retestTaskIds: z.array(id).max(100),
});
export type LessonContinuation = {
  lessonId: string;
  revision: number;
  readingBlockId: string | null;
  positionMs: number | null;
  draft: string;
  preparation: "not_started" | "drafting" | "ready_to_submit";
  updatedAt: string;
};
export type CompletionItem = {
  id: string;
  title: string;
  kind: string;
  satisfied: boolean;
  receiptId: string | null;
};
export type ContinuationView = {
  enrollmentId: string;
  session?: ContinuationSession;
  lessons: LessonContinuation[];
  completion: {
    status: "unconfigured" | "held" | "ready";
    revision: number;
    courseTasksComplete: boolean;
    required: CompletionItem[];
    retests: CompletionItem[];
    history: {
      receiptId: string;
      taskId: string;
      result: string;
      revoked: boolean;
      createdAt: string;
    }[];
  };
};
export type CompletionAdmin = {
  offerings: {
    id: string;
    revision: number;
    graphFingerprint: string | null;
    tasks: { id: string; title: string; kind: string }[];
    policy: { requiredTaskIds: string[]; retestTaskIds: string[] } | null;
  }[];
};

const sessionRevision = z.number().int().min(0).max(2147483647);
export const continuationSessionCommandSchema = z.union([
  continuationCommandSchema.extend({
    action: z.enum(["save", "pause"]).default("save"),
    expectedSessionRevision: sessionRevision.default(0),
  }),
  z.strictObject({
    action: z.enum(["pause", "resume"]),
    requestId: z.string().uuid(),
    expectedSessionRevision: sessionRevision,
  }),
]);
export type ContinuationSession = {
  state: "active" | "paused";
  revision: number;
  updatedAt: string | null;
};
export type ContinuationAcknowledgement = {
  action: "save" | "pause" | "resume";
  lessonId?: string;
  revision?: number;
  savedAt?: string;
  replayed?: boolean;
  session: ContinuationSession;
};
export type ContinuationRequest =
  | { status: "not_found" }
  | { status: "applied"; response: ContinuationAcknowledgement };
