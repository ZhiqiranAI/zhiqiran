type StreamEventType = "start" | "text-delta" | "object" | "error" | "end";

interface StreamEvent<T = unknown> {
  type: StreamEventType;
  requestId?: string;
  timestamp: string;
  data?: T;
  error?: {
    message: string;
  };
}

function createStreamEvent<T>(
  type: StreamEventType,
  input: {
    requestId?: string;
    data?: T;
    error?: unknown;
  } = {},
): StreamEvent<T> {
  return {
    type,
    requestId: input.requestId,
    timestamp: new Date().toISOString(),
    data: input.data,
    error:
      type === "error"
        ? {
            message:
              input.error instanceof Error
                ? input.error.message
                : String(input.error ?? "未知流式异常"),
          }
        : undefined,
  };
}

function toAsyncIterable<T>(items: Iterable<T> | AsyncIterable<T>) {
  if (Symbol.asyncIterator in items) {
    return items as AsyncIterable<T>;
  }

  const iterable = items as Iterable<T>;
  return {
    async *[Symbol.asyncIterator]() {
      for (const item of iterable) {
        yield item;
      }
    },
  } satisfies AsyncIterable<T>;
}

function encodeSseEvent(event: StreamEvent) {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function streamEvents(input: {
  events: Iterable<StreamEvent> | AsyncIterable<StreamEvent>;
  format?: "ndjson" | "sse";
}) {
  const encoder = new TextEncoder();
  const source = toAsyncIterable(input.events);
  const format = input.format ?? "ndjson";

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for await (const event of source) {
        const payload =
          format === "sse"
            ? encodeSseEvent(event)
            : `${JSON.stringify(event)}\n`;
        controller.enqueue(encoder.encode(payload));
      }
      controller.close();
    },
  });
}

export { createStreamEvent, toAsyncIterable };
