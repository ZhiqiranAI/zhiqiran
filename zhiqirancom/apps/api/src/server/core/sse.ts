export interface SseEvent {
  event: string;
  data: unknown;
}

export function encodeSseEvent(input: SseEvent) {
  return `event: ${input.event}\ndata: ${JSON.stringify(input.data)}\n\n`;
}

export function createSseResponse(events: AsyncIterable<SseEvent>) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) {
          controller.enqueue(encoder.encode(encodeSseEvent(event)));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
