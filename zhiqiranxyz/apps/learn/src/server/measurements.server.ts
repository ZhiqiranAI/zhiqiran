export type CourseTiming = ReturnType<typeof courseTiming>;

export function courseTiming() {
  const start = performance.now();
  const phases = new Map<string, number>();
  return {
    async measure<T>(phase: string, work: () => Promise<T>): Promise<T> {
      const before = performance.now();
      try {
        return await work();
      } finally {
        phases.set(phase, (phases.get(phase) ?? 0) + performance.now() - before);
      }
    },
    header() {
      return [
        ["course-load", performance.now() - start] as const,
        ...phases,
      ].map(([name, ms]) => `${name};dur=${ms.toFixed(2)}`).join(", ");
    },
  };
}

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
    headers.append("Server-Timing", `learn-api;dur=${duration.toFixed(2)}`);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
