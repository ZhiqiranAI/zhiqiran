import { performance } from "node:perf_hooks";

import { isRetryableModelError, runModelWithRetry } from "@zhiqiran/ai/retry";
import { notifyPlatformException } from "@zhiqiran/observability/audit";
import { createPlatformLogger } from "@zhiqiran/observability/logger";
import {
  incrementPlatformCounter,
  recordPlatformDuration,
} from "@zhiqiran/observability/metrics";
import {
  createTraceContext,
  withPlatformSpan,
} from "@zhiqiran/observability/tracing";
import { createRequestId } from "@zhiqiran/utils/request-id";
import { ZodError } from "zod";

import {
  SkillRuntimeError,
  SkillValidationError,
  toSkillRuntimeError,
} from "./errors";
import { createDefaultSkillProviderAdapters } from "./providers";
import type {
  SkillDefinition,
  SkillExecutionContext,
  SkillExecutionOptions,
  SkillExecutionResult,
  SkillLifecycleContext,
  SkillProviderAdapter,
  SkillProviderCallInput,
  SkillInputSchema,
  SkillRuntimeMetadata,
  SkillStreamEvent,
  SkillTextResult,
} from "./types";

interface RegisteredSkill {
  definition: SkillDefinition<SkillInputSchema, unknown>;
  initialized: boolean;
  initializing: Promise<void> | null;
}

interface ProviderInvocationOutcome {
  result: SkillTextResult;
  attempts: number;
}

export interface CreateSkillRuntimeInput {
  maxRetries?: number;
  providerAdapters?: Partial<Record<"openai" | "claude", SkillProviderAdapter>>;
  fetchImpl?: typeof fetch;
  defaultMetadata?: SkillRuntimeMetadata;
}

function createLifecycleLogger(skillName: string) {
  return createPlatformLogger({
    scope: "skill-runtime",
    defaultFields: {
      skillName,
    },
  });
}

function formatZodError(error: ZodError) {
  return error.issues
    .map(
      (issue: ZodError["issues"][number]) =>
        `${issue.path.join(".") || "root"}: ${issue.message}`,
    )
    .join("; ");
}

function createStreamEvent(input: {
  type: SkillStreamEvent["type"];
  requestId: string;
  skillName: string;
  data?: Record<string, unknown>;
  error?: SkillRuntimeError;
}): SkillStreamEvent {
  return {
    type: input.type,
    requestId: input.requestId,
    skillName: input.skillName,
    timestamp: new Date().toISOString(),
    data: input.data,
    error: input.error
      ? {
          code: input.error.code,
          message: input.error.message,
        }
      : undefined,
  };
}

