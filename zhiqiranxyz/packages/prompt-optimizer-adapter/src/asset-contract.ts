// Fixed-version references are not authorization grants. F05/F08 must supply live course/mentor facts.
export type PromptReference = {
  kind: "prompt-version";
  assetId: string;
  versionId: string;
  resourceRevision: number;
  contentDigest: string;
};
export type PromptVersion = {
  id: string;
  parentId: string | null;
  ordinal: number;
  mode: "system" | "user";
  text: string;
  variables: Record<string, string>;
  contentHash: string;
  recordHash: string;
  createdAt: number;
  reference: PromptReference;
  origin: { type: "manual" | "run" | "version"; id?: string };
};
export type PromptAsset = {
  id: string;
  name: string;
  tags: string[];
  revision: number;
  resourceRevision: number;
  currentVersionId: string;
  selected: PromptVersion;
  versions: {
    id: string;
    parentId: string | null;
    ordinal: number;
    createdAt: number;
    accessible: boolean;
  }[];
};
export type PromptSave = {
  idempotencyKey: string;
  name: string;
  tags: string[];
  mode: "system" | "user";
  text: string;
  variables: Record<string, string>;
  sourceRunId?: string;
  baseAssetRef?: PromptReference;
};
export type PromptRevisionSave = PromptSave & {
  baseRevision: number;
  baseVersionId: string;
};
