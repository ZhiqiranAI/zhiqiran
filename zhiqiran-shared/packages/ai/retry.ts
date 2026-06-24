export interface RunModelWithRetryInput<T> {
  taskType: string;
  modelKind: "text" | "vision";
  operation: (attempt: number) => Promise<T>;
  maxAttempts?: number;
  baseDelayMs?: number;
  requestId?: string;
  isRetryable?: (error: unknown) => boolean;
  onRetry?: (detail: {
    attempt: number;
    taskType: string;
    modelKind: "text" | "vision";
    requestId?: string;
    delayMs: number;
    error: unknown;
  }) => void;
  sleep?: (ms: number) => Promise<void>;
}

export function isRetryableModelError(error: unknown) {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  return (
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("network") ||
    message.includes("rate limit") ||
    message.includes("429") ||
    message.includes("temporarily unavailable")
  );
}

export async function runModelWithRetry<T>(input: RunModelWithRetryInput<T>) {
  const maxAttempts = Math.max(1, input.maxAttempts ?? 3);
  const baseDelayMs = Math.max(0, input.baseDelayMs ?? 200);
  const sleep =
    input.sleep ??
    ((delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs)));

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await input.operation(attempt);
    } catch (error) {
      lastError = error;

      const retryable = (input.isRetryable ?? isRetryableModelError)(error);
      if (!retryable || attempt >= maxAttempts) {
        throw error;
      }

      const delayMs = baseDelayMs * attempt;
      input.onRetry?.({
        attempt,
        taskType: input.taskType,
        modelKind: input.modelKind,
        requestId: input.requestId,
        delayMs,
        error,
      });
      await sleep(delayMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("模型调用重试失败，且未返回有效错误信息。");
}
