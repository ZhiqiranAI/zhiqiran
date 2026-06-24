import { describe, expect, it, vi } from "vitest";

import { createAnthropicCompatibleClient } from "../anthropic-compatible";

describe("@zhiqiran/llm-adapters", () => {
  it("invokes anthropic-compatible messages endpoint", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ id: "msg_1" }),
    });

    const client = createAnthropicCompatibleClient({
      apiKey: "anthropic-key",
      baseUrl: "https://api.anthropic.example/v1",
      model: "claude-sonnet-4",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      client.invokeMessages({
        messages: [{ role: "user", content: "hello" }],
      }),
    ).resolves.toEqual({ id: "msg_1" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