export function createSkillRuntime(input: CreateSkillRuntimeInput = {}) {
  const registry = new Map<string, RegisteredSkill>();
  const adapters = {
    ...createDefaultSkillProviderAdapters(input.fetchImpl),
    ...(input.providerAdapters ?? {}),
  };
  const maxRetries = Math.max(0, input.maxRetries ?? 2);

  function register<TSchema extends SkillInputSchema, TResult>(
    definition: SkillDefinition<TSchema, TResult>,
  ) {
    if (registry.has(definition.name)) {
      throw new SkillRuntimeError({
        code: "SKILL_ALREADY_REGISTERED",
        message: `Skill "${definition.name}" 已存在，不能重复注册。`,
      });
    }

    registry.set(definition.name, {
      definition: definition as SkillDefinition<SkillInputSchema, unknown>,
      initialized: false,
      initializing: null,
    });
    createLifecycleLogger(definition.name).info("Skill 已注册");

    return definition;
  }

  function load<TSchema extends SkillInputSchema, TResult>(name: string) {
    const entry = registry.get(name);
    if (!entry) {
      throw new SkillRuntimeError({
        code: "SKILL_NOT_FOUND",
        message: `未找到 Skill "${name}"。`,
      });
    }

    return entry.definition as SkillDefinition<TSchema, TResult>;
  }

  async function initialize(name: string) {
    const entry = registry.get(name);
    if (!entry) {
      throw new SkillRuntimeError({
        code: "SKILL_NOT_FOUND",
        message: `未找到 Skill "${name}"。`,
      });
    }

    if (entry.initialized) {
      return;
    }

    if (entry.initializing) {
      await entry.initializing;
      return;
    }

    const logger = createLifecycleLogger(name);
    const context: SkillLifecycleContext = {
      skillName: name,
      logger,
    };

    entry.initializing = Promise.resolve(entry.definition.initialize?.(context))
      .then(() => {
        entry.initialized = true;
        logger.info("Skill 初始化完成");
      })
      .catch((error) => {
        throw toSkillRuntimeError(error, {
          code: "SKILL_INITIALIZATION_FAILED",
          message: `Skill "${name}" 初始化失败。`,
        });
      })
      .finally(() => {
        entry.initializing = null;
      });

    await entry.initializing;
  }

  async function invokeProviderWithRetry(
    skillName: string,
    requestId: string,
    options: SkillExecutionOptions | undefined,
    modelInput: SkillProviderCallInput,
  ): Promise<ProviderInvocationOutcome> {
    const adapter = adapters[modelInput.model.provider];
    if (!adapter) {
      throw new SkillRuntimeError({
        code: "SKILL_PROVIDER_UNSUPPORTED",
        message: `Skill "${skillName}" 不支持 Provider "${modelInput.model.provider}"。`,
      });
    }

    const retryable = options?.isRetryable ?? isRetryableModelError;
    const logger = createPlatformLogger({
      scope: "skill-runtime",
      defaultFields: {
        skillName,
        requestId,
        provider: modelInput.model.provider,
        providerName: modelInput.model.providerName,
        model: modelInput.model.model,
      },
    });

    let attempts = 0;

    const result = await runModelWithRetry({
      taskType: skillName,
      modelKind: "text",
      requestId,
      maxAttempts: (options?.maxRetries ?? maxRetries) + 1,
      isRetryable: retryable,
      onRetry(detail: {
        attempt: number;
        delayMs: number;
      }) {
        logger.warn("模型调用触发重试", {
          attempt: detail.attempt,
          delayMs: detail.delayMs,
        });
        incrementPlatformCounter("platform.skill.model.retry", 1, {
          skillName,
          provider: modelInput.model.provider,
          model: modelInput.model.model,
        });
      },
      operation: (attempt: number) => {
        attempts = attempt;
        return adapter.invokeText(
          {
            ...modelInput,
            signal: modelInput.signal ?? options?.signal,
          },
          {
            requestId,
            skillName,
          },
        );
      },
    });

    return {
      result,
      attempts,
    };
  }

  async function* streamProviderWithRetry(
    skillName: string,
    requestId: string,
    options: SkillExecutionOptions | undefined,
    modelInput: SkillProviderCallInput,
  ) {
    const adapter = adapters[modelInput.model.provider];
    if (!adapter) {
      throw new SkillRuntimeError({
        code: "SKILL_PROVIDER_UNSUPPORTED",
        message: `Skill "${skillName}" 不支持 Provider "${modelInput.model.provider}"。`,
      });
    }

    const retryable = options?.isRetryable ?? isRetryableModelError;
    const attemptsLimit = Math.max(1, (options?.maxRetries ?? maxRetries) + 1);
    let emittedChunk = false;

    for (let attempt = 1; attempt <= attemptsLimit; attempt += 1) {
      try {
        for await (const chunk of adapter.streamText(
          {
            ...modelInput,
            signal: modelInput.signal ?? options?.signal,
          },
          {
            requestId,
            skillName,
          },
        )) {
          emittedChunk = true;
          yield chunk;
        }

        return;
      } catch (error) {
        if (emittedChunk || attempt >= attemptsLimit || !retryable(error)) {
          throw error;
        }

        const delayMs = 200 * attempt;
        incrementPlatformCounter("platform.skill.model.retry", 1, {
          skillName,
          provider: modelInput.model.provider,
          model: modelInput.model.model,
        });
        await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  async function execute<TSchema extends SkillInputSchema, TResult>(
    name: string,
    rawInput: unknown,
    options?: SkillExecutionOptions,
  ): Promise<SkillExecutionResult<TResult>> {
    const definition = load<TSchema, TResult>(name);
    await initialize(name);

    const parseResult = definition.inputSchema.safeParse(rawInput);
    if (!parseResult.success) {
      throw new SkillValidationError(
        `Skill "${name}" 参数校验失败：${formatZodError(parseResult.error)}`,
        {
          issues: parseResult.error.issues,
        },
      );
    }

    const requestId = options?.requestId ?? createRequestId("skill");
    const logger = createPlatformLogger({
      scope: "skill-runtime",
      defaultFields: {
        skillName: name,
        requestId,
      },
    });

    incrementPlatformCounter("platform.skill.request.total", 1, {
      skillName: name,
    });

    return withPlatformSpan({ requestId }, async (trace) => {
      const startedAt = performance.now();
      let lastModelResult: SkillTextResult | undefined;
      let lastModelAttempts = 0;

      const context: SkillExecutionContext<unknown> = {
        skillName: name,
        requestId,
        trace,
        signal: options?.signal,
        metadata: {
          ...(input.defaultMetadata ?? {}),
          ...(options?.metadata ?? {}),
        },
        logger,
        input: parseResult.data,
        invokeModel: async (modelInput) => {
          const outcome = await invokeProviderWithRetry(
            name,
            requestId,
            options,
            modelInput,
          );
          lastModelAttempts = outcome.attempts;
          lastModelResult = outcome.result;
          return outcome.result;
        },
        streamModel: (modelInput) =>
          streamProviderWithRetry(name, requestId, options, modelInput),
      };

      logger.info("Skill 执行开始");

      try {
        const result = await definition.execute(context as SkillExecutionContext<never>);
        const durationMs = Number((performance.now() - startedAt).toFixed(1));
        recordPlatformDuration("platform.skill.request.duration", durationMs, {
          skillName: name,
        });
        logger.info("Skill 执行完成", {
          durationMs,
          provider: lastModelResult?.provider,
          model: lastModelResult?.model,
          usage: lastModelResult?.usage,
        });

        return {
          requestId,
          skillName: name,
          attempts: Math.max(1, lastModelAttempts),
          durationMs,
          model: lastModelResult
            ? {
                provider: lastModelResult.provider,
                providerName: lastModelResult.providerName,
                model: lastModelResult.model,
              }
            : undefined,
          usage: lastModelResult?.usage,
          result,
        };
      } catch (error) {
        const durationMs = Number((performance.now() - startedAt).toFixed(1));
        incrementPlatformCounter("platform.skill.request.error", 1, {
          skillName: name,
        });
        const normalizedError = toSkillRuntimeError(error, {
          code: "SKILL_EXECUTION_FAILED",
          message: `Skill "${name}" 执行失败。`,
        });
        logger.error("Skill 执行失败", {
          durationMs,
          code: normalizedError.code,
          error: normalizedError.message,
        });
        await notifyPlatformException({
          source: "skill-runtime",
          title: "Skill 执行失败",
          error: normalizedError,
          requestId,
          details: {
            skillName: name,
            code: normalizedError.code,
            durationMs,
          },
        });
        throw normalizedError;
      }
    });
  }

  async function* executeStream<TSchema extends SkillInputSchema>(
    name: string,
    rawInput: unknown,
    options?: SkillExecutionOptions,
  ): AsyncIterable<SkillStreamEvent> {
    const definition = load<TSchema, unknown>(name);
    await initialize(name);

    const parseResult = definition.inputSchema.safeParse(rawInput);
    if (!parseResult.success) {
      throw new SkillValidationError(
        `Skill "${name}" 参数校验失败：${formatZodError(parseResult.error)}`,
        {
          issues: parseResult.error.issues,
        },
      );
    }

    if (!definition.stream) {
      throw new SkillRuntimeError({
        code: "SKILL_STREAM_UNAVAILABLE",
        message: `Skill "${name}" 未声明流式执行能力。`,
      });
    }

    const requestId = options?.requestId ?? createRequestId("skill");
    const logger = createPlatformLogger({
      scope: "skill-runtime",
      defaultFields: {
        skillName: name,
        requestId,
      },
    });

    incrementPlatformCounter("platform.skill.stream.total", 1, {
      skillName: name,
    });

    const trace = createTraceContext({ requestId });
    const context: SkillExecutionContext<unknown> = {
      skillName: name,
      requestId,
      trace,
      signal: options?.signal,
      metadata: {
        ...(input.defaultMetadata ?? {}),
        ...(options?.metadata ?? {}),
      },
      logger,
      input: parseResult.data,
      invokeModel: async (modelInput) => {
        const outcome = await invokeProviderWithRetry(
          name,
          requestId,
          options,
          modelInput,
        );
        return outcome.result;
      },
      streamModel: (modelInput) =>
        streamProviderWithRetry(name, requestId, options, modelInput),
    };

    yield createStreamEvent({
      type: "start",
      requestId,
      skillName: name,
      data: {
        kind: "text",
      },
    });

    try {
      const source = await definition.stream?.(
        context as SkillExecutionContext<never>,
      );

      if (source) {
        for await (const chunk of source) {
          yield createStreamEvent({
            type: "text-delta",
            requestId,
            skillName: name,
            data: {
              delta: chunk,
            },
          });
        }
      }

      yield createStreamEvent({
        type: "end",
        requestId,
        skillName: name,
        data: {
          kind: "text",
        },
      });
    } catch (error) {
      const normalizedError = toSkillRuntimeError(error, {
        code: "SKILL_EXECUTION_FAILED",
        message: `Skill "${name}" 流式执行失败。`,
      });
      incrementPlatformCounter("platform.skill.stream.error", 1, {
        skillName: name,
      });
      logger.error("Skill 流式执行失败", {
        code: normalizedError.code,
        error: normalizedError.message,
      });
      yield createStreamEvent({
        type: "error",
        requestId,
        skillName: name,
        error: normalizedError,
      });
    }
  }

  async function dispose(name?: string) {
    const names = name ? [name] : [...registry.keys()];

    for (const item of names) {
      const entry = registry.get(item);
      if (!entry) {
        continue;
      }

      const logger = createLifecycleLogger(item);
      try {
        await entry.definition.dispose?.({
          skillName: item,
          logger,
        });
        entry.initialized = false;
        logger.info("Skill 资源释放完成");
      } catch (error) {
        throw toSkillRuntimeError(error, {
          code: "SKILL_DISPOSAL_FAILED",
          message: `Skill "${item}" 资源释放失败。`,
        });
      }
    }
  }

  return {
    register,
    load,
    initialize,
    execute,
    executeStream,
    dispose,
    list: () => [...registry.keys()],
  };
}
