import { createRequestId } from "@zhiqiran/utils/request-id";

export interface PlatformTraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  requestId?: string;
}

export function createTraceContext(input: {
  requestId?: string;
  traceId?: string;
  parentSpanId?: string;
} = {}): PlatformTraceContext {
  return {
    traceId: input.traceId ?? createRequestId("trace"),
    spanId: createRequestId("span"),
    parentSpanId: input.parentSpanId,
    requestId: input.requestId,
  };
}

export async function withPlatformSpan<T>(
  input: {
    requestId?: string;
    traceId?: string;
    parentSpanId?: string;
  },
  operation: (trace: PlatformTraceContext) => Promise<T>,
) {
  const trace = createTraceContext(input);
  return operation(trace);
}
