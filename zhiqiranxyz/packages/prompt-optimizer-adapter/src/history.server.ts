import {
  canonical,
  digest,
  fail,
  type Json,
} from "../../ai-execution/src/index";
import { copy, freeze, validId } from "./contracts.server";
export const readSchemas = freeze([
  "tool-run-v0",
  "tool-run-v1",
  "prompt-asset-v0",
  "prompt-asset-v1",
]);
export function supportsReadSchema(schema: string) {
  return readSchemas.includes(schema);
}
function historicalCopy(value: unknown) {
  try {
    return copy(value);
  } catch {
    return fail("HISTORICAL_CONTRACT_INVALID");
  }
}
type Step = {
  step: string;
  state: "pending" | "succeeded";
  output: Json;
  outputDigest: string | null;
  dispatchId: string | null;
};
export type RunEnvelope = {
  schema: "tool-run-v1";
  id: string;
  ownerId: string;
  toolId: string;
  operation: string;
  state: string;
  sample: boolean;
  snapshot: Json;
  inputDigest: string;
  createdAt: number;
  queueDeadline: number;
  executionDeadline: number | null;
  steps: Step[];
};
export function decodeRun(value: unknown, ownerId: string, toolId: string) {
  const v = historicalCopy(value) as Omit<RunEnvelope, "schema"> & {
    schema: string;
    configuration?: Json;
    status?: string;
  };
  if (!v || !["tool-run-v0", "tool-run-v1"].includes(v.schema))
    fail("HISTORY_SCHEMA_UNSUPPORTED");
  const schema = v.schema;
  if (v.ownerId !== ownerId || v.toolId !== toolId)
    fail("HISTORY_NOT_FOUND", 404);
  const snapshot = schema === "tool-run-v0" ? v.configuration : v.snapshot,
    state = schema === "tool-run-v0" ? v.status : v.state;
  if (
    !validId(v.id) ||
    !validId(v.ownerId) ||
    !validId(v.toolId) ||
    ![
      "queued",
      "dispatching",
      "running",
      "succeeded",
      "failed",
      "canceled",
      "timed_out",
      "uncertain",
    ].includes(state ?? "") ||
    ![v.createdAt, v.queueDeadline].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    v.queueDeadline < v.createdAt ||
    (v.executionDeadline !== null &&
      (!Number.isSafeInteger(v.executionDeadline) ||
        v.executionDeadline < v.createdAt)) ||
    !Array.isArray(v.steps) ||
    v.steps.length > 2 ||
    typeof v.sample !== "boolean" ||
    snapshot === undefined ||
    typeof v.inputDigest !== "string" ||
    (schema === "tool-run-v1" && !/^[a-f0-9]{64}$/.test(v.inputDigest))
  )
    fail("HISTORICAL_CONTRACT_INVALID");
  const keys = v.operation === "compare" ? ["A", "B"] : ["main"];
  if (
    !v.sample &&
    (v.steps.length !== keys.length ||
      v.steps.some((s, i) => s.step !== keys[i]))
  )
    fail("HISTORICAL_CONTRACT_INVALID");
  for (const s of v.steps) {
    if (!keys.includes(s.step) || !["pending", "succeeded"].includes(s.state))
      fail("HISTORICAL_CONTRACT_INVALID");
    if (
      s.state === "succeeded" &&
      (s.output === null ||
        s.outputDigest !== digest(s.output) ||
        !validId(s.dispatchId))
    )
      fail("HISTORICAL_OUTPUT_DIGEST_MISMATCH");
  }
  if (
    state === "succeeded" &&
    !v.sample &&
    v.steps.some((s) => s.state !== "succeeded")
  )
    fail("HISTORICAL_CONTRACT_INVALID");
  const identity = snapshot as {
    engineBuild?: string;
    adapterVersion?: string;
  };
  if (
    schema === "tool-run-v1" &&
    !v.sample &&
    (!validId(identity?.engineBuild) || !validId(identity?.adapterVersion))
  )
    fail("HISTORICAL_CONTRACT_INVALID");
  return freeze({
    contract: "tool-history-read-v1",
    sourceSchema: schema,
    id: v.id,
    ownerId: v.ownerId,
    toolId: v.toolId,
    operation: v.operation,
    state,
    engineBuild: identity?.engineBuild ?? null,
    adapterVersion: identity?.adapterVersion ?? null,
    snapshot: copy(snapshot),
    inputDigest: v.inputDigest,
    createdAt: v.createdAt,
    queueDeadline: v.queueDeadline,
    executionDeadline: v.executionDeadline,
    steps: copy(v.steps),
    sample: v.sample,
    partial:
      state !== "succeeded" && v.steps.some((s) => s.state === "succeeded"),
  });
}
type AssetVersion = {
  id: string;
  parentId: string | null;
  text: string;
  variables: string[];
  contentHash: string;
};
export async function decodePromptAsset(
  value: unknown,
  context: {
    ownerId: string;
    toolId: string;
    currentSourceAccess: (sources: string[]) => Promise<boolean>;
  },
) {
  const v = historicalCopy(value) as {
    schema: string;
    id: string;
    ownerId: string;
    toolId: string;
    deleted: boolean;
    sourceRevoked: boolean;
    sources: string[];
    currentVersionId: string;
    versions: AssetVersion[];
    version: number;
    text: string;
    variables: string[];
  };
  if (!v || !["prompt-asset-v0", "prompt-asset-v1"].includes(v.schema))
    fail("HISTORY_SCHEMA_UNSUPPORTED");
  if (
    v.ownerId !== context.ownerId ||
    v.toolId !== context.toolId ||
    v.deleted ||
    v.sourceRevoked ||
    typeof v.deleted !== "boolean" ||
    typeof v.sourceRevoked !== "boolean" ||
    !Array.isArray(v.sources) ||
    v.sources.some((s) => !validId(s)) ||
    typeof context.currentSourceAccess !== "function" ||
    !(await context.currentSourceAccess(copy(v.sources)))
  )
    fail("HISTORY_NOT_FOUND", 404);
  const legacy = v.schema === "prompt-asset-v0";
  if (legacy && (!Number.isSafeInteger(v.version) || v.version < 1))
    fail("HISTORICAL_CONTRACT_INVALID");
  const versions = legacy
    ? [
        {
          id: "legacy-" + v.version,
          parentId: null,
          text: v.text,
          variables: v.variables,
          contentHash: digest({ text: v.text, variables: v.variables }),
        },
      ]
    : v.versions;
  const current = legacy ? "legacy-" + v.version : v.currentVersionId;
  if (
    !validId(v.id) ||
    !Array.isArray(versions) ||
    !versions.length ||
    versions.length > 100 ||
    new Set(versions.map((x) => x.id)).size !== versions.length ||
    !versions.some((x) => x.id === current)
  )
    fail("HISTORICAL_CONTRACT_INVALID");
  const seen = new Set<string>();
  for (const version of versions) {
    if (
      !validId(version.id) ||
      (version.parentId !== null && !seen.has(version.parentId)) ||
      typeof version.text !== "string" ||
      !version.text.trim() ||
      !Array.isArray(version.variables) ||
      version.variables.length > 20 ||
      version.variables.some(
        (n) => typeof n !== "string" || !n.trim() || /[{}\r\n]/.test(n),
      ) ||
      version.contentHash !==
        digest({ text: version.text, variables: version.variables })
    )
      fail("HISTORICAL_CONTRACT_INVALID");
    seen.add(version.id);
  }
  if (canonical(value as Json).length > 300000)
    fail("HISTORICAL_CONTRACT_TOO_LARGE");
  return freeze({
    contract: "prompt-asset-read-v1",
    sourceSchema: v.schema,
    id: v.id,
    ownerId: v.ownerId,
    toolId: v.toolId,
    currentVersionId: current,
    versions: copy(versions),
    legacyHashDerived: legacy,
    sources: copy(v.sources),
  });
}
