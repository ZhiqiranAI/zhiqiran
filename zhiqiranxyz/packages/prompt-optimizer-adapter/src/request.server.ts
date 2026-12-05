import { comparisonAssemblyVersion } from "./comparison-contract";
import { messageBudget } from "./budget.server";
import { codePoints, validUnicode } from "./input-policy";
import { loadCore } from "./core.server.mjs";
import {
  assertSnapshot,
  assertTransport,
  asJson,
  copy,
  freeze,
  validId,
  validateInput,
  variableNames,
  replaceVariables,
  usageCost,
  type PromptInput,
  type PromptConfiguration,
  type EngineTransport,
  type TransportRequest,
  type TransportEvent,
  type Usage,
} from "./contracts.server";
import {
  fail,
  digest,
  canonical,
  type Report,
  type Json,
} from "../../ai-execution/src/index";
import type {
  ILLMService,
  IModelManager,
  ITemplateManager,
  IHistoryManager,
  Message,
  StreamHandlers,
} from "../releases/server.js";
export type AttemptContext = {
  attemptId: string;
  dispatchId: string;
  providerKey: string;
};
export type AttemptResult = {
  report: Report;
  messagesDigest: string;
  physicalAttemptEvents: number;
};
function readonlyPort<T>(methods: Record<string, unknown>): T {
  return new Proxy(methods, {
    get: (t, k) => {
      if (Object.hasOwn(t, k)) return t[k as string];
      return () => {
        throw Error("UNSUPPORTED_CORE_MANAGER_OPERATION");
      };
    },
  }) as T;
}
async function nextWithAbort<T>(
  next: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();
  let listener: () => void = () => {};
  const aborted = new Promise<never>((_, reject) => {
    listener = () => reject(Error("ENGINE_ABORTED"));
    signal.addEventListener("abort", listener, { once: true });
  });
  try {
    return await Promise.race([next(), aborted]);
  } finally {
    signal.removeEventListener("abort", listener);
  }
}
const preservePlaceholders =
  "Keep exactly the placeholders present in the original prompt input, with their spelling unchanged. Do not add placeholders or placeholder examples.";

