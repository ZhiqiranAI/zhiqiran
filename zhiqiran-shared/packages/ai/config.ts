import { z } from "zod";

export type AiTaskCategory = "text" | "vision";
export type AiRouteStrategy = "cloudbase-first" | "direct-first";
export type AiRouteAdapter =
  | "cloudbase-native"
  | "openai-compatible"
  | "anthropic-compatible";

export interface AiTaskRoute {
  category: AiTaskCategory;
  adapter: AiRouteAdapter;
  provider: string;
  model: string;
  baseUrl: string;
}

const aiEnvSchema = z.object({
  AI_ROUTE_STRATEGY: z
    .enum(["cloudbase-first", "direct-first"])
    .default("cloudbase-first"),
  AI_STREAM_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).default(2),
  AI_TASK_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  CLOUDBASE_AI_ENABLED: z
    .union([z.string(), z.boolean(), z.number()])
    .optional()
    .transform((value: string | boolean | number | undefined) => {
      if (typeof value === "boolean") {
        return value;
      }

      if (typeof value === "number") {
        return value !== 0;
      }

      if (typeof value === "string") {
        return value === "1" || value.toLowerCase() === "true";
      }

      return false;
    }),
  CLOUDBASE_AI_ENV_ID: z.string().optional(),
  CLOUDBASE_AI_ACCESS_TOKEN: z.string().optional(),
  CLOUDBASE_AI_BASE_URL: z.string().optional(),
  OPENAI_TEXT_BASE_URL: z.string().optional(),
  OPENAI_TEXT_API_KEY: z.string().optional(),
  OPENAI_TEXT_MODEL: z.string().optional(),
  OPENAI_VISION_BASE_URL: z.string().optional(),
  OPENAI_VISION_API_KEY: z.string().optional(),
  OPENAI_VISION_MODEL: z.string().optional(),
  ANTHROPIC_BASE_URL: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().optional(),
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_BASE_URL: z.string().optional(),
  DEEPSEEK_MODEL: z.string().optional(),
  QWEN_API_KEY: z.string().optional(),
  QWEN_BASE_URL: z.string().optional(),
  QWEN_VISION_MODEL: z.string().optional(),
});

export class PlatformCoreAiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformCoreAiConfigError";
  }
}

function pickFirstNonEmpty(...values: Array<string | undefined>) {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value;
    }
  }

  return undefined;
}

const parsed = aiEnvSchema.parse({
  AI_ROUTE_STRATEGY: process.env.AI_ROUTE_STRATEGY,
  AI_STREAM_TIMEOUT_MS: process.env.AI_STREAM_TIMEOUT_MS,
  AI_MAX_RETRIES: process.env.AI_MAX_RETRIES,
  AI_TASK_TIMEOUT_MS: process.env.AI_TASK_TIMEOUT_MS,
  CLOUDBASE_AI_ENABLED: process.env.CLOUDBASE_AI_ENABLED,
  CLOUDBASE_AI_ENV_ID: process.env.CLOUDBASE_AI_ENV_ID,
  CLOUDBASE_AI_ACCESS_TOKEN: process.env.CLOUDBASE_AI_ACCESS_TOKEN,
  CLOUDBASE_AI_BASE_URL: process.env.CLOUDBASE_AI_BASE_URL,
  OPENAI_TEXT_BASE_URL: process.env.OPENAI_TEXT_BASE_URL,
  OPENAI_TEXT_API_KEY: process.env.OPENAI_TEXT_API_KEY,
  OPENAI_TEXT_MODEL: process.env.OPENAI_TEXT_MODEL,
  OPENAI_VISION_BASE_URL: process.env.OPENAI_VISION_BASE_URL,
  OPENAI_VISION_API_KEY: process.env.OPENAI_VISION_API_KEY,
  OPENAI_VISION_MODEL: process.env.OPENAI_VISION_MODEL,
  ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL,
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
  DEEPSEEK_BASE_URL: process.env.DEEPSEEK_BASE_URL,
  DEEPSEEK_MODEL: process.env.DEEPSEEK_MODEL,
  QWEN_API_KEY: process.env.QWEN_API_KEY,
  QWEN_BASE_URL: process.env.QWEN_BASE_URL,
  QWEN_VISION_MODEL: process.env.QWEN_VISION_MODEL,
});

function resolveOpenAITextRoute(): AiTaskRoute {
  return {
    category: "text",
    adapter: "openai-compatible",
    provider: parsed.OPENAI_TEXT_BASE_URL ? "openai" : "deepseek",
    model:
      pickFirstNonEmpty(parsed.OPENAI_TEXT_MODEL, parsed.DEEPSEEK_MODEL) ??
      "deepseek-v4-pro",
    baseUrl:
      pickFirstNonEmpty(
        parsed.OPENAI_TEXT_BASE_URL,
        parsed.DEEPSEEK_BASE_URL,
      ) ?? "https://api.deepseek.com",
  };
}

