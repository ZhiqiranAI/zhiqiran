import { fail } from "@zhiqiranxyz/ai-execution";
import type { ToolPersistence } from "./persistence.server";
export function eventCursor(request: Request) {
  const url = new URL(request.url),
    value =
      request.headers.get("last-event-id") ??
      url.searchParams.get("after") ??
      "0";
  if (!/^(0|[1-9][0-9]{0,9})$/.test(value) || Number(value) > 2147483647)
    fail("INVALID_EVENT_CURSOR", 400);
  return Number(value);
}
export async function waitForPoll(signal: AbortSignal) {
  if (signal.aborted) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, 1000);
    signal.addEventListener("abort", done, { once: true });
  });
}
export async function eventResponse(
  request: Request,
  owner: string,
  tool: string,
  id: string,
  runs: ToolPersistence["runs"],
  current: () => Promise<{ userId: string; sessionId: string }>,
  wait = waitForPoll,
) {
  let cursor = eventCursor(request),
    completeSent = false;
  const initial = await current();
  if (initial.userId !== owner) fail("AUTH_REQUIRED", 401);
  const first = await runs.events(owner, tool, id, cursor),
    guard = first.guard,
    stop = new AbortController(),
    signal = AbortSignal.any([request.signal, stop.signal]),
    encode = new TextEncoder();
  async function poll() {
    const p = await current();
    if (p.userId !== initial.userId || p.sessionId !== initial.sessionId)
      fail("STREAM_ACCESS_CHANGED", 403);
    return runs.events(owner, tool, id, cursor, guard);
  }
  const body = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        if (signal.aborted) {
          controller.close();
          return;
        }
        try {
          let batch = await poll();
          if (!batch.events.length && (!batch.terminal || completeSent)) {
            await wait(signal);
            if (signal.aborted) {
              controller.close();
              return;
            }
            batch = await poll();
          }
          if (batch.events.length) {
            const e = batch.events[0];
            cursor = e.seq;
            controller.enqueue(
              encode.encode(
                `id: ${e.seq}\nevent: run\ndata: ${JSON.stringify(e)}\n\n`,
              ),
            );
          } else if (batch.terminal && !completeSent) {
            completeSent = true;
            controller.enqueue(
              encode.encode('event: complete\ndata: {"terminal":true}\n\n'),
            );
          } else controller.enqueue(encode.encode(": heartbeat\n\n"));
        } catch {
          if (!signal.aborted)
            controller.enqueue(
              encode.encode(
                'event: access_changed\ndata: {"code":"ACCESS_CHANGED"}\n\n',
              ),
            );
          controller.close();
          stop.abort();
        }
      },
      cancel() {
        stop.abort();
      },
    },
    { highWaterMark: 0 },
  );
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
      "X-Accel-Buffering": "no",
    },
  });
}
