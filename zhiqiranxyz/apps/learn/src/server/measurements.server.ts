// A server-response measurement point, never a page-body/browser latency claim.
export function withServerTiming(
  handler: (request: Request) => Promise<Response>,
  now: () => number = () => performance.now(),
) {
  return async (request: Request) => {
    const start = now();
    const response = await handler(request);
    const duration = Math.max(0, now() - start);
    const headers = new Headers(response.headers);
    headers.set("Server-Timing", `learn-api;dur=${duration.toFixed(2)}`);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