function resolveOpenAIVisionRoute(): AiTaskRoute {
  return {
    category: "vision",
    adapter: "openai-compatible",
    provider: parsed.OPENAI_VISION_BASE_URL ? "openai" : "qwen",
    model:
      pickFirstNonEmpty(parsed.OPENAI_VISION_MODEL, parsed.QWEN_VISION_MODEL) ??
      "qwen3.7-max-vision",
    baseUrl:
      pickFirstNonEmpty(parsed.OPENAI_VISION_BASE_URL, parsed.QWEN_BASE_URL) ??
      "https://dashscope.aliyuncs.com/compatible-mode/v1",
  };
}

function resolveAnthropicRoute(): AiTaskRoute {
  return {
    category: "text",
    adapter: "anthropic-compatible",
    provider: "anthropic",
    model: parsed.ANTHROPIC_MODEL ?? "claude-sonnet-4",
    baseUrl: parsed.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com/v1",
  };
}

function resolveCloudbaseNativeRoute(category: AiTaskCategory): AiTaskRoute | null {
  if (
    !parsed.CLOUDBASE_AI_ENABLED ||
    !parsed.CLOUDBASE_AI_BASE_URL ||
    !parsed.CLOUDBASE_AI_ACCESS_TOKEN
  ) {
    return null;
  }

  return {
    category,
    adapter: "cloudbase-native",
    provider: "cloudbase",
    model: category === "vision" ? "cloudbase-native-vision" : "cloudbase-native-text",
    baseUrl: parsed.CLOUDBASE_AI_BASE_URL,
  };
}

export const aiConfig = {
  routeStrategy: parsed.AI_ROUTE_STRATEGY,
  textRoute: resolveOpenAITextRoute(),
  visionRoute: resolveOpenAIVisionRoute(),
  anthropicRoute: resolveAnthropicRoute(),
  cloudbaseEnabled: parsed.CLOUDBASE_AI_ENABLED,
  cloudbaseBaseUrl: parsed.CLOUDBASE_AI_BASE_URL ?? null,
  cloudbaseEnvId: parsed.CLOUDBASE_AI_ENV_ID ?? null,
  streamTimeoutMs: parsed.AI_STREAM_TIMEOUT_MS,
  taskTimeoutMs: parsed.AI_TASK_TIMEOUT_MS,
  maxRetries: parsed.AI_MAX_RETRIES,
} as const;

export function resolveAiTaskRoute(category: AiTaskCategory): AiTaskRoute {
  const cloudbaseRoute = resolveCloudbaseNativeRoute(category);

  if (aiConfig.routeStrategy === "cloudbase-first" && cloudbaseRoute) {
    return cloudbaseRoute;
  }

  if (category === "vision") {
    return aiConfig.visionRoute;
  }

  if (
    aiConfig.routeStrategy === "direct-first" &&
    parsed.ANTHROPIC_API_KEY &&
    parsed.ANTHROPIC_BASE_URL
  ) {
    return aiConfig.anthropicRoute;
  }

  return aiConfig.textRoute;
}

export const resolveAiRoute = resolveAiTaskRoute;

export function requireOpenAITextApiKey() {
  const apiKey = pickFirstNonEmpty(
    parsed.OPENAI_TEXT_API_KEY,
    parsed.DEEPSEEK_API_KEY,
  );

  if (!apiKey) {
    throw new PlatformCoreAiConfigError(
      "缺少 DEEPSEEK_API_KEY，无法创建 DeepSeek v4 Pro 文本模型实例。",
    );
  }

  return apiKey;
}

export function requireOpenAIVisionApiKey() {
  const apiKey = pickFirstNonEmpty(
    parsed.OPENAI_VISION_API_KEY,
    parsed.QWEN_API_KEY,
  );

  if (!apiKey) {
    throw new PlatformCoreAiConfigError(
      "缺少 QWEN_API_KEY，无法创建 Qwen3.7-Max Vision 视觉模型实例。",
    );
  }

  return apiKey;
}

export function requireAnthropicApiKey() {
  if (!parsed.ANTHROPIC_API_KEY) {
    throw new PlatformCoreAiConfigError(
      "缺少 ANTHROPIC_API_KEY，无法创建 Anthropic-compatible 文本模型实例。",
    );
  }

  return parsed.ANTHROPIC_API_KEY;
}

export function requireCloudbaseAiAccessToken() {
  if (!parsed.CLOUDBASE_AI_ACCESS_TOKEN) {
    throw new PlatformCoreAiConfigError(
      "缺少 CLOUDBASE_AI_ACCESS_TOKEN，无法调用 CloudBase 原生 AI。",
    );
  }

  return parsed.CLOUDBASE_AI_ACCESS_TOKEN;
}
