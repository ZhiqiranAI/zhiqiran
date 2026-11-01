import type { PromptReference } from "./asset-contract";
import { digest, fail, type Json } from "../../ai-execution/src/index";
import { comparisonAssemblyVersion } from "./comparison-contract";
import { codePoints, validUnicode } from "./input-policy";
import { engineBuild, resolveEngine } from "./core.server.mjs";
import type { Template, Message } from "../releases/server.js";
export const adapterVersion = "prompt-adapter-v1";
export type ModelSnapshot = {
  provider: string;
  modelId: string;
  maxOutputTokens: number;
  temperature: number;
  contextWindowTokens?: number;
  tokenBudgetVersion?: "utf8-bytes-v1";
  price: {
    version: string;
    inputMicrosPerMillion: number;
    outputMicrosPerMillion: number;
  };
};
export type Templates = { system: Template; user: Template; iterate: Template };
export type PromptConfiguration = {
  engineBuild: string;
  adapterVersion: string;
  upstreamCommit: string;
  templateVersion: string;
  modelConfigDigest: string;
  messageAssemblyVersion: string;
  schemaVersion: string;
  provider: string;
  safeIdempotency: boolean;
  priceVersion: string;
  maxCost: number;
  prompt: { model: ModelSnapshot; templates: Templates };
};
export type PromptInput =
  | {
      operation: "optimize" | "iterate";
      mode: "system" | "user";
      prompt: string;
      lastPrompt?: string;
      sourceRunId?: string;
      assetRef?: PromptReference;
      instruction?: string;
      variables?: Record<string, string>;
    }
  | {
      operation: "test";
      literalMessages?: true;
      systemPrompt: string;
      userPrompt: string;
      variables?: Record<string, string>;
    };
export type Usage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens?: number;
  details?: Record<string, number>;
  pricingUnverified?: boolean;
};
export type TransportEvent =
  | { type: "sent"; physicalAttempt: 1 }
  | { type: "delta"; text: string }
  | { type: "finish"; reason: string }
  | { type: "usage"; usage: Usage }
  | { type: "end"; requestId: string; operationId: string }
  | { type: "not_accepted"; temporary: boolean; requestId: string }
  | { type: "canceled"; requestId: string; operationId: string }
  | { type: "recoverable_transport"; requestId: string };
export type TransportRequest = {
  messages: Message[];
  model: ModelSnapshot;
  providerKey: string;
  attemptId: string;
  dispatchId: string;
};
export type EngineTransport = {
  provider: string;
  safeIdempotency: boolean;
  sdkRetries: 0;
  send: (
    request: TransportRequest,
    signal: AbortSignal,
  ) => AsyncIterable<TransportEvent>;
};
export function freeze<T>(v: T): T {
  if (v && typeof v === "object") {
    for (const child of Object.values(v)) freeze(child);
    Object.freeze(v);
  }
  return v;
}
export const asJson = (v: unknown) => JSON.parse(JSON.stringify(v)) as Json;
export const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export const validId = (s: unknown): s is string =>
  typeof s === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119}$/.test(s);
