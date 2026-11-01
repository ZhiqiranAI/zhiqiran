import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9._-]{1,120}$/),
  revision = z.number().int().min(0),
  requestId = z.string().uuid();
const base = { offeringId: id, requestId, expectedRevision: revision };
export const selfCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({
    ...base,
    action: z.literal("policy"),
    claimMode: z.enum(["manual_only", "login_claim"]),
    durationDays: z.number().int().min(1).max(3650),
  }),
  z.strictObject({
    ...base,
    action: z.literal("grant"),
    userId: id,
    validFrom: z.iso.datetime({ offset: true }),
    validUntil: z.iso.datetime({ offset: true }),
  }),
  z.strictObject({ ...base, action: z.literal("revoke"), userId: id }),
]);
export const selfClaimSchema = z.strictObject({
  offeringId: id,
  expectedPolicyRevision: z.number().int().positive(),
});
export type SelfEnrollment = {
  id: string;
  userId: string | null;
  revision: number;
  active: boolean;
  validFrom: string;
  validUntil: string;
  status: "active" | "scheduled" | "expired" | "revoked";
};
export type SelfIndex = {
  offerings: {
    id: string;
    subjectId: string;
    title: string;
    available: boolean;
    claimMode: "manual_only" | "login_claim";
    durationDays: number | null;
    policyRevision: number;
    enrollments: SelfEnrollment[];
  }[];
};
