import { SkillRuntimeError } from "./errors";
import type {
  SkillMessage,
  SkillProviderAdapter,
  SkillProviderCallInput,
  SkillTextResult,
  SkillUsage,
} from "./types";

function ensureTrailingSlash(url: string) {
  return url.endsWith("/") ? url : `${url}/`;
}

function withTimeoutSignal(input: {
  signal?: AbortSignal;
  timeoutMs?: number;
}): {
  signal?: AbortSignal;
  cleanup: () => void;
} {
  if (!input.timeoutMs || input.timeoutMs <= 0) {
    return {
      signal: input.signal,
      cleanup: () => {},
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(
      new Error(`模型请求超时，超过 ${input.timeoutMs}ms 仍未完成。`),
    );
  }, input.timeoutMs);

  const abortInputSignal = () => {
    controller.abort(input.signal?.reason);
  };

  input.signal?.addEventListener("abort", abortInputSignal, { once: true });

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeoutId);
      input.signal?.removeEventListener("abort", abortInputSignal);
    },
  };
}

interface ServerSentEvent {
  event?: string;
  data: string;
}

async function* parseSseEvents(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });

    while (true) {
      const separatorIndex = buffer.indexOf("\n\n");
      if (separatorIndex === -1) {
        break;
      }

      const rawEvent = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);

      const lines = rawEvent
        .split(/\r?\n/u)
        .map((line) => line.trimEnd())
        .filter(Boolean);

      let eventName: string | undefined;
      const dataLines: string[] = [];

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventName = line.slice("event:".length).trim();
          continue;
        }

        if (line.startsWith("data:")) {
          dataLines.push(line.slice("data:".length).trim());
        }
      }

      if (dataLines.length > 0) {
        yield {
          event: eventName,
          data: dataLines.join("\n"),
        } satisfies ServerSentEvent;
      }
    }
  }

  const rest = buffer.trim();
  if (!rest) {
    return;
  }

  const dataLines = rest
    .split(/\r?\n/u)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trim());

  if (dataLines.length > 0) {
    yield {
      data: dataLines.join("\n"),
    } satisfies ServerSentEvent;
  }
}

function normalizeMessageContent(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }

        if (
          part &&
          typeof part === "object" &&
          "text" in part &&
          typeof part.text === "string"
        ) {
          return part.text;
        }

        return "";
      })
      .join("");
  }

  return "";
}

function normalizeOpenAiUsage(usage: unknown): SkillUsage | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }

  const inputTokens =
    "prompt_tokens" in usage && typeof usage.prompt_tokens === "number"
      ? usage.prompt_tokens
      : undefined;
  const outputTokens =
    "completion_tokens" in usage && typeof usage.completion_tokens === "number"
      ? usage.completion_tokens
      : undefined;
  const totalTokens =
    "total_tokens" in usage && typeof usage.total_tokens === "number"
      ? usage.total_tokens
      : undefined;

  return {
    inputTokens,
    outputTokens,
    totalTokens,
  };
}

function normalizeClaudeUsage(usage: unknown): SkillUsage | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }

  const inputTokens =
    "input_tokens" in usage && typeof usage.input_tokens === "number"
      ? usage.input_tokens
      : undefined;
  const outputTokens =
    "output_tokens" in usage && typeof usage.output_tokens === "number"
      ? usage.output_tokens
      : undefined;

  return {
    inputTokens,
    outputTokens,
    totalTokens:
      typeof inputTokens === "number" && typeof outputTokens === "number"
        ? inputTokens + outputTokens
        : undefined,
  };
}

function buildOpenAiHeaders(input: SkillProviderCallInput) {
  return {
    "content-type": "application/json",
    authorization: `Bearer ${input.model.apiKey}`,
    ...(input.model.headers ?? {}),
  };
}

function buildClaudeHeaders(input: SkillProviderCallInput) {
  return {
    "content-type": "application/json",
    "x-api-key": input.model.apiKey,
    "anthropic-version": "2023-06-01",
    ...(input.model.headers ?? {}),
  };
}

function toClaudeRequestMessages(messages: SkillMessage[]) {
  const systemParts = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content);
  const conversation = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content,
    }));

  return {
    system: systemParts.length > 0 ? systemParts.join("\n\n") : undefined,
    messages: conversation,
  };
}

function createProviderError(input: {
  provider: "openai" | "claude";
  model: string;
  message: string;
  payload?: string;
}) {
  return new SkillRuntimeError({
    code: "SKILL_PROVIDER_REQUEST_FAILED",
    message: input.message,
    details: {
      provider: input.provider,
      model: input.model,
      payload: input.payload,
    },
  });
}

