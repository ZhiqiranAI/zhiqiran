import { it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequestEngine } from "../../../packages/prompt-optimizer-adapter/src/request.server";
import { createOpenAITransport } from "../../../packages/prompt-optimizer-adapter/src/openai-transport.server";
import {
  replaceVariables,
  usageCost,
  assertSnapshot,
  type PromptInput,
  type TransportEvent,
  type EngineTransport,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { cfg, prompt, events, scripted, model } from "./prompt-fixtures";
const intent = {
  attemptId: "attempt-1",
  dispatchId: "dispatch-1",
  providerKey: "provider-key-1",
};
const signal = () => new AbortController().signal;
const attempt = (sequence: TransportEvent[], input = prompt) => {
  const t = scripted([sequence]);
  return createRequestEngine(cfg(), t.transport).attempt(
    input,
    intent,
    signal(),
  );
};

it("F1002-CORE real frozen core streams system/user optimization, iteration and test messages through request-owned ILLMService", async () => {
  const inputs: PromptInput[] = [
    prompt,
    { ...prompt, mode: "user" },
    {
      operation: "iterate",
      mode: "system",
      prompt: "原文",
      lastPrompt: "上次改写",
      instruction: "更简洁",
    },
    {
      operation: "test",
      systemPrompt: "固定系统{{name}}",
      userPrompt: "测试{{name}}",
      variables: { name: "{{literal}}" },
    },
  ];
  for (const [i, input] of inputs.entries()) {
    const t = scripted([
        events(input.operation === "test" ? "实际受控回答" : undefined),
      ]),
      tokens: string[] = [];
    const result = await createRequestEngine(cfg(), t.transport).attempt(
      input,
      intent,
      signal(),
      { onToken: (x) => tokens.push(x) },
    );
    expect(result.report).toMatchObject({
      completion: "completed",
      quality: "valid",
      cost: 20,
    });
    expect(t.calls).toHaveLength(1);
    expect(tokens.join("")).not.toBe("");
    const messages = JSON.stringify(t.calls[0].messages);
    expect(messages).toContain(
      [
        "SYSTEM-TEMPLATE",
        "USER-TEMPLATE",
        "ITERATE-TEMPLATE",
        "固定系统{{literal}}",
      ][i],
    );
    if (input.operation === "test") {
      expect(t.calls[0].messages[1].content).toBe("测试{{literal}}");
      expect(t.calls[0].messages).toHaveLength(2);
    } else {
      expect(t.calls[0].messages[0].content).not.toContain("{{");
      expect(t.calls[0].messages[0].content).toContain("Do not add placeholders");
    }
  }
});
it("F1002-SNAPSHOT model/template/build mismatch and implicit SDK retry configuration fail before any outbound attempt", async () => {
  const t = scripted([events()]);
  for (const patch of [
    { engineBuild: "unregistered" },
    { adapterVersion: "wrong" },
    { modelConfigDigest: "bad" },
    { templateVersion: "bad" },
    { schemaVersion: "unknown" },
  ]) {
    expect(() =>
      createRequestEngine({ ...cfg(), ...patch }, t.transport),
    ).toThrow();
  }
  expect(() =>
    createRequestEngine(cfg(), {
      ...t.transport,
      sdkRetries: 2,
    } as unknown as EngineTransport),
  ).toThrow("UNSAFE_ENGINE_TRANSPORT");
  expect(() => createRequestEngine(cfg(true), t.transport)).toThrow(
    "TRANSPORT_SNAPSHOT_MISMATCH",
  );
  expect(() =>
    assertSnapshot({
      ...cfg(),
      prompt: { ...cfg().prompt, model: { ...model, maxOutputTokens: 0 } },
    }),
  ).toThrow();
  expect(t.calls).toHaveLength(0);
});
it("F1002-ISOLATION concurrent requests keep buffers, snapshots, model parameters and cancellation independent", async () => {
  let release!: () => void;
  const ready = new Promise<void>((r) => {
    release = r;
  });
  const t = scripted(
    [events('{"prompt":"A"}'), events('{"prompt":"B"}')],
    false,
    async (r) => {
      if (r.attemptId === "A") await ready;
    },
  );
  const engine = createRequestEngine(cfg(), t.transport),
    a = new AbortController();
  const first = engine.attempt(prompt, { ...intent, attemptId: "A" }, a.signal);
  const second = await engine.attempt(
    { ...prompt, mode: "user" },
    { ...intent, attemptId: "B" },
    signal(),
  );
  a.abort();
  release();
  const result = await first;
  expect(result.report.completion).toBe("unknown");
  expect(second.report.output).toEqual({ text: "B" });
  expect(t.calls[0].messages).not.toEqual(t.calls[1].messages);
  expect(Object.isFrozen(engine.snapshot.prompt.model)).toBe(true);
  expect(
    t.calls.every(
      (x) => x.model.maxOutputTokens === 2048 && x.model.temperature === 0.2,
    ),
  ).toBe(true);
});
it("F1002-ABORT waiting for a transport that ignores AbortSignal still returns unknown without claiming provider termination", async () => {
  let started!: () => void;
  const ready = new Promise<void>((r) => {
    started = r;
  });
  const transport: EngineTransport = {
    provider: model.provider,
    sdkRetries: 0,
    safeIdempotency: false,
    send: () => ({
      [Symbol.asyncIterator]() {
        return {
          next: () => {
            started();
            return new Promise(() => {});
          },
          return: async () => ({ done: true, value: undefined }),
        };
      },
    }),
  };
  const stop = new AbortController(),
    pending = createRequestEngine(cfg(), transport).attempt(
      prompt,
      intent,
      stop.signal,
    );
  await ready;
  stop.abort();
  const r = await pending;
  expect(r.report.completion).toBe("unknown");
  expect(r.report.cost).toBeNull();
  expect(r.report.evidence).toMatchObject({
    abortRequested: true,
    providerEnded: false,
    cancellationConfirmed: false,
  });
});
it("F1002-TERMINATION text, finish callbacks, EOF or malformed terminal evidence cannot independently declare success", async () => {
  const variants: TransportEvent[][] = [
    events(undefined, { end: false }),
    events().filter((e) => e.type !== "finish"),
    events().map((e) => (e.type === "end" ? { ...e, requestId: "" } : e)),
    events().filter((e) => e.type !== "sent"),
    [...events(), { type: "delta", text: "late" }],
    [
      ...events().slice(0, -1),
      { type: "finish", reason: "stop" },
      events().at(-1)!,
    ],
    [
      { type: "sent", physicalAttempt: 1 },
      { type: "sent", physicalAttempt: 1 },
      ...events().slice(1),
    ],
  ];
  for (const v of variants) {
    const r = await attempt(v);
    expect(r.report.completion).toBe("unknown");
    expect(r.report.cost).toBeNull();
  }
});
it("F1002-USAGE missing, inconsistent or invalid usage remains unknown while confirmed valid output keeps conservative cost", async () => {
  for (const usage of [
    undefined,
    { inputTokens: 10, outputTokens: 5, totalTokens: 99 },
    { inputTokens: -1, outputTokens: 0 },
    { inputTokens: NaN, outputTokens: 1 },
  ]) {
    const sequence = events(undefined, { usage: false });
    if (usage) sequence.splice(-1, 0, { type: "usage", usage });
    const r = await attempt(sequence);
    expect(r.report).toMatchObject({
      completion: "completed",
      quality: "valid",
      cost: null,
    });
    expect(r.report.evidence).toMatchObject({ usageUnknown: true });
  }
  expect(usageCost({ inputTokens: 0, outputTokens: 0 }, model)).toBe(0);
  expect(
    usageCost(
      { inputTokens: 1, outputTokens: 1 },
      {
        ...model,
        price: {
          ...model.price,
          inputMicrosPerMillion: 1,
          outputMicrosPerMillion: 1,
        },
      },
    ),
  ).toBe(1);
});
it("F1002-SCHEMA completed JSON must have exactly one nonempty prompt field; truncation and variable loss are separate failures", async () => {
  for (const [text, quality] of [
    ["bad JSON", "invalid_structure"],
    ['{"wrong":"x"}', "invalid_structure"],
    ['{"prompt":"x","extra":1}', "invalid_structure"],
    ['{"prompt":4}', "invalid_structure"],
    ['{"prompt":" "}', "empty"],
    ["   ", "empty"],
  ])
    expect((await attempt(events(text))).report.quality).toBe(quality);
  expect(
    (await attempt(events("partial", { reason: "length" }))).report.quality,
  ).toBe("truncated");
  expect((await attempt(events("\u0000".repeat(18000)))).report.quality).toBe(
    "truncated",
  );
  expect(
    (
      await attempt(events('{"prompt":"lost token"}'), {
        ...prompt,
        prompt: "hello {{name}}",
      })
    ).report.quality,
  ).toBe("variables_missing");
  expect(
    (await attempt(events('{"prompt":"new {{name}}"}'))).report.quality,
  ).toBe("variables_missing");
  expect(
    (
      await attempt(events('{"prompt":"same {{name}} and extra {{variable}}"}'), {
        ...prompt,
        prompt: "hello {{name}}",
      })
    ).report.quality,
  ).toBe("variables_missing");
  expect(
    (
      await attempt(events('{"prompt":"same {{name}}"}'), {
        ...prompt,
        prompt: "hello {{name}}",
      })
    ).report.quality,
  ).toBe("valid");
});
it("F1002-VARIABLE input size, variable grammar, missing test values and empty test content reject before transport", async () => {
  const t = scripted([]),
    engine = createRequestEngine(cfg(), t.transport);
  for (const input of [
    { ...prompt, prompt: " " },
    { ...prompt, prompt: "x".repeat(20001) },
    { ...prompt, prompt: "{{}}" },
    { ...prompt, prompt: "{{unterminated" },
    { ...prompt, variables: { "bad\nname": "v" } },
    {
      operation: "iterate",
      mode: "system",
      prompt: "x",
      lastPrompt: "v",
      instruction: "x".repeat(4001),
    },
    { operation: "test", systemPrompt: "{{missing}}", userPrompt: "test" },
    { operation: "test", systemPrompt: "", userPrompt: " " },
  ])
    await expect(
      engine.attempt(input as PromptInput, intent, signal()),
    ).rejects.toThrow();
  expect(t.calls).toHaveLength(0);
  expect(
    replaceVariables("{{a}}/{{a}}", { a: "{{b}}", b: "do not expand" }),
  ).toBe("{{b}}/{{b}}");
});
it("F1002-REPAIR adapter structure repair uses explicit new-attempt messages and refuses test repair or hidden model switching", async () => {
  const t = scripted([events()]),
    engine = createRequestEngine(cfg(), t.transport);
  await engine.attempt(prompt, intent, signal(), {
    repairText: "bad structure",
  });
  expect(t.calls[0].messages.at(-2)).toEqual({
    role: "assistant",
    content: "bad structure",
  });
  expect(t.calls[0].messages.at(-1)?.content).toContain(
    "Repair the JSON structure only",
  );
  expect(t.calls[0].messages.at(-1)?.content).not.toContain("{{");
  expect(t.calls[0].messages.at(-1)?.content).toContain("Do not add placeholders");
  const test = await engine.attempt(
    { operation: "test", systemPrompt: "", userPrompt: "case" },
    intent,
    signal(),
    { repairText: "bad" },
  );
  expect(test.report.completion).toBe("unknown");
  expect(t.calls).toHaveLength(1);
});
it("F1002-CANCEL-PROOF provider cancellation confirmation is distinct from a local abort and carries request/operation evidence", async () => {
  const r = await attempt([
    { type: "sent", physicalAttempt: 1 },
    { type: "usage", usage: { inputTokens: 2, outputTokens: 1 } },
    { type: "canceled", requestId: "req-cancel", operationId: "op-cancel" },
  ]);
  expect(r.report).toMatchObject({
    completion: "canceled",
    cost: 4,
    providerOperationId: "op-cancel",
  });
  expect(r.report.evidence).toMatchObject({
    providerEnded: true,
    cancellationConfirmed: true,
  });
});
it("F1002-HTTP streaming adapter uses one credential-scoped fetch, bounded SSE and no automatic HTTP or SDK retry", async () => {
  let count = 0,
    credentialReads = 0;
  const bodies: Record<string, unknown>[] = [];
  const fetcher: typeof fetch = async (_url, init) => {
    count++;
    bodies.push(JSON.parse(String(init?.body)));
    expect((init?.headers as Record<string, string>).authorization).toBe(
      "Bearer fixture-secret",
    );
    return new Response(
      "data: " +
        JSON.stringify({
          id: "op-http",
          choices: [
            {
              index: 0,
              delta: { content: '{"prompt":"http"}' },
              finish_reason: null,
            },
          ],
        }) +
        "\n\ndata: " +
        JSON.stringify({
          id: "op-http",
          choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
        }) +
        "\n\ndata: " +
        JSON.stringify({
          id: "op-http",
          choices: [],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }) +
        "\n\ndata: [DONE]\n\n",
      {
        headers: {
          "content-type": "text/event-stream",
          "x-request-id": "req-http",
        },
      },
    );
  };
  const transport = createOpenAITransport({
    provider: model.provider,
    endpoint: "https://provider.invalid/v1/chat/completions",
    credential: () => {
      credentialReads++;
      return "fixture-secret";
    },
    fetch: fetcher,
  });
  expect(credentialReads).toBe(0);
  const r = await createRequestEngine(cfg(), transport).attempt(
    prompt,
    intent,
    signal(),
  );
  expect(r.report.quality).toBe("valid");
  expect(count).toBe(1);
  expect(credentialReads).toBe(1);
  expect(bodies[0]).toMatchObject({
    model: model.modelId,
    max_completion_tokens: 2048,
    temperature: 0.2,
    stream: true,
  });
  for (const status of [429, 503]) {
    count = 0;
    const t = createOpenAITransport({
      provider: model.provider,
      endpoint: "https://provider.invalid/v1/chat/completions",
      credential: () => "fixture",
      fetch: async () => {
        count++;
        return new Response("do not log raw error", {
          status,
          headers: { "x-request-id": "rejected-request" },
        });
      },
    });
    expect(
      (await createRequestEngine(cfg(), t).attempt(prompt, intent, signal()))
        .report.completion,
    ).toBe(status === 429 ? "not_accepted" : "unknown");
    expect(count).toBe(1);
  }
});
it("F1002-BAILIAN streams plain text and prices verified text-only usage", async () => {
  const selected = { ...model, provider: "alibaba-bailian", modelId: "qwen4-max" };
  const endpoint =
    "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
  for (const cachedTokens of [0, 2]) {
    const transport = createOpenAITransport({
      provider: selected.provider,
      endpoint,
      credential: () => "fixture",
      fetch: async (_resource, init) => {
        expect(JSON.parse(String(init?.body))).toMatchObject({
          model: selected.modelId,
          enable_thinking: false,
          stream: true,
          stream_options: { include_usage: true },
        });
        const usage = JSON.stringify({
          id: "bailian-op",
          choices: [],
          usage: {
            prompt_tokens: 27,
            completion_tokens: 2,
            total_tokens: 29,
            prompt_tokens_details: {
              cached_tokens: cachedTokens,
              text_tokens: 27,
            },
            completion_tokens_details: {},
          },
        });
        return new Response(`data: ${usage}\n\ndata: [DONE]\n\n`, {
          headers: {
            "content-type": "text/event-stream",
            "x-request-id": "bailian-request",
          },
        });
      },
    });
    const observed: TransportEvent[] = [];
    for await (const event of transport.send(
      {
        ...intent,
        messages: [{ role: "user", content: "Reply with OK." }],
        model: selected,
      },
      signal(),
    )) observed.push(event);
    const usage = observed.find((event) => event.type === "usage")?.usage;
    expect(usage?.details).toEqual({ "prompt_tokens_details.cached_tokens": cachedTokens });
    expect(usageCost(usage, selected)).toEqual(
      cachedTokens
        ? null
        : usageCost({ inputTokens: 27, outputTokens: 2, totalTokens: 29 }, selected),
    );
    expect(observed.at(-1)).toMatchObject({
      type: "end",
      requestId: "bailian-request",
    });
  }
  expect(() => createOpenAITransport({
    provider: selected.provider,
    endpoint: "https://provider.invalid/v1/chat/completions",
    credential: () => "fixture",
  })).toThrow("INVALID_PROVIDER_ENDPOINT");
});
it("F1002-EMBED fixed core wrapper matches original artifact and exposes no external provider SDK or mutable version files at runtime", () => {
  const result = spawnSync(
    process.execPath,
    [
      path.resolve("../../packages/prompt-optimizer-adapter/scripts/embed.mjs"),
      "--verify",
    ],
    { env: { PATH: process.env.PATH }, encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
  const source = readFileSync(
    "../../packages/prompt-optimizer-adapter/src/core.server.mjs",
    "utf8",
  );
  expect(source).not.toContain("readFileSync");
  expect(source).toContain("frozen-core.server.mjs");
});
it("F1002-ADMISSION request bridge requires source-bound F10-01 while future tool IDs and real Gates stay closed", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(policy.parseArguments(["F", "--task", "L2-F10-02"])).toMatchObject({
    mode: "fixture",
  });
  for (const id of ["L2-F11-04", "L2-F10-04"])
    expect(() => policy.parseArguments(["F", "--task", id])).toThrow();
  const registry = JSON.parse(
    readFileSync("acceptance/prerequisites.json", "utf8"),
  );
  const read = (f: string) => readFileSync(path.resolve("../..", f));
  expect(
    policy.assertPrerequisites(registry, read, () => true, "L2-F10-02"),
  ).toEqual(["L1-G-F", "L2-F09", "L2-F10-01"]);
  expect(() =>
    policy.assertPrerequisites(
      {
        items: registry.items.filter(
          (x: { task: string }) => x.task !== "L2-F10-01",
        ),
      },
      read,
      () => true,
      "L2-F10-02",
    ),
  ).toThrow("MISSING_PREDECESSOR");
});
it("F1002-PRICING detailed or unsupported billing usage is retained and cannot silently become an exact zero or base-rate bill", async () => {
  const transport = createOpenAITransport({
    provider: model.provider,
    endpoint: "https://provider.invalid/v1/chat/completions",
    credential: () => "fixture",
    fetch: async () =>
      new Response(
        [
          "data: " +
            JSON.stringify({
              id: "op-detailed",
              choices: [
                {
                  index: 0,
                  delta: { content: '{"prompt":"ok"}' },
                  finish_reason: "stop",
                },
              ],
            }),
          "data: " +
            JSON.stringify({
              id: "op-detailed",
              choices: [],
              usage: {
                prompt_tokens: 10,
                completion_tokens: 5,
                total_tokens: 15,
                prompt_tokens_details: { cached_tokens: 8 },
                completion_tokens_details: { reasoning_tokens: 3 },
              },
            }),
          "data: [DONE]",
          "",
        ].join("\n\n"),
        {
          headers: {
            "content-type": "text/event-stream",
            "x-request-id": "request-details",
          },
        },
      ),
  });
  const r = await createRequestEngine(cfg(), transport).attempt(
    prompt,
    intent,
    signal(),
  );
  expect(r.report).toMatchObject({
    completion: "completed",
    quality: "valid",
    cost: null,
  });
  expect(r.report.evidence).toMatchObject({
    usage: {
      details: {
        "prompt_tokens_details.cached_tokens": 8,
        "completion_tokens_details.reasoning_tokens": 3,
      },
      pricingUnverified: true,
    },
    usageUnknown: true,
  });
  expect(
    usageCost(
      { inputTokens: 10, outputTokens: 5, details: { cached_tokens: 2 } },
      model,
    ),
  ).toBeNull();
});
it("F1002-PRODUCTION actual real entrypoint requires explicit profile and credential configuration before any database or provider connection", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "xyz-engine-profile-"));
  const profile = path.join(dir, "profile.json");
  writeFileSync(
    profile,
    JSON.stringify({
      workerId: "fixture-worker",
      configuration: cfg(),
      endpoint: "https://provider.invalid/v1/chat/completions",
    }),
  );
  const env = {
    PATH: process.env.PATH,
    TOOL_ADAPTER_MODE: "real",
    TOOL_ORIGIN: "https://tools.example.test",
    TOOL_AUTH_ORIGIN: "https://auth.example.test",
    TOOL_CSRF_SECRET: "a".repeat(40),
    TOOL_DELEGATION_SECRET: "b".repeat(40),
    TOOL_DATABASE_URL: "postgres://fixture:fixture@db.invalid/app",
  };
  try {
    for (const [patch, code] of [
      [{}, "TOOL_ENGINE_PROFILE_REQUIRED"],
      [{ TOOL_ENGINE_PROFILE: profile }, "MODEL_CREDENTIAL_REQUIRED"],
    ] as const) {
      const r = spawnSync(
        process.execPath,
        [
          "--import",
          path.resolve("scripts/fixture-guard.mjs"),
          "scripts/production-worker.mjs",
        ],
        { env: { ...env, ...patch }, encoding: "utf8" },
      );
      expect(r.status).not.toBe(0);
      expect(r.stderr).toContain(code);
      expect(r.stderr).not.toContain("TOOL_FIXTURE_NETWORK_DENIED");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
