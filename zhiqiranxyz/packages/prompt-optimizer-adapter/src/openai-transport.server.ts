import { fail } from "../../ai-execution/src/index";
import {
  validId,
  type EngineTransport,
  type TransportEvent,
} from "./contracts.server";
// Explicit server configuration only. No env discovery, SDK, probes, fallback model or retries.
export function createOpenAITransport(options: {
  provider: string;
  endpoint: string;
  credential: () => string;
  fetch?: typeof fetch;
  fixtureOrigin?: string;
}): EngineTransport {
  const endpoint = new URL(options.endpoint);
  const bailian = options.provider === "alibaba-bailian";
  const fixture =
    options.fixtureOrigin &&
    endpoint.origin === options.fixtureOrigin &&
    endpoint.protocol === "http:" &&
    endpoint.hostname === "127.0.0.1";
  if (
    !validId(options.provider) ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    (!fixture && endpoint.protocol !== "https:") ||
    (bailian &&
      (endpoint.protocol !== "https:" ||
        endpoint.port ||
        endpoint.pathname !== "/compatible-mode/v1/chat/completions" ||
        (endpoint.hostname !== "dashscope.aliyuncs.com" &&
          !endpoint.hostname.endsWith(".maas.aliyuncs.com"))))
  )
    fail("INVALID_PROVIDER_ENDPOINT", 503);
  return Object.freeze({
    provider: options.provider,
    safeIdempotency: false,
    sdkRetries: 0 as const,
    async *send(request, signal): AsyncGenerator<TransportEvent> {
      signal.throwIfAborted();
      const key = options.credential();
      if (typeof key !== "string" || !key || /[\r\n]/.test(key))
        fail("MODEL_CREDENTIAL_REQUIRED", 503);
      const pending = (options.fetch ?? fetch)(endpoint, {
        method: "POST",
        signal,
        redirect: "error",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + key,
        },
        body: JSON.stringify({
          model: request.model.modelId,
          messages: request.messages,
          temperature: request.model.temperature,
          max_completion_tokens: request.model.maxOutputTokens,
          ...(bailian ? { enable_thinking: false } : {}),
          stream: true,
          stream_options: { include_usage: true },
        }),
      });
      void pending.catch(() => {}); // Consumer cancellation can close the iterator before awaiting fetch.
      // One explicit fetch invocation; send intent, actual invocation and provider acceptance differ.
      yield { type: "sent", physicalAttempt: 1 };
      const response = await pending;
      const requestId = response.headers.get("x-request-id") ?? "";
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 429 && validId(requestId)) {
          yield { type: "not_accepted", temporary: true, requestId };
          return;
        }
        throw Error("PROVIDER_HTTP_UNCERTAIN");
      }
      if (
        !response.body ||
        !response.headers
          .get("content-type")
          ?.toLowerCase()
          .includes("text/event-stream")
      )
        throw Error("PROVIDER_STREAM_REQUIRED");
      const reader = response.body.getReader(),
        decoder = new TextDecoder();
      let buffer = "",
        bytes = 0,
        operationId = "",
        done = false;
      const frame = (raw: string): TransportEvent[] => {
        const data = raw
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart())
          .join("\n");
        if (!data) return [];
        if (data === "[DONE]") {
          done = true;
          return [{ type: "end", requestId, operationId }];
        }
        if (done) throw Error("PROVIDER_DATA_AFTER_END");
        const value = JSON.parse(data);
        if (value.id) {
          if (!validId(value.id) || (operationId && operationId !== value.id))
            throw Error("PROVIDER_OPERATION_CHANGED");
          operationId = value.id;
        }
        const events: TransportEvent[] = [];
        if (value.usage) {
          // Preserve numerical billing details; this profile prices plain input/output only.
          // Unknown/cached/audio/reasoning billing semantics need explicit I price verification.
          const details: Record<string, number> = {};
          let pricingUnverified = Object.keys(value.usage).some(
            (k) =>
              ![
                "prompt_tokens",
                "completion_tokens",
                "total_tokens",
                "prompt_tokens_details",
                "completion_tokens_details",
              ].includes(k),
          );
          for (const key of [
            "prompt_tokens_details",
            "completion_tokens_details",
          ]) {
            if (value.usage[key] !== undefined && value.usage[key] !== null) {
              if (
                typeof value.usage[key] !== "object" ||
                Array.isArray(value.usage[key])
              )
                pricingUnverified = true;
              else
                for (const [name, n] of Object.entries(value.usage[key])) {
                  if (
                    !/^[a-z_]{1,40}$/.test(name) ||
                    typeof n !== "number" ||
                    !Number.isSafeInteger(n) ||
                    n < 0
                  )
                    pricingUnverified = true;
                  else if (
                    bailian &&
                    key === "prompt_tokens_details" &&
                    name === "text_tokens" &&
                    n === value.usage.prompt_tokens
                  ) {
                    // Bailian repeats the input total here when all input is text.
                    continue;
                  } else {
                    details[key + "." + name] = n;
                    if (n !== 0) pricingUnverified = true;
                  }
                }
            }
          }
          events.push({
            type: "usage",
            usage: {
              inputTokens: value.usage.prompt_tokens,
              outputTokens: value.usage.completion_tokens,
              ...(value.usage.total_tokens !== undefined
                ? { totalTokens: value.usage.total_tokens }
                : {}),
              ...(Object.keys(details).length ? { details } : {}),
              ...(pricingUnverified ? { pricingUnverified: true } : {}),
            },
          });
        }
        if (!Array.isArray(value.choices) || value.choices.length > 1)
          throw Error("PROVIDER_CHOICES_INVALID");
        for (const choice of value.choices) {
          if (choice.index !== 0) throw Error("PROVIDER_CHOICE_INVALID");
          if (choice.delta?.tool_calls)
            throw Error("PROVIDER_TOOLS_UNSUPPORTED");
          if (
            choice.delta?.content !== undefined &&
            choice.delta.content !== null
          ) {
            if (typeof choice.delta.content !== "string")
              throw Error("PROVIDER_TEXT_INVALID");
            events.push({ type: "delta", text: choice.delta.content });
          }
          if (
            choice.finish_reason !== undefined &&
            choice.finish_reason !== null
          )
            events.push({ type: "finish", reason: choice.finish_reason });
        }
        return events;
      };
      try {
        while (true) {
          signal.throwIfAborted();
          const chunk = await reader.read();
          if (chunk.done) {
            buffer += decoder.decode();
            break;
          }
          bytes += chunk.value.byteLength;
          if (bytes > 2 * 1024 * 1024) throw Error("PROVIDER_STREAM_LIMIT");
          buffer += decoder.decode(chunk.value, { stream: true });
          buffer = buffer.replace(/\r\n/g, "\n");
          let index: number;
          while ((index = buffer.indexOf("\n\n")) >= 0) {
            const raw = buffer.slice(0, index);
            buffer = buffer.slice(index + 2);
            for (const event of frame(raw)) yield event;
          }
        }
        if (buffer.trim()) for (const event of frame(buffer)) yield event;
        if (!done) throw Error("PROVIDER_END_MISSING");
      } finally {
        void reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    },
  });
}