export function createOpenAiSkillProviderAdapter(fetchImpl: typeof fetch = fetch) {
  const adapter: SkillProviderAdapter = {
    kind: "openai",
    async invokeText(input, _context) {
      const { signal, cleanup } = withTimeoutSignal({
        signal: input.signal,
        timeoutMs: input.model.timeoutMs,
      });

      try {
        const response = await fetchImpl(
          new URL("chat/completions", ensureTrailingSlash(input.model.baseUrl)),
          {
            method: "POST",
            headers: buildOpenAiHeaders(input),
            body: JSON.stringify({
              model: input.model.model,
              messages: input.messages,
              max_tokens: input.maxTokens ?? input.model.maxTokens,
              temperature: input.temperature ?? input.model.temperature,
              stream: false,
            }),
            signal,
          },
        );

        if (!response.ok) {
          const payload = await response.text().catch(() => "");
          throw createProviderError({
            provider: "openai",
            model: input.model.model,
            message: payload || "OpenAI 请求失败。",
            payload,
          });
        }

        const payload = await response.json();
        const choice = Array.isArray(payload.choices) ? payload.choices[0] : undefined;
        const text = normalizeMessageContent(choice?.message?.content);

        return {
          provider: "openai",
          providerName: input.model.providerName ?? "openai",
          model: input.model.model,
          text,
          finishReason:
            typeof choice?.finish_reason === "string" ? choice.finish_reason : undefined,
          usage: normalizeOpenAiUsage(payload.usage),
          raw: payload,
        } satisfies SkillTextResult;
      } finally {
        cleanup();
      }
    },
    async *streamText(input, _context) {
      const { signal, cleanup } = withTimeoutSignal({
        signal: input.signal,
        timeoutMs: input.model.timeoutMs,
      });

      try {
        const response = await fetchImpl(
          new URL("chat/completions", ensureTrailingSlash(input.model.baseUrl)),
          {
            method: "POST",
            headers: buildOpenAiHeaders(input),
            body: JSON.stringify({
              model: input.model.model,
              messages: input.messages,
              max_tokens: input.maxTokens ?? input.model.maxTokens,
              temperature: input.temperature ?? input.model.temperature,
              stream: true,
            }),
            signal,
          },
        );

        if (!response.ok) {
          const payload = await response.text().catch(() => "");
          throw createProviderError({
            provider: "openai",
            model: input.model.model,
            message: payload || "OpenAI 流式请求失败。",
            payload,
          });
        }

        if (!response.body) {
          throw createProviderError({
            provider: "openai",
            model: input.model.model,
            message: "OpenAI 流式响应缺少可读数据流。",
          });
        }

        for await (const event of parseSseEvents(response.body)) {
          if (event.data === "[DONE]") {
            return;
          }

          const payload = JSON.parse(event.data) as {
            choices?: Array<{
              delta?: {
                content?: unknown;
              };
            }>;
          };
          const delta = normalizeMessageContent(payload.choices?.[0]?.delta?.content);

          if (delta) {
            yield delta;
          }
        }
      } finally {
        cleanup();
      }
    },
  };

  return adapter;
}

export function createClaudeSkillProviderAdapter(fetchImpl: typeof fetch = fetch) {
  const adapter: SkillProviderAdapter = {
    kind: "claude",
    async invokeText(input, _context) {
      const { signal, cleanup } = withTimeoutSignal({
        signal: input.signal,
        timeoutMs: input.model.timeoutMs,
      });

      try {
        const normalized = toClaudeRequestMessages(input.messages);
        const response = await fetchImpl(
          new URL("messages", ensureTrailingSlash(input.model.baseUrl)),
          {
            method: "POST",
            headers: buildClaudeHeaders(input),
            body: JSON.stringify({
              model: input.model.model,
              system: normalized.system,
              messages: normalized.messages,
              max_tokens: input.maxTokens ?? input.model.maxTokens ?? 1024,
              temperature: input.temperature ?? input.model.temperature,
              stream: false,
            }),
            signal,
          },
        );

        if (!response.ok) {
          const payload = await response.text().catch(() => "");
          throw createProviderError({
            provider: "claude",
            model: input.model.model,
            message: payload || "Claude 请求失败。",
            payload,
          });
        }

        const payload = await response.json();
        const text = Array.isArray(payload.content)
          ? payload.content
              .map((part: { type?: string; text?: string }) =>
                part?.type === "text" ? (part.text ?? "") : "",
              )
              .join("")
          : "";

        return {
          provider: "claude",
          providerName: input.model.providerName ?? "claude",
          model: input.model.model,
          text,
          finishReason:
            typeof payload.stop_reason === "string" ? payload.stop_reason : undefined,
          usage: normalizeClaudeUsage(payload.usage),
          raw: payload,
        } satisfies SkillTextResult;
      } finally {
        cleanup();
      }
    },
    async *streamText(input, _context) {
      const { signal, cleanup } = withTimeoutSignal({
        signal: input.signal,
        timeoutMs: input.model.timeoutMs,
      });

      try {
        const normalized = toClaudeRequestMessages(input.messages);
        const response = await fetchImpl(
          new URL("messages", ensureTrailingSlash(input.model.baseUrl)),
          {
            method: "POST",
            headers: buildClaudeHeaders(input),
            body: JSON.stringify({
              model: input.model.model,
              system: normalized.system,
              messages: normalized.messages,
              max_tokens: input.maxTokens ?? input.model.maxTokens ?? 1024,
              temperature: input.temperature ?? input.model.temperature,
              stream: true,
            }),
            signal,
          },
        );

        if (!response.ok) {
          const payload = await response.text().catch(() => "");
          throw createProviderError({
            provider: "claude",
            model: input.model.model,
            message: payload || "Claude 流式请求失败。",
            payload,
          });
        }

        if (!response.body) {
          throw createProviderError({
            provider: "claude",
            model: input.model.model,
            message: "Claude 流式响应缺少可读数据流。",
          });
        }

        for await (const event of parseSseEvents(response.body)) {
          if (event.data === "[DONE]") {
            return;
          }

          const payload = JSON.parse(event.data) as {
            delta?: {
              text?: string;
            };
          };

          if (event.event === "content_block_delta" && payload.delta?.text) {
            yield payload.delta.text;
          }
        }
      } finally {
        cleanup();
      }
    },
  };

  return adapter;
}

export function createDefaultSkillProviderAdapters(fetchImpl: typeof fetch = fetch) {
  return {
    openai: createOpenAiSkillProviderAdapter(fetchImpl),
    claude: createClaudeSkillProviderAdapter(fetchImpl),
  } satisfies Record<"openai" | "claude", SkillProviderAdapter>;
}
