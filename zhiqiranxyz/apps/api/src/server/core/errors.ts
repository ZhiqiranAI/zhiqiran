import type { AuthErrorCode } from "@zhiqiranxyz/core";

export class AppError extends Error {
  status: number;
  code: AuthErrorCode | "API_INTERNAL_ERROR";
  details: Record<string, unknown> | null;

  constructor(input: {
    status: number;
    code: AuthErrorCode | "API_INTERNAL_ERROR";
    message: string;
    details?: Record<string, unknown> | null;
  }) {
    super(input.message);
    this.name = "AppError";
    this.status = input.status;
    this.code = input.code;
    this.details = input.details ?? null;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function toAppError(error: unknown) {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError({
      status: 500,
      code: "API_INTERNAL_ERROR",
      message: error.message || "服务端执行失败。",
    });
  }

  return new AppError({
    status: 500,
    code: "API_INTERNAL_ERROR",
    message: "服务端执行失败。",
    details: {
      raw: String(error),
    },
  });
}
