export type ArtifactRef = {
  toolId: "prompt-optimizer" | "document-qa";
  runId: string;
  version: string;
  revision: number;
  digest: string;
};
export type Artifact = {
  ref: ArtifactRef;
  format: "text" | "structured";
  content: string;
  conditions: string;
};
export const evidenceId = (x: unknown): x is string =>
  typeof x === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(x);
export function artifactRef(value: unknown): ArtifactRef | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).sort().join(",") !==
      "digest,revision,runId,toolId,version"
  )
    return null;
  const r = value as ArtifactRef;
  return (r.toolId === "prompt-optimizer" || r.toolId === "document-qa") &&
    evidenceId(r.runId) &&
    evidenceId(r.version) &&
    Number.isSafeInteger(r.revision) &&
    r.revision > 0 &&
    typeof r.digest === "string" &&
    /^[a-f0-9]{64}$/.test(r.digest)
    ? r
    : null;
}
export const evidenceSlots = [
  "first",
  "revision",
  "retest",
  "transfer",
] as const;
export type EvidenceSlot = (typeof evidenceSlots)[number];
