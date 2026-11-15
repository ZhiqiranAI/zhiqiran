import type { KeyObject } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
export const subject: "rv04-synthetic";
export type Use = {
  nodeId: string;
  audience: "learner" | "teacher";
  offeringId: string | null;
  releaseMode: "inherit_lesson" | "manual_stage" | "course_role";
  stageKey: string | null;
  purpose: "download";
};
export type Selection = {
  candidateId: string;
  candidateDigest: string;
  targetId: string;
  fingerprint: string;
};
export function openLocalMaterials(
  driver: PGlite,
  directory: string,
  issuerKey: KeyObject,
): Promise<{
  importMaterials(
    actor: string,
    manifest: Buffer,
    signature: Buffer,
    files: Map<string, Buffer>,
  ): Promise<{
    permitId: string;
    digest: string;
    replay: boolean;
    materials: { id: string; assetId: string; sha256: string }[];
  }>;
  offlineReview(
    reviewer: string,
    selection: Selection,
    bytes: Buffer,
    note: string,
  ): Promise<{
    evidence: string;
    reviewDigest: string;
    permitDigest: string;
    fileSha256: string;
    reviewer: string;
    note: string;
  }>;
  revoke(actor: string, permitId: string): Promise<boolean>;
}>;
