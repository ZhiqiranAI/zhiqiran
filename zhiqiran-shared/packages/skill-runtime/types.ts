import { type z } from "zod";

import type { PlatformTraceContext } from "@zhiqiran/observability/tracing";

export type SkillProviderKind = "openai" | "claude";
export type SkillMessageRole = "system" | "user" | "assistant";
export type SkillInputSchema = z.ZodType;

export interface SkillMessage {
  role: SkillMessageRole;
  content: string;
}

export interface SkillUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface SkillModelConfig {
  provider: SkillProviderKind;
  model: string;
  apiKey: string;
  baseUrl: string;
  providerName?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface SkillModelInvocationInput {
  messages: SkillMessage[];
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface SkillTextResult {
  provider: SkillProviderKind;
  providerName: string;
  model: string;
  text: string;
  finishReason?: string;
  usage?: SkillUsage;
  raw: unknown;
}

export type SkillRuntimeMetadata = Record<string, unknown>;

export interface SkillStreamEvent {
  type: "start" | "text-delta" | "error" | "end";
  requestId: string;
  skillName: string;
  timestamp: string;
  data?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
  };
}

export interface SkillExecutionOptions {
  requestId?: string;
  signal?: AbortSignal;
  metadata?: SkillRuntimeMetadata;
  maxRetries?: number;
  isRetryable?: (error: unknown) => boolean;
}

export interface SkillExecutionResult<TResult> {
  requestId: string;
  skillName: string;
  attempts: number;
  durationMs: number;
  model?: {
    provider: SkillProviderKind;
    providerName: string;
    model: string;
  };
  usage?: SkillUsage;
  result: TResult;
}

export interface SkillProviderCallInput extends SkillModelInvocationInput {
  model: SkillModelConfig;
}

export interface SkillLifecycleContext {
  skillName: string;
  logger: {
    debug: (message: string, fields?: Record<string, unknown>) => void;
    info: (message: string, fields?: Record<string, unknown>) => void;
    warn: (message: string, fields?: Record<string, unknown>) => void;
    error: (message: string, fields?: Record<string, unknown>) => void;
  };
}

export interface SkillExecutionContext<TInput> extends SkillLifecycleContext {
  requestId: string;
  trace: PlatformTraceContext;
  signal?: AbortSignal;
  metadata: SkillRuntimeMetadata;
  input: TInput;
  invokeModel: (input: SkillProviderCallInput) => Promise<SkillTextResult>;
  streamModel: (input: SkillProviderCallInput) => AsyncIterable<string>;
}

export interface SkillDefinition<TSchema extends SkillInputSchema, TResult = unknown> {
  name: string;
  description?: string;
  inputSchema: TSchema;
  initialize?: (context: SkillLifecycleContext) => Promise<void> | void;
  execute: (context: SkillExecutionContext<z.infer<TSchema>>) => Promise<TResult>;
  stream?: (
    context: SkillExecutionContext<z.infer<TSchema>>,
  ) => AsyncIterable<string> | Promise<AsyncIterable<string>>;
  dispose?: (context: SkillLifecycleContext) => Promise<void> | void;
}

export interface SkillProviderAdapter {
  kind: SkillProviderKind;
  invokeText: (
    input: SkillProviderCallInput,
    context: {
      requestId: string;
      skillName: string;
    },
  ) => Promise<SkillTextResult>;
  streamText: (
    input: SkillProviderCallInput,
    context: {
      requestId: string;
      skillName: string;
    },
  ) => AsyncIterable<string>;
}
