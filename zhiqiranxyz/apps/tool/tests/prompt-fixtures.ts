import type { Template } from "../../../packages/prompt-optimizer-adapter/releases/server.js";
import {
  configuration,
  type EngineTransport,
  type TransportEvent,
  type TransportRequest,
  type PromptInput,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
export const templates = {
  system: {
    id: "system-v1",
    name: "system",
    content: [
      { role: "system", content: "SYSTEM-TEMPLATE" },
      { role: "user", content: "{{{originalPrompt}}}" },
    ],
    metadata: { version: "1", lastModified: 0, templateType: "optimize" },
  } as Template,
  user: {
    id: "user-v1",
    name: "user",
    content: [
      { role: "system", content: "USER-TEMPLATE" },
      { role: "user", content: "{{{originalPrompt}}}" },
    ],
    metadata: { version: "1", lastModified: 0, templateType: "userOptimize" },
  } as Template,
  iterate: {
    id: "iterate-v1",
    name: "iterate",
    content: [
      { role: "system", content: "ITERATE-TEMPLATE" },
      {
        role: "user",
        content: "{{{lastOptimizedPrompt}}}\n{{{iterateInput}}}",
      },
    ],
    metadata: { version: "1", lastModified: 0, templateType: "iterate" },
  } as Template,
};
export const model = {
  provider: "fixture-provider",
  modelId: "fixture-f1002",
  maxOutputTokens: 2048,
  temperature: 0.2,
  price: {
    version: "fixture-price-v1",
    inputMicrosPerMillion: 1000000,
    outputMicrosPerMillion: 2000000,
  },
};
export const cfg = (safe = false) => configuration(model, templates, 100, safe);
export const prompt = {
  operation: "optimize",
  mode: "system",
  prompt: "请说明任务",
} satisfies PromptInput;
export function events(
  text = '{"prompt":"受控改写"}',
  options: { reason?: string; usage?: boolean; end?: boolean } = {},
): TransportEvent[] {
  return [
    { type: "sent", physicalAttempt: 1 },
    { type: "delta", text },
    { type: "finish", reason: options.reason ?? "stop" },
    ...(options.usage === false
      ? []
      : [
          {
            type: "usage",
            usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
          } as TransportEvent,
        ]),
    ...(options.end === false
      ? []
      : [
          {
            type: "end",
            requestId: "request-fixture",
            operationId: "operation-fixture",
          } as TransportEvent,
        ]),
  ];
}
export function scripted(
  sequences: TransportEvent[][],
  safe = false,
  onSend?: (r: TransportRequest, signal: AbortSignal) => Promise<void>,
) {
  const calls: TransportRequest[] = [];
  const transport: EngineTransport = {
    provider: model.provider,
    safeIdempotency: safe,
    sdkRetries: 0,
    async *send(request, signal) {
      const index = calls.length;
      calls.push(structuredClone(request));
      await onSend?.(request, signal);
      for (const item of sequences[index] ?? events()) {
        const e = structuredClone(item);
        if ("operationId" in e && e.operationId === "operation-fixture")
          e.operationId = "operation-" + request.dispatchId;
        if ("requestId" in e && e.requestId === "request-fixture")
          e.requestId = "request-" + request.attemptId;
        yield e;
      }
    },
  };
  return { transport, calls };
}
