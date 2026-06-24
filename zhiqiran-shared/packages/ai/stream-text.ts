import { createStreamEvent, streamEvents, toAsyncIterable } from "./stream-utils";

export async function streamTextResponse(input: {
  chunks: Iterable<string> | AsyncIterable<string>;
  requestId?: string;
  format?: "ndjson" | "sse";
}) {
  const source = toAsyncIterable(input.chunks);

  async function* events() {
    yield createStreamEvent("start", {
      requestId: input.requestId,
      data: {
        kind: "text",
      },
    });

    for await (const chunk of source) {
      yield createStreamEvent("text-delta", {
        requestId: input.requestId,
        data: {
          delta: chunk,
        },
      });
    }

    yield createStreamEvent("end", {
      requestId: input.requestId,
      data: {
        kind: "text",
      },
    });
  }

  return streamEvents({
    events: events(),
    format: input.format,
  });
}
