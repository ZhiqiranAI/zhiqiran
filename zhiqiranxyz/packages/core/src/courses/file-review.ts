import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
  hash = z.string().regex(/^[a-f0-9]{64}$/);
export const fileReviewActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("prepare"),
    requestId: id,
    bindingId: id,
    expectedFingerprint: hash,
    deliveryMethod: z.literal("original_file"),
  }),
  z.strictObject({
    action: z.enum(["approve", "reject", "revoke"]),
    requestId: id,
    reviewId: id,
    fingerprint: hash,
    previewDigest: hash,
    approvalNonce: id,
    attested: z.boolean(),
    note: z.string().trim().min(1).max(1000),
  }),
]);
export type FileReviewAction = z.infer<typeof fileReviewActionSchema>;
export type FileReviewIndex = {
  subjectId: string;
  subjectTitle: string;
  bindings: {
    id: string;
    assetId: string;
    mime: string;
    fileSha256: string;
    conditionDigest: string;
    audience: string;
    purpose: string;
    deliveryMethod: string;
    fingerprint: string;
    canReview: boolean;
  }[];
  reviews: {
    id: string;
    bindingId: string;
    assetId: string;
    fileSha256: string;
    conditionDigest: string;
    audience: string;
    purpose: string;
    deliveryMethod: string;
    fingerprint: string;
    approvalNonce: string;
    state: string;
    pageCount: number;
    previewDigest: string | null;
    createdAt: string;
    note: string | null;
    preparedBy?: string;
    decidedBy?: string | null;
    decidedAt?: string | null;
  }[];
};
export type ReviewPages = {
  reviewId: string;
  fingerprint: string;
  previewDigest: string;
  pageCount: number;
  approvalNonce: string;
  state: string;
};
