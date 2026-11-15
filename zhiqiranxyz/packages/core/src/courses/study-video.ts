import { z } from "zod";

export const studyVideoId = z.string().uuid().regex(/^[a-f0-9-]{36}$/);
const lessonId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
const revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const studyVideoPart = z.enum(["video", "caption", "poster"]);
export type VideoPart = z.infer<typeof studyVideoPart>;
export const studyVideoCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), lessonId, versionId: studyVideoId }),
  z.strictObject({ action: z.literal("submit"), versionId: studyVideoId }),
  z.strictObject({ action: z.literal("review"), versionId: studyVideoId, approved: z.boolean(),
    durationMs: z.number().int().min(1).max(3600000).nullable(), evidence: z.string().trim().min(1).max(1000) }),
  z.strictObject({ action: z.literal("withdraw"), versionId: studyVideoId }),
  z.strictObject({ action: z.literal("attach"), lessonId, versionId: studyVideoId, expectedRevision: revision, requestId: studyVideoId }),
  z.strictObject({ action: z.literal("rollback"), lessonId, targetRevision: revision, expectedRevision: revision, requestId: studyVideoId }),
]);
export type VideoCommand = z.infer<typeof studyVideoCommand>;
export type StudyVideoManagement = {
  canEdit: boolean;
  canReview: boolean;
  lessons: { id: string; title: string }[];
  versions: {
    id: string;
    lessonId: string;
    state: "draft" | "submitted" | "approved" | "rejected" | "withdrawn";
    uploadedByMe: boolean;
    reviewedBy: string | null;
    evidence: string | null;
    durationMs: number | null;
    parts: Partial<Record<VideoPart, { size: number; mime: string; sha256: string }>>;
  }[];
  history: { lessonId: string; revision: number; versionId: string | null; action: "attach" | "rollback"; at: string }[];
};
