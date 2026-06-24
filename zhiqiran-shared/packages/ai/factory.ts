import "server-only";

import { performance } from "node:perf_hooks";

import {
  createAnthropicCompatibleClient,
  createOpenAICompatibleChatModel,
} from "@zhiqiran/llm-adapters";
import { notifyPlatformException } from "@zhiqiran/observability/audit";
import { createPlatformLogger } from "@zhiqiran/observability/logger";
import {
  incrementPlatformCounter,
  recordPlatformDuration,
} from "@zhiqiran/observability/metrics";
import { withPlatformSpan } from "@zhiqiran/observability/tracing";
import { createRequestId } from "@zhiqiran/utils/request-id";

import {
  aiConfig,
  requireAnthropicApiKey,
  requireCloudbaseAiAccessToken,
  requireOpenAITextApiKey,
  requireOpenAIVisionApiKey,
  resolveAiTaskRoute,
  type AiTaskCategory,
  type AiTaskRoute,
} from "./config";
import { runModelWithRetry } from "./retry";
import { measureTokenUsage, type AiTokenUsage } from "./tokens";

export interface CloudbaseNativeAiModel {
  kind: "cloudbase-native";
  accessToken: string;
  route: AiTaskRoute;
}

export type AiModelInstance =
  | ReturnType<typeof createOpenAICompatibleChatModel>
  | ReturnType<typeof createAnthropicCompatibleClient>
  | CloudbaseNativeAiModel;

export function createTextModel(): AiModelInstance {
  const route = resolveAiTaskRoute("text");

  if (route.adapter === "cloudbase-native") {
    return {
      kind: "cloudbase-native",
      accessToken: requireCloudbaseAiAccessToken(),
      route,
    };
  }

  if (route.adapter === "anthropic-compatible") {
    return createAnthropicCompatibleClient({
      apiKey: requireAnthropicApiKey(),
      baseUrl: route.baseUrl,
      model: route.model,
      providerName: route.provider,
    });
  }

  return createOpenAICompatibleChatModel({
    apiKey: requireOpenAITextApiKey(),
    baseUrl: route.baseUrl,
    model: route.model,
    providerName: route.provider,
  });
}

export function createVisionModel(): AiModelInstance {
  const route = resolveAiTaskRoute("vision");

  if (route.adapter === "cloudbase-native") {
    return {
      kind: "cloudbase-native",
      accessToken: requireCloudbaseAiAccessToken(),
      route,
    };
  }

  return createOpenAICompatibleChatModel({
    apiKey: requireOpenAIVisionApiKey(),
    baseUrl: route.baseUrl,
    model: route.model,
    providerName: route.provider,
  });
}

export const createChatModel = createTextModel;

export function createModelByTaskCategory(
  category: AiTaskCategory,
): AiModelInstance {
  return category === "vision" ? createVisionModel() : createTextModel();
}

export interface RunAiTaskResult<T> {
  requestId: string;
  route: AiTaskRoute;
  attempts: number;
  durationMs: number;
  tokenUsage: AiTokenUsage;
  result: T;
}

export interface RunAiTaskInput<T> {
  taskType: string;
  category: AiTaskCategory;
  requestId?: string;
  inputText?: string | string[] | null;
  maxRetries?: number;
  isRetryable?: (error: unknown) => boolean;
  getOutputText?: (result: T) => string | string[] | null | undefined;
  operation: (input: {
    model: AiModelInstance;
    route: AiTaskRoute;
    attempt: number;
    requestId: string;
  }) => Promise<T>;
}

export async function runAiTask<T>(
  input: RunAiTaskInput<T>,
): Promise<RunAiTaskResult<T>> {
  const requestId = input.requestId ?? createRequestId("ai");
  const route = resolveAiTaskRoute(input.category);
  const logger = createPlatformLogger({
    scope: "ai-gateway",
    defaultFields: {
      requestId,
      taskType: input.taskType,
      category: route.category,
      provider: route.provider,
      model: route.model,
      adapter: route.adapter,
    },
  });

  return withPlatformSpan(
    {
      requestId,
    },
    async () => {
      const model = createModelByTaskCategory(input.category);
      const startedAt = performance.now();
      let attempts = 0;

      incrementPlatformCounter("platform.ai.request.total", 1, {
        taskType: input.taskType,
        category: route.category,
        provider: route.provider,
        model: route.model,
        adapter: route.adapter,
      });
      logger.info("AI 任务开始", {
        maxRetries: input.maxRetries ?? aiConfig.maxRetries,
      });

      try {
        const result = await runModelWithRetry({
          taskType: input.taskType,
          modelKind: route.category,
          maxAttempts: Math.max(1, (input.maxRetries ?? aiConfig.maxRetries) + 1),
          isRetryable: input.isRetryable,
          requestId,
          onRetry(detail) {
            logger.warn("AI 任务触发重试", {
              attempt: detail.attempt,
              delayMs: detail.delayMs,
            });
            incrementPlatformCounter("platform.ai.request.retry", 1, {
              taskType: input.taskType,
              category: route.category,
              provider: route.provider,
              adapter: route.adapter,
            });
          },
          operation: async (attempt) => {
            attempts = attempt;
            return input.operation({
              model,
              route,
              attempt,
              requestId,
            });
          },
        });

        const durationMs = Number((performance.now() - startedAt).toFixed(1));
        const tokenUsage = measureTokenUsage({
          inputText: input.inputText,
          outputText: input.getOutputText?.(result),
        });

        recordPlatformDuration("platform.ai.request.duration", durationMs, {
          taskType: input.taskType,
          category: route.category,
          provider: route.provider,
          adapter: route.adapter,
        });
        incrementPlatformCounter("platform.ai.request.output_tokens", tokenUsage.outputTokens, {
          taskType: input.taskType,
          category: route.category,
          provider: route.provider,
        });
        incrementPlatformCounter("platform.ai.request.input_tokens", tokenUsage.inputTokens, {
          taskType: input.taskType,
          category: route.category,
          provider: route.provider,
        });
        logger.info("AI 任务完成", {
          attempts,
          durationMs,
          tokenUsage,
        });

        return {
          requestId,
          route,
          attempts,
          durationMs,
          tokenUsage,
          result,
        };
      } catch (error) {
        const durationMs = Number((performance.now() - startedAt).toFixed(1));
        incrementPlatformCounter("platform.ai.request.error", 1, {
          taskType: input.taskType,
          category: route.category,
          provider: route.provider,
          adapter: route.adapter,
        });
        logger.error("AI 任务失败", {
          attempts,
          durationMs,
          error: error instanceof Error ? error.message : String(error),
        });
        await notifyPlatformException({
          source: "ai-gateway",
          title: "AI 任务执行失败",
          error,
          requestId,
          details: {
            taskType: input.taskType,
            category: route.category,
            provider: route.provider,
            model: route.model,
            adapter: route.adapter,
            attempts,
            durationMs,
          },
        });
        throw error;
      }
    },
  );
}

export function createAiModelFactory() {
  return {
    resolveRoute: resolveAiTaskRoute,
    createModel: createModelByTaskCategory,
    createTextModel,
    createVisionModel,
    runTask: runAiTask,
  };
}