function outboundMessages(
  messages: Message[],
  input: PromptInput,
  repairText?: string,
) {
  const outbound = copy(messages);
  if (input.operation !== "test")
    outbound.unshift({
      role: "system",
      content:
        'Return exactly one JSON object with a nonempty string field "prompt" and no other fields. Do not wrap JSON in Markdown. ' +
        preservePlaceholders,
    });
  if (repairText !== undefined) {
    if (input.operation === "test" || repairText.length > 100000)
      throw Error("REPAIR_NOT_ALLOWED");
    outbound.push(
      { role: "assistant", content: repairText },
      {
        role: "user",
        content:
          'Repair the JSON structure only. Return exactly {"prompt":"..."}, retaining the previous intended prompt. ' +
          preservePlaceholders,
      },
    );
  }
  return outbound;
}
function coreService(cfg: PromptConfiguration, llm: ILLMService) {
  const templates = cfg.prompt.templates;
  const core = loadCore(cfg.engineBuild);
  const service = new core.PromptService(
    readonlyPort<IModelManager>({
      getModel: async (key: string) =>
        key === cfg.prompt.model.modelId ? copy(cfg.prompt.model) : undefined,
    }),
    llm,
    readonlyPort<ITemplateManager>({
      getTemplate: async (id: string) => {
        const t = Object.values(templates).find((t) => t.id === id);
        if (!t) throw Error("FROZEN_TEMPLATE_NOT_FOUND");
        return copy(t);
      },
    }),
    readonlyPort<IHistoryManager>({}),
  );
  return service;
}
async function invoke(
  service: ReturnType<typeof coreService>,
  cfg: PromptConfiguration,
  input: PromptInput,
  callbacks: StreamHandlers,
) {
  if (input.operation === "optimize")
    await service.optimizePromptStream(
      {
        optimizationMode: input.mode,
        targetPrompt: input.prompt,
        modelKey: cfg.prompt.model.modelId,
        templateId:
          input.mode === "system"
            ? cfg.prompt.templates.system.id
            : cfg.prompt.templates.user.id,
        advancedContext: { variables: copy(input.variables ?? {}) },
      },
      callbacks,
    );
  else if (input.operation === "iterate")
    await service.iteratePromptStream(
      input.prompt,
      input.lastPrompt!,
      input.instruction!,
      cfg.prompt.model.modelId,
      callbacks,
      cfg.prompt.templates.iterate.id,
      { variables: copy(input.variables ?? {}) },
    );
  else if (input.operation === "test") {
    if (
      input.literalMessages &&
      cfg.messageAssemblyVersion !== comparisonAssemblyVersion
    )
      fail("LITERAL_MESSAGE_VERSION_MISMATCH");
    await service.testPromptStream(
      input.literalMessages
        ? input.systemPrompt
        : replaceVariables(input.systemPrompt, input.variables ?? {}),
      input.literalMessages
        ? input.userPrompt
        : replaceVariables(input.userPrompt, input.variables ?? {}),
      cfg.prompt.model.modelId,
      callbacks,
    );
  }
}
export async function prepareMessages(
  cfg: PromptConfiguration,
  input: PromptInput,
  repairText?: string,
) {
  assertSnapshot(cfg);
  validateInput(input);
  let messages: Message[] | undefined,
    error = false,
    calls = 0;
  const capture = async (
    m: Message[],
    _key: string,
    handlers: StreamHandlers,
  ) => {
    if (++calls !== 1) throw Error("EXTRA_CORE_INVOCATION");
    messages = outboundMessages(m, input, repairText);
    await handlers.onComplete({ content: "preview" });
  };
  const unavailable = async (): Promise<never> => {
    throw Error("UNSUPPORTED_PREVIEW");
  };
  const llm: ILLMService = {
    sendMessage: unavailable,
    sendMessageStructured: unavailable,
    sendMessageStream: capture,
    sendMessageStreamWithTools: unavailable,
    testConnection: unavailable,
    fetchModelList: unavailable,
  };
  await invoke(coreService(cfg, llm), cfg, input, {
    onToken: () => {},
    onComplete: () => {},
    onError: () => {
      error = true;
    },
  });
  if (error || !messages || calls !== 1)
    return fail("PROMPT_ASSEMBLY_FAILED", 400);
  return {
    messages,
    budget: messageBudget(messages, cfg.prompt.model),
    messagesDigest: digest(asJson(messages)),
  };
}
export function createRequestEngine(
  configuration: PromptConfiguration,
  transport: EngineTransport,
) {
  assertSnapshot(configuration);
  assertTransport(transport);
  const cfg = freeze(copy(configuration));
  if (
    cfg.provider !== transport.provider ||
    cfg.safeIdempotency !== transport.safeIdempotency
  )
    fail("TRANSPORT_SNAPSHOT_MISMATCH");
  return Object.freeze({
    snapshot: cfg,
    prepare: (input: PromptInput, repairText?: string) =>
      prepareMessages(cfg, input, repairText),
    async attempt(
      value: PromptInput,
      intent: AttemptContext,
      signal: AbortSignal,
      options: { repairText?: string; onToken?: (text: string) => void } = {},
    ): Promise<AttemptResult> {
      // Every invocation owns its managers, ILLM bridge, callbacks, buffers and AbortSignal.
      validateInput(value);
      const input = freeze(copy(value));
      if (cfg.prompt.model.contextWindowTokens !== undefined)
        await prepareMessages(cfg, input, options.repairText);
      let text = "",
        finishReason: string | undefined,
        usage: Usage | undefined,
        requestId: string | undefined,
        operationId: string | undefined;
      let ended = false,
        canceled = false,
        rejected = false,
        recoverable = false,
        temporary = false,
        physical = 0,
        invocations = 0,
        protocolError = false;
      let messagesDigest = "",
        coreError = false;
      const local = new AbortController(),
        combined = AbortSignal.any([signal, local.signal]);
      const bridgeStream = async (
        messages: Message[],
        modelKey: string,
        callbacks: StreamHandlers,
      ) => {
        if (++invocations !== 1 || modelKey !== cfg.prompt.model.modelId)
          throw Error("CORE_EXTRA_INVOCATION");
        const outbound = outboundMessages(messages, input, options.repairText);
        messageBudget(outbound, cfg.prompt.model);
        messagesDigest = digest(asJson(outbound));
        const request: TransportRequest = {
          ...intent,
          messages: outbound,
          model: copy(cfg.prompt.model),
        };
        const iterator = transport
          .send(request, combined)
          [Symbol.asyncIterator]();
        try {
          while (true) {
            const next = await nextWithAbort(() => iterator.next(), combined);
            if (next.done) break;
            const event: TransportEvent = next.value;
            if (ended || recoverable) throw Error("PROVIDER_EVENT_AFTER_END");
            if (event.type === "sent") {
              if (++physical !== 1 || event.physicalAttempt !== 1)
                throw Error("SDK_IMPLICIT_RETRY");
            } else {
              if (physical !== 1) throw Error("PROVIDER_SEND_EVIDENCE_MISSING");
              if (event.type === "delta") {
                if (
                  finishReason !== undefined ||
                  typeof event.text !== "string" ||
                  text.length + event.text.length > 100000
                )
                  throw Error("INVALID_PROVIDER_DELTA");
                text += event.text;
                options.onToken?.(event.text);
                callbacks.onToken(event.text);
              } else if (event.type === "finish") {
                if (
                  finishReason !== undefined ||
                  typeof event.reason !== "string" ||
                  event.reason.length > 80
                )
                  throw Error("INVALID_FINISH_EVIDENCE");
                finishReason = event.reason;
              } else if (event.type === "usage") {
                if (usage !== undefined)
                  throw Error("DUPLICATE_USAGE_EVIDENCE");
                if (JSON.stringify(event.usage).length > 4000)
                  throw Error("USAGE_EVIDENCE_LIMIT");
                usage = copy(event.usage);
              } else if (event.type === "end" || event.type === "canceled") {
                if (!validId(event.requestId) || !validId(event.operationId))
                  throw Error("INVALID_END_EVIDENCE");
                requestId = event.requestId;
                operationId = event.operationId;
                ended = true;
                canceled = event.type === "canceled";
              } else if (event.type === "recoverable_transport") {
                if (!transport.safeIdempotency || !validId(event.requestId))
                  throw Error("UNSAFE_TRANSPORT_RECOVERY");
                requestId = event.requestId;
                recoverable = true;
              } else if (event.type === "not_accepted") {
                if (
                  !validId(event.requestId) ||
                  text ||
                  finishReason !== undefined
                )
                  throw Error("INVALID_REJECTION_EVIDENCE");
                requestId = event.requestId;
                ended = true;
                rejected = true;
                temporary = event.temporary === true;
              } else throw Error("UNKNOWN_TRANSPORT_EVENT");
            }
          }
          if (
            !recoverable &&
            (!ended || (!rejected && !canceled && finishReason === undefined))
          )
            throw Error("MISSING_PROVIDER_TERMINATION");
          if (!recoverable && !rejected && !canceled)
            await callbacks.onComplete({
              content: text,
              metadata: { finishReason },
            });
        } catch {
          protocolError = true;
          local.abort();
          callbacks.onError(Error("ENGINE_TRANSPORT_UNCERTAIN"));
        } finally {
          if (iterator.return) void iterator.return().catch(() => {});
        }
      };
      const unsupported = async (): Promise<never> => {
        throw Error("UNSUPPORTED_CORE_LLM_OPERATION");
      };
      const llm: ILLMService = {
        sendMessage: unsupported,
        sendMessageStructured: unsupported,
        sendMessageStream: bridgeStream,
        sendMessageStreamWithTools: unsupported,
        testConnection: unsupported,
        fetchModelList: unsupported,
      };
      const service = coreService(cfg, llm);
      const callbacks: StreamHandlers = {
        signal: combined,
        onToken: () => {},
        onComplete: () => {},
        onError: () => {
          coreError = true;
        },
      };
      try {
        combined.throwIfAborted();
        await invoke(service, cfg, input, callbacks);
      } catch {
        coreError = true;
        if (!ended) protocolError = true;
      }
      const known = ended && !protocolError && physical === 1;
      const cost = known
        ? rejected
          ? 0
          : usageCost(usage, cfg.prompt.model)
        : null;
      let quality: Report["quality"] = "failed",
        output: Json = asJson({ text });
      if (known && !canceled && !rejected) {
        if (finishReason === "length") quality = "truncated";
        else if (finishReason !== "stop") quality = "failed";
        else if (!text.trim()) quality = "empty";
        else if (input.operation === "test")
          quality = coreError ? "failed" : "valid";
        else {
          try {
            const parsed = JSON.parse(text);
            if (
              !parsed ||
              typeof parsed !== "object" ||
              Array.isArray(parsed) ||
              Object.keys(parsed).join() !== "prompt" ||
              typeof parsed.prompt !== "string"
            )
              quality = "invalid_structure";
            else if (!validUnicode(parsed.prompt)) quality = "failed";
            else if (!parsed.prompt.trim()) quality = "empty";
            else if (codePoints(parsed.prompt) > 20000) quality = "truncated";
            else {
              const required = new Set(
                variableNames(
                  input.prompt +
                    (input.operation === "iterate" ? input.lastPrompt! : ""),
                ).map((n) => "{{" + n + "}}"),
              );
              let actual: string[];
              try {
                actual = variableNames(parsed.prompt).map(
                  (n) => "{{" + n + "}}",
                );
              } catch {
                actual = [];
                quality = "variables_missing";
              }
              if (
                [...required].some((n) => !actual.includes(n)) ||
                actual.some((n) => !required.has(n))
              )
                quality = "variables_missing";
              else if (quality !== "variables_missing") {
                quality = coreError ? "failed" : "valid";
                output = asJson({ text: parsed.prompt });
              }
            }
          } catch {
            quality = "invalid_structure";
          }
        }
      }
      const outputTruncated = canonical(output).length > 90000;
      if (outputTruncated) {
        quality = "truncated";
        output = { text: "" };
      }
      const evidence = asJson({
        requestId: requestId ?? null,
        operationId: operationId ?? null,
        finishReason: finishReason ?? null,
        usage: usage ?? null,
        usageUnknown: cost === null,
        physicalAttemptEvents: physical,
        providerEnded: known,
        cancellationConfirmed: known && canceled,
        abortRequested: signal.aborted,
        modelConfigDigest: cfg.modelConfigDigest,
        templateVersion: cfg.templateVersion,
        engineBuild: cfg.engineBuild,
        adapterVersion: cfg.adapterVersion,
        messageAssemblyVersion: cfg.messageAssemblyVersion,
        messagesDigest,
        outputTruncated,
      });
      const report: Report = {
        receiptId: "engine-" + intent.attemptId,
        completion: !known
          ? recoverable && !protocolError
            ? "transport_error"
            : "unknown"
          : rejected
            ? "not_accepted"
            : canceled
              ? "canceled"
              : "completed",
        cost,
        quality,
        output,
        ...(known && operationId ? { providerOperationId: operationId } : {}),
        ...(rejected ? { temporary } : {}),
        evidence,
      };
      return { report, messagesDigest, physicalAttemptEvents: physical };
    },
  });
}
