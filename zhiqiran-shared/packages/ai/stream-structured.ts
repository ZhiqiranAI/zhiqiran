import { createStreamEvent, streamEvents, toAsyncIterable } from "./stream-utils";

export async function streamStructuredResponse<T>(input: {
  items: Iterable<T> | AsyncIterable<T>;
  requestId?: string;
  format?: "ndjson" | "sse";
}) {
  const source = toAsyncIterable(input.items);

  async function* events() {
    yield createStreamEvent("start", {
      requestId: input.requestId,
      data: {
        kind: "structured",
      },
    });

    for await (const item of source) {
      yield createStreamEvent("object", {
        requestId: input.requestId,
        data: item,
      });
    }

    yield createStreamEvent("end", {
      requestId: input.requestId,
      data: {
        kind: "structured",
      },
    });
  }

  return streamEvents({
    events: events(),
    format: input.format,
  });
}