export function assertTransport(t: EngineTransport) {
  if (
    !t ||
    t.sdkRetries !== 0 ||
    !validId(t.provider) ||
    typeof t.safeIdempotency !== "boolean" ||
    typeof t.send !== "function"
  )
    fail("UNSAFE_ENGINE_TRANSPORT", 503);
}
export function configuration(
  model: ModelSnapshot,
  templates: Templates,
  maxCost: number,
  safeIdempotency = false,
  buildId = engineBuild.buildId,
  messageAssemblyVersion = "prompt-core-stream-v1",
): PromptConfiguration {
  const selected = resolveEngine(buildId);
  const cfg = {
    engineBuild: selected.buildId,
    adapterVersion: selected.controlledOnly
      ? "prompt-adapter-v2-controlled"
      : adapterVersion,
    upstreamCommit: selected.upstreamSha,
    templateVersion: digest(asJson(templates)),
    modelConfigDigest: digest(asJson(model)),
    messageAssemblyVersion,
    schemaVersion: "prompt-result-v1",
    provider: model.provider,
    safeIdempotency,
    priceVersion: model.price.version,
    maxCost,
    prompt: { model: copy(model), templates: copy(templates) },
  };
  assertSnapshot(cfg);
  return freeze(cfg);
}
export function assertSnapshot(cfg: PromptConfiguration) {
  const selected = (() => {
    try {
      return resolveEngine(cfg?.engineBuild);
    } catch {
      return fail("ENGINE_SNAPSHOT_MISMATCH");
    }
  })();
  if (
    !cfg ||
    cfg.engineBuild !== selected.buildId ||
    cfg.upstreamCommit !== selected.upstreamSha ||
    cfg.adapterVersion !==
      (selected.controlledOnly
        ? "prompt-adapter-v2-controlled"
        : adapterVersion) ||
    cfg.schemaVersion !== "prompt-result-v1" ||
    !["prompt-core-stream-v1", comparisonAssemblyVersion].includes(
      cfg.messageAssemblyVersion,
    ) ||
    !cfg.prompt ||
    Object.keys(cfg).some(
      (k) =>
        ![
          "engineBuild",
          "adapterVersion",
          "upstreamCommit",
          "templateVersion",
          "modelConfigDigest",
          "messageAssemblyVersion",
          "schemaVersion",
          "provider",
          "safeIdempotency",
          "priceVersion",
          "maxCost",
          "prompt",
        ].includes(k),
    ) ||
    Object.keys(cfg.prompt).sort().join() !== "model,templates"
  )
    fail("ENGINE_SNAPSHOT_MISMATCH");
  const { model: m, templates: t } = cfg.prompt;
  if (
    !m ||
    !t ||
    Object.keys(m).some(
      (k) =>
        ![
          "provider",
          "modelId",
          "maxOutputTokens",
          "temperature",
          "contextWindowTokens",
          "tokenBudgetVersion",
          "price",
        ].includes(k),
    ) ||
    Object.keys(t).sort().join() !== "iterate,system,user" ||
    new Set([t.system?.id, t.user?.id, t.iterate?.id]).size !== 3 ||
    (cfg.messageAssemblyVersion === comparisonAssemblyVersion &&
      (m.contextWindowTokens === undefined ||
        m.tokenBudgetVersion !== "utf8-bytes-v1")) ||
    !validId(m.provider) ||
    !validId(m.modelId) ||
    !Number.isSafeInteger(m.maxOutputTokens) ||
    m.maxOutputTokens < 1 ||
    m.maxOutputTokens > 32768 ||
    ((m.contextWindowTokens !== undefined ||
      m.tokenBudgetVersion !== undefined) &&
      (!Number.isSafeInteger(m.contextWindowTokens) ||
        m.contextWindowTokens! < m.maxOutputTokens + 512 ||
        m.contextWindowTokens! > 2000000 ||
        m.tokenBudgetVersion !== "utf8-bytes-v1")) ||
    !Number.isFinite(m.temperature) ||
    m.temperature < 0 ||
    m.temperature > 2 ||
    !m.price ||
    Object.keys(m.price).some(
      (k) =>
        ![
          "version",
          "inputMicrosPerMillion",
          "outputMicrosPerMillion",
        ].includes(k),
    ) ||
    !validId(m.price.version) ||
    ![m.price.inputMicrosPerMillion, m.price.outputMicrosPerMillion].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9,
    ) ||
    cfg.provider !== m.provider ||
    cfg.priceVersion !== m.price.version ||
    typeof cfg.safeIdempotency !== "boolean" ||
    !Number.isSafeInteger(cfg.maxCost) ||
    cfg.maxCost < 1 ||
    cfg.maxCost > 1e12 ||
    digest(asJson(m)) !== cfg.modelConfigDigest ||
    digest(asJson(t)) !== cfg.templateVersion
  )
    fail("MODEL_TEMPLATE_SNAPSHOT_INVALID");
  for (const template of [t.system, t.user, t.iterate])
    if (
      !template ||
      !validId(template.id) ||
      !Array.isArray(template.content) ||
      !template.content.length ||
      template.content.length > 10 ||
      template.content.some(
        (x) =>
          !["system", "user", "assistant"].includes(x.role) ||
          typeof x.content !== "string" ||
          !x.content.trim() ||
          x.content.length > 16000,
      )
    )
      fail("INVALID_FROZEN_TEMPLATE");
  if (JSON.stringify(cfg).length > 16000) fail("ENGINE_SNAPSHOT_TOO_LARGE");
}
export function variableNames(text: string) {
  const names = [...text.matchAll(/\{\{([^{}]*)\}\}/g)].map((m) => m[1]);
  if (
    names.some((n) => !n.trim() || /[\r\n]/.test(n)) ||
    /\{\{|\}\}/.test(text.replace(/\{\{[^{}]*\}\}/g, ""))
  )
    fail("INVALID_VARIABLE", 400);
  if (new Set(names).size > 20) fail("VARIABLE_LIMIT", 400);
  return [...new Set(names)];
}
export function replaceVariables(
  text: string,
  variables: Record<string, string>,
) {
  const names = variableNames(text);
  for (const n of names)
    if (!Object.hasOwn(variables, n)) fail("MISSING_VARIABLE_VALUE", 400);
  return text.replace(/\{\{([^{}]*)\}\}/g, (_, n: string) => variables[n]);
}
export function validateInput(input: PromptInput) {
  if (!input || !["optimize", "iterate", "test"].includes(input.operation))
    fail("INVALID_PROMPT_OPERATION", 400);
  const v = input.variables ?? {};
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    Object.keys(v).length > 20 ||
    Object.entries(v).some(
      ([k, x]) =>
        !k.trim() ||
        /[{}\r\n]/.test(k) ||
        typeof x !== "string" ||
        !validUnicode(x) ||
        !validUnicode(k),
    ) ||
    Object.values(v).reduce((n, s) => n + codePoints(s), 0) > 20000
  )
    fail("INVALID_VARIABLES", 400);
  const text = (x: unknown, max: number, nonempty = true) => {
    if (
      typeof x !== "string" ||
      !validUnicode(x) ||
      codePoints(x) > max ||
      (nonempty && !x.trim())
    )
      fail("INVALID_PROMPT_INPUT", 400);
  };
  if (input.operation === "test") {
    if (
      Object.keys(input).some(
        (k) =>
          ![
            "operation",
            "systemPrompt",
            "userPrompt",
            "variables",
            "literalMessages",
          ].includes(k),
      )
    )
      fail("INVALID_PROMPT_INPUT", 400);
    if (input.literalMessages !== undefined) {
      if (input.literalMessages !== true || Object.keys(v).length)
        fail("INVALID_LITERAL_MESSAGES", 400);
      text(input.systemPrompt, 2000000);
      text(input.userPrompt, 2000000);
      return;
    }
    text(input.systemPrompt, 20000, false);
    text(input.userPrompt, 8000);
    replaceVariables(input.systemPrompt, v);
    replaceVariables(input.userPrompt, v);
  } else {
    if (
      Object.keys(input).some(
        (k) =>
          ![
            "operation",
            "mode",
            "prompt",
            "lastPrompt",
            "sourceRunId",
            "assetRef",
            "instruction",
            "variables",
          ].includes(k),
      ) ||
      !["system", "user"].includes(input.mode)
    )
      fail("INVALID_PROMPT_INPUT", 400);
    if (
      input.sourceRunId !== undefined &&
      (input.operation !== "iterate" || !validId(input.sourceRunId))
    )
      fail("INVALID_PROMPT_INPUT", 400);
    if (
      input.assetRef &&
      (!validId(input.assetRef.assetId) ||
        !validId(input.assetRef.versionId) ||
        input.assetRef.kind !== "prompt-version" ||
        !Number.isSafeInteger(input.assetRef.resourceRevision) ||
        !/^[a-f0-9]{64}$/.test(input.assetRef.contentDigest))
    )
      fail("INVALID_PROMPT_REFERENCE", 400);
    text(input.prompt, 20000);
    variableNames(input.prompt);
    if (input.operation === "iterate") {
      text(input.lastPrompt, 20000);
      text(input.instruction, 4000);
      variableNames(input.prompt + input.lastPrompt!);
    }
  }
}
export function usageCost(
  usage: Usage | undefined,
  model: ModelSnapshot,
): number | null {
  if (
    !usage ||
    usage.pricingUnverified === true ||
    (usage.details &&
      Object.values(usage.details).some(
        (n) => !Number.isSafeInteger(n) || n !== 0,
      )) ||
    ![usage.inputTokens, usage.outputTokens].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9,
    ) ||
    (usage.totalTokens !== undefined &&
      usage.totalTokens !== usage.inputTokens + usage.outputTokens)
  )
    return null;
  const cost =
    (BigInt(usage.inputTokens) * BigInt(model.price.inputMicrosPerMillion) +
      BigInt(usage.outputTokens) * BigInt(model.price.outputMicrosPerMillion) +
      999999n) /
    1000000n;
  return cost <= 1000000000000n ? Number(cost) : null;
}
