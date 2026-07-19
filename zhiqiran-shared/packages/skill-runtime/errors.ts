export type SkillRuntimeErrorCode =
  | "SKILL_ALREADY_REGISTERED"
  | "SKILL_NOT_FOUND"
  | "SKILL_VALIDATION_FAILED"
  | "SKILL_INITIALIZATION_FAILED"
  | "SKILL_EXECUTION_FAILED"
  | "SKILL_DISPOSAL_FAILED"
  | "SKILL_PROVIDER_UNSUPPORTED"
  | "SKILL_PROVIDER_REQUEST_FAILED"
  | "SKILL_STREAM_UNAVAILABLE";

export class SkillRuntimeError extends Error {
  readonly code: SkillRuntimeErrorCode;
  readonly cause?: unknown;
  readonly details?: Record<string, unknown>;

  constructor(input: {
    code: SkillRuntimeErrorCode;
    message: string;
    cause?: unknown;
    details?: Record<string, unknown>;
  }) {
    super(input.message);
    this.name = "SkillRuntimeError";
    this.code = input.code;
    this.cause = input.cause;
    this.details = input.details;
  }
}

export class SkillValidationError extends SkillRuntimeError {
  constructor(message: string, details?: Record<string, unknown>) {
    super({
      code: "SKILL_VALIDATION_FAILED",
      message,
      details,
    });
    this.name = "SkillValidationError";
  }
}

export function toSkillRuntimeError(
  error: unknown,
  fallback: {
    code: SkillRuntimeErrorCode;
    message: string;
    details?: Record<string, unknown>;
  },
) {
  if (error instanceof SkillRuntimeError) {
    return error;
  }

  return new SkillRuntimeError({
    code: fallback.code,
    message: error instanceof Error ? error.message : fallback.message,
    cause: error,
    details: fallback.details,
  });
}
