import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const AI_ENV_KEYS = [
  "AI_ROUTE_STRATEGY",
  "OPENAI_TEXT_API_KEY",
  "OPENAI_TEXT_BASE_URL",
  "OPENAI_TEXT_MODEL",
  "OPENAI_VISION_API_KEY",
  "OPENAI_VISION_BASE_URL",
  "OPENAI_VISION_MODEL",
  "DEEPSEEK_API_KEY",
  "DEEPSEEK_BASE_URL",
  "DEEPSEEK_MODEL",
  "QWEN_API_KEY",
  "QWEN_BASE_URL",
  "QWEN_VISION_MODEL",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_MODEL",
] as const;

async function readStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    text += decoder.decode(value, { stream: true });
  }

  return text;
}

describe("@zhiqiran/ai", () => {
  beforeEach(() => {
    vi.resetModules();

    for (const key of AI_ENV_KEYS) {
      delete process.env[key];
    }
  });

  it("creates the text model through openai-compatible route", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "deepseek-key");
    vi.stubEnv("DEEPSEEK_BASE_URL", "https://deepseek.example.com");
    vi.stubEnv("DEEPSEEK_MODEL", "deepseek-v4-pro");

    const { createTextModel } = await import("../factory");
    const model = createTextModel();

    expect(model).toMatchObject({
      modelId: "deepseek-v4-pro",
    });
  });

  it("uses anthropic-compatible route for direct-first text fallback", async () => {
    vi.stubEnv("AI_ROUTE_STRATEGY", "direct-first");
    vi.stubEnv("ANTHROPIC_API_KEY", "anthropic-key");
    vi.stubEnv("ANTHROPIC_BASE_URL", "https://api.anthropic.example/v1");
    vi.stubEnv("ANTHROPIC_MODEL", "claude-sonnet-4");

    const { createTextModel } = await import("../factory");
    const model = createTextModel();

    expect(model).toMatchObject({
      kind: "anthropic-compatible",
      model: "claude-sonnet-4",
    });
  });

  it("retries retryable errors and streams structured output", async () => {
    const { runModelWithRetry } = await import("../retry");
    const { countTokens } = await import("../tokens");
    const { streamStructuredResponse } = await import("../stream-structured");

    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error("network timeout"))
      .mockResolvedValueOnce("ok");

    await expect(
      runModelWithRetry({
        taskType: "stage-3",
        modelKind: "text",
        operation,
        sleep: vi.fn().mockResolvedValue(undefined),
      }),
    ).resolves.toBe("ok");
    expect(countTokens("你好世界")).toBe(4);
    await expect(
      readStream(await streamStructuredResponse({ items: [{ ok: 1 }] })),
    ).resolves.toContain(`"type":"object"`);
  });
});
