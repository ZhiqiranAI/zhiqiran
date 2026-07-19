import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { PlatformAlert } from "@zhiqiran/observability/audit";
import { setPlatformAlertSink } from "@zhiqiran/observability/audit";
import { clearPlatformMetrics, getPlatformMetrics } from "@zhiqiran/observability/metrics";
import type { PlatformMetricRecord } from "@zhiqiran/observability/metrics";
import type { PlatformLogRecord } from "@zhiqiran/observability/logger";
import { resetPlatformLogSink, setPlatformLogSink } from "@zhiqiran/observability/logger";

import { SkillValidationError } from "../errors";
import { createSkillRuntime } from "../runtime";

function createJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
    },
  });
}

function createTextResponse(body: string, status = 500) {
  return new Response(body, { status });
}

function createSseResponse(events: string[]) {
  return new Response(events.join(""), {
    status: 200,
    headers: {
      "content-type": "text/event-stream",
    },
  });
}

async function collectStream<T>(source: AsyncIterable<T>) {
  const items: T[] = [];

  for await (const item of source) {
    items.push(item);
  }

  return items;
}

describe("@zhiqiran/skill-runtime", () => {
  beforeEach(() => {
    clearPlatformMetrics();
    resetPlatformLogSink();
    setPlatformAlertSink(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearPlatformMetrics();
    resetPlatformLogSink();
    setPlatformAlertSink(null);
  });

  it("manages skill lifecycle and validates inputs", async () => {
    const lifecycle: string[] = [];
    const logs: Array<Record<string, unknown>> = [];

    setPlatformLogSink((record: PlatformLogRecord) => {
      logs.push(record as unknown as Record<string, unknown>);
    });

    const runtime = createSkillRuntime();
    runtime.register({
      name: "greeter",
      inputSchema: z.object({
        name: z.string().min(1),
      }),
      initialize() {
        lifecycle.push("initialize");
      },
      async execute({ input }) {
        return `hello ${input.name}`;
      },
      dispose() {
        lifecycle.push("dispose");
      },
    });

    await runtime.initialize("greeter");
    const result = await runtime.execute("greeter", {
      name: "zhiqiran",
    });

    expect(result.result).toBe("hello zhiqiran");
    expect(lifecycle).toEqual(["initialize"]);
    expect(logs.some((item) => item.message === "Skill 初始化完成")).toBe(true);

    await expect(runtime.execute("greeter", {})).rejects.toBeInstanceOf(
      SkillValidationError,
    );

    await runtime.dispose("greeter");
    expect(lifecycle).toEqual(["initialize", "dispose"]);
  });

  it("retries and completes the openai skill flow", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(createTextResponse("rate limit", 429))
      .mockResolvedValueOnce(
        createJsonResponse({
          id: "chatcmpl_1",
          choices: [
            {
              finish_reason: "stop",
              message: {
                role: "assistant",
                content: "OpenAI success",
              },
            },
          ],
          usage: {
            prompt_tokens: 12,
            completion_tokens: 8,
            total_tokens: 20,
          },
        }),
      );

    const runtime = createSkillRuntime({
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    runtime.register({
      name: "openai-skill",
      inputSchema: z.object({
        prompt: z.string().min(1),
      }),
      async execute({ input, invokeModel }) {
        const response = await invokeModel({
          model: {
            provider: "openai",
            providerName: "openai-prod",
            apiKey: "openai-key",
            baseUrl: "https://openai.example.com/v1",
            model: "gpt-4.1-mini",
            timeoutMs: 2_000,
          },
          messages: [
            { role: "system", content: "你是写作助手。" },
            { role: "user", content: input.prompt },
          ],
          maxTokens: 256,
        });

        return response.text;
      },
    });

    const result = await runtime.execute("openai-skill", {
      prompt: "写一段介绍",
    });

    expect(result.result).toBe("OpenAI success");
    expect(result.attempts).toBe(2);
    expect(result.model).toMatchObject({
      provider: "openai",
      providerName: "openai-prod",
      model: "gpt-4.1-mini",
    });
    expect(result.usage).toMatchObject({
      inputTokens: 12,
      outputTokens: 8,
      totalTokens: 20,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(String(fetchImpl.mock.calls[1]?.[0])).toContain("/chat/completions");

    const metrics = getPlatformMetrics().map((item: PlatformMetricRecord) => item.name);
    expect(metrics).toContain("platform.skill.model.retry");
    expect(metrics).toContain("platform.skill.request.duration");
  });

  it("captures provider errors and preserves error codes", async () => {
    const alerts: Array<Record<string, unknown>> = [];
    const fetchImpl = vi.fn().mockResolvedValue(createTextResponse("provider failed", 500));

    setPlatformAlertSink(async (alert: PlatformAlert) => {
      alerts.push(alert as unknown as Record<string, unknown>);
    });

    const runtime = createSkillRuntime({
      fetchImpl: fetchImpl as unknown as typeof fetch,
      maxRetries: 0,
    });

    runtime.register({
      name: "broken-openai-skill",
      inputSchema: z.object({
        prompt: z.string(),
      }),
      async execute({ input, invokeModel }) {
        const response = await invokeModel({
          model: {
            provider: "openai",
            apiKey: "openai-key",
            baseUrl: "https://openai.example.com/v1",
            model: "gpt-4.1-mini",
          },
          messages: [{ role: "user", content: input.prompt }],
        });

        return response.text;
      },
    });

    await expect(
      runtime.execute("broken-openai-skill", {
        prompt: "hello",
      }),
    ).rejects.toMatchObject({
      code: "SKILL_PROVIDER_REQUEST_FAILED",
    });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.source).toBe("skill-runtime");
  });

  it("supports claude request parsing and streaming flow", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse({
          id: "msg_1",
          content: [{ type: "text", text: "Claude sync" }],
          stop_reason: "end_turn",
          usage: {
            input_tokens: 14,
            output_tokens: 9,
          },
        }),
      )
      .mockResolvedValueOnce(
        createSseResponse([
          'event: content_block_delta\ndata: {"delta":{"text":"Claude "}}\n\n',
          'event: content_block_delta\ndata: {"delta":{"text":"stream"}}\n\n',
          "data: [DONE]\n\n",
        ]),
      );

    const runtime = createSkillRuntime({
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    runtime.register({
      name: "claude-skill",
      inputSchema: z.object({
        prompt: z.string(),
      }),
      async execute({ input, invokeModel }) {
        const result = await invokeModel({
          model: {
            provider: "claude",
            providerName: "claude-sonnet",
            apiKey: "claude-key",
            baseUrl: "https://claude.example.com/v1",
            model: "claude-sonnet-4",
          },
          messages: [
            { role: "system", content: "你是严谨的老师。" },
            { role: "user", content: input.prompt },
          ],
        });

        return result.text;
      },
      async stream({ input, streamModel }) {
        return streamModel({
          model: {
            provider: "claude",
            providerName: "claude-sonnet",
            apiKey: "claude-key",
            baseUrl: "https://claude.example.com/v1",
            model: "claude-sonnet-4",
          },
          messages: [
            { role: "system", content: "你是严谨的老师。" },
            { role: "user", content: input.prompt },
          ],
        });
      },
    });

    const syncResult = await runtime.execute("claude-skill", {
      prompt: "总结重点",
    });
    const events = await collectStream(
      runtime.executeStream("claude-skill", {
        prompt: "总结重点",
      }),
    );

    expect(syncResult.result).toBe("Claude sync");
    expect(syncResult.usage).toMatchObject({
      inputTokens: 14,
      outputTokens: 9,
      totalTokens: 23,
    });
    expect(events.map((item) => item.type)).toEqual([
      "start",
      "text-delta",
      "text-delta",
      "end",
    ]);
    expect(events[1]?.data?.delta).toBe("Claude ");
    expect(events[2]?.data?.delta).toBe("stream");
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain("/messages");
    expect(String(fetchImpl.mock.calls[1]?.[0])).toContain("/messages");
  });
});
