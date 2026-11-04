import { z } from "zod";

export const feedbackId = z.uuid();
const message = z.string().trim().min(1).max(1200);
const expectedRevision = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
export const learnerFeedbackCommand = z.strictObject({
  action: z.literal("submit"), id: feedbackId,
  sourceKind: z.enum(["mock", "practice"]), sourceId: feedbackId,
  position: z.number().int().min(1).max(60), message,
});
export const manageFeedbackCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("claim"), id: feedbackId, expectedRevision }),
  z.strictObject({ action: z.literal("close"), id: feedbackId, expectedRevision,
    disposition: z.enum(["no_issue", "corrected"]), message }),
]);

export type FeedbackItem = {
  id: string;
  sourceKind: "mock" | "practice";
  position: number;
  state: "open" | "reviewing" | "closed";
  revision: number;
  disposition: "no_issue" | "corrected" | null;
  createdAt: string;
  closedAt: string | null;
};
export type ManagedFeedback = FeedbackItem & {
  ref: { id: string; revision: number };
  assignedToMe: boolean | null;
  correctionId: string | null;
  message?: string;
  resolution?: string | null;
};
export type CertificationOperations = {
  pending: number;
  cases: ManagedFeedback[];
  metrics: {
    cohorts: {
      cohort: "test" | "learner" | "unclassified";
      starting: "below_half" | "half_or_more" | "unmeasured";
      people: number;
      diagnosticStarted: number;
      diagnosticSubmitted: number;
      practiceStarted: number;
      practiceSubmitted: number;
      drillsStarted: number;
      retestsStarted: number;
      retestsSubmitted: number;
      mockStarted: number;
      firstMockStarted: number;
      repeatMockStarted: number;
      mockSubmitted: number;
      mockInvalidated: number;
      mockInterrupted: number;
      feedbackOpened: number;
      feedbackClosed: number;
    }[];
    catalog: Record<string, number>;
  };
};
