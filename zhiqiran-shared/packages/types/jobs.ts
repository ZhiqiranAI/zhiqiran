export type GenerationAttemptStatus = "pending" | "running" | "succeeded" | "failed" | "aborted";
export type ValidationReportStatus = "pending" | "passed" | "failed" | "manual_review";
export type ValidationSourceKind = "text" | "vision" | "render" | "rule_engine";

export interface GenerationAttemptRecord {
  id: string;
  bizModule: string;
  ownerType: string;
  ownerId: string;
  attemptNumber: number;
  modelKind: "text" | "vision";
  provider: string;
  modelName: string;
  status: GenerationAttemptStatus;
  inputPayload: Record<string, unknown>;
  outputPayload: Record<string, unknown>;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface ValidationReportRecord {
  id: string;
  bizModule: string;
  ownerType: string;
  ownerId: string;
  sourceKind: ValidationSourceKind;
  sourceRef: string | null;
  status: ValidationReportStatus;
  score: number | null;
  summary: string;
  issues: Array<Record<string, unknown>>;
  createdAt: string;
}
