import {
  digest,
  canonical,
  fail,
  type Json,
} from "../../ai-execution/src/index";
import {
  comparisonAssemblyVersion,
  comparisonSeparator,
  comparisonSystem,
  type CompareInput,
} from "./comparison-contract";
import {
  asJson,
  assertSnapshot,
  copy,
  freeze,
  replaceVariables,
  variableNames,
  validId,
  validateInput,
  type PromptConfiguration,
  type PromptInput,
} from "./contracts.server";
import { textIssue } from "./input-policy";
import { prepareMessages } from "./request.server";
export type ComparisonSource = {
  id: string;
  revision: number;
  mode: "system" | "user";
  originalPrompt: string;
  optimizedPrompt: string;
};
export type ComparisonSpec = {
  contract: typeof comparisonAssemblyVersion;
  source: ComparisonSource;
  testInput: string;
  variables: Record<string, string>;
  conditions: {
    engineBuild: string;
    adapterVersion: string;
    modelConfigDigest: string;
    messageAssemblyVersion: string;
  };
  A: Extract<PromptInput, { operation: "test" }>;
  B: Extract<PromptInput, { operation: "test" }>;
  messagesDigest: { A: string; B: string };
};
export function validateCompareInput(
  value: unknown,
): asserts value is CompareInput {
  const v = value as CompareInput;
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    Object.keys(v).some(
      (k) =>
        !["operation", "sourceRunId", "testInput", "variables"].includes(k),
    ) ||
    v.operation !== "compare" ||
    !validId(v.sourceRunId) ||
    !Object.hasOwn(v, "testInput") ||
    textIssue(v.testInput, 8000, false)
  )
    fail("INVALID_COMPARISON_INPUT", 400);
  validateInput({
    operation: "optimize",
    mode: "system",
    prompt: "validation",
    variables: v.variables,
  });
}
function boundedExpansion(
  text: string,
  variables: Record<string, string>,
  limit: number,
) {
  const encoder = new TextEncoder(),
    sizes = new Map(
      Object.entries(variables).map(([k, v]) => [k, encoder.encode(v).length]),
    );
  let bytes = 0,
    last = 0;
  for (const match of text.matchAll(/\{\{([^{}]*)\}\}/g)) {
    if (!sizes.has(match[1])) fail("MISSING_VARIABLE_VALUE", 400);
    bytes +=
      encoder.encode(text.slice(last, match.index)).length +
      sizes.get(match[1])!;
    if (bytes > limit) fail("MODEL_CONTEXT_LIMIT", 400);
    last = match.index! + match[0].length;
  }
  bytes += encoder.encode(text.slice(last)).length;
  if (bytes > limit) fail("MODEL_CONTEXT_LIMIT", 400);
  return replaceVariables(text, variables);
}
export async function assembleComparison(
  cfg: PromptConfiguration,
  value: CompareInput,
  source: ComparisonSource,
): Promise<ComparisonSpec> {
  assertSnapshot(cfg);
  validateCompareInput(value);
  if (
    cfg.messageAssemblyVersion !== comparisonAssemblyVersion ||
    cfg.prompt.model.contextWindowTokens === undefined
  )
    fail("COMPARISON_PROFILE_NOT_CONFIGURED", 503);
  if (
    source.id !== value.sourceRunId ||
    !Number.isSafeInteger(source.revision) ||
    source.revision < 1 ||
    !["system", "user"].includes(source.mode) ||
    textIssue(source.originalPrompt, 20000) ||
    textIssue(source.optimizedPrompt, 20000)
  )
    fail("INVALID_COMPARISON_SOURCE", 400);
  const aNames = variableNames(source.originalPrompt).sort(),
    bNames = variableNames(source.optimizedPrompt).sort();
  if (canonical(aNames) !== canonical(bNames))
    fail("COMPARISON_VARIABLE_SET_MISMATCH", 400);
  const variables = copy(value.variables ?? {}),
    original = boundedExpansion(
      source.originalPrompt,
      variables,
      cfg.prompt.model.contextWindowTokens!,
    ),
    optimized = boundedExpansion(
      source.optimizedPrompt,
      variables,
      cfg.prompt.model.contextWindowTokens!,
    );
  if (!original.trim() || !optimized.trim()) fail("EMPTY_EXPANDED_PROMPT", 400);
  if (source.mode === "system" && !value.testInput.trim())
    fail("COMPARISON_CASE_REQUIRED", 400);
  const make = (text: string): Extract<PromptInput, { operation: "test" }> => ({
    operation: "test",
    literalMessages: true,
    systemPrompt: source.mode === "system" ? text : comparisonSystem,
    userPrompt:
      source.mode === "system"
        ? value.testInput
        : text + comparisonSeparator + JSON.stringify(value.testInput),
  });
  const A = make(original),
    B = make(optimized);
  const [pa, pb] = await Promise.all([
    prepareMessages(cfg, A),
    prepareMessages(cfg, B),
  ]);
  const expected = (p: typeof A) => [
    { role: "system", content: p.systemPrompt },
    { role: "user", content: p.userPrompt },
  ];
  if (
    canonical(asJson(pa.messages)) !== canonical(asJson(expected(A))) ||
    canonical(asJson(pb.messages)) !== canonical(asJson(expected(B)))
  )
    fail("COMPARISON_CORE_MESSAGE_MISMATCH");
  if (
    source.mode === "system"
      ? A.userPrompt !== B.userPrompt
      : A.systemPrompt !== B.systemPrompt
  )
    fail("COMPARISON_CONDITIONS_MISMATCH");
  return freeze({
    contract: comparisonAssemblyVersion,
    source: copy(source),
    testInput: value.testInput,
    variables,
    conditions: {
      engineBuild: cfg.engineBuild,
      adapterVersion: cfg.adapterVersion,
      modelConfigDigest: cfg.modelConfigDigest,
      messageAssemblyVersion: cfg.messageAssemblyVersion,
    },
    A,
    B,
    messagesDigest: { A: pa.messagesDigest, B: pb.messagesDigest },
  });
}
export function assertComparisonSpec(
  value: unknown,
  storedDigest: string,
): asserts value is ComparisonSpec {
  const s = value as ComparisonSpec;
  if (
    !s ||
    s.contract !== comparisonAssemblyVersion ||
    digest(asJson(s)) !== storedDigest
  )
    fail("STORED_COMPARISON_INTEGRITY");
}
export function comparisonRecord(
  runId: string,
  spec: ComparisonSpec,
  steps: {
    step: string;
    state: string;
    output: Json;
    output_digest: string | null;
  }[],
) {
  if (
    steps.length !== 2 ||
    steps[0].step !== "A" ||
    steps[1].step !== "B" ||
    steps.some(
      (s) =>
        s.state !== "succeeded" ||
        s.output === null ||
        digest(s.output) !== s.output_digest ||
        typeof (s.output as { text?: string }).text !== "string" ||
        !(s.output as { text: string }).text.trim(),
    )
  )
    fail("COMPARISON_RESULTS_INCOMPLETE");
  return {
    contract: comparisonAssemblyVersion,
    runId,
    sourceRunId: spec.source.id,
    conditionsDigest: digest(asJson(spec.conditions)),
    messagesDigest: spec.messagesDigest,
    outputs: steps.map((s) => ({
      step: s.step,
      outputDigest: s.output_digest,
    })),
    qualityAssessment: "NOT_ASSESSED",
  };
}
