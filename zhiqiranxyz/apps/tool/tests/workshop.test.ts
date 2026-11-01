import { it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { type Driver, type Json } from "@zhiqiranxyz/ai-execution";
import {
  validateInput,
  configuration,
  type PromptInput,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import {
  codePoints,
  draftIssue,
} from "../../../packages/prompt-optimizer-adapter/src/input-policy";
import { messageBudget } from "../../../packages/prompt-optimizer-adapter/src/budget.server";
import {
  prepareMessages,
  createRequestEngine,
} from "../../../packages/prompt-optimizer-adapter/src/request.server";
import { workshopConfiguration } from "../src/server/workshop.server";
import { createToolPersistence } from "../src/server/persistence.server";
import { createPromptExecutor } from "../src/server/prompt-executor.server";
import { createRuntime } from "../src/server/runtime.server";
import { readConfig } from "../src/server/auth.server";
import { model, templates, events, scripted } from "./prompt-fixtures";
const approved = {
  ...model,
  maxOutputTokens: 4096,
  contextWindowTokens: 131072,
  tokenBudgetVersion: "utf8-bytes-v1" as const,
};
const cfg = () => workshopConfiguration(approved, 100);
const input = (text = "原始任务", mode: "system" | "user" = "system") => ({
  operation: "optimize" as const,
  mode,
  prompt: text,
});
const json = (v: unknown) => v as Json;
let pg: PGlite, driver: Driver, store: ReturnType<typeof createToolPersistence>;
beforeAll(async () => {
  pg = new PGlite();
  await pg.waitReady;
  for (const f of [
    "../../../packages/ai-execution/db/001-execution.sql",
    "../db/forward/001-tool-runtime.sql",
    "../db/forward/002-control-lifecycle.sql",
    "../db/forward/003-engine-history.sql",
    "../db/forward/004-prompt-comparisons.sql",
    "../db/forward/005-prompt-assets.sql",
  ])
    await pg.exec(readFileSync(new URL(f, import.meta.url), "utf8"));
  driver = {
    transaction: (work) =>
      pg.transaction((c) => work({ query: (s, a = []) => c.query(s, a) })),
  };
});
afterAll(async () => pg.close());
beforeEach(async () => {
  await pg.exec(
    "TRUNCATE tool_delegation_grants,tool_run_events,tool_run_steps,tool_runs,tool_entitlements,tool_definitions,tool_principals,tool_lifecycle_resources,tool_resource_dependencies,tool_engine_profiles,tool_engine_switch_audit,tool_history_references,xyz_ai_usage_ledger,xyz_ai_dispatch_attempts,xyz_ai_dispatches,xyz_ai_requests,xyz_ai_policies CASCADE",
  );
  await pg.exec(
    readFileSync(
      new URL("../scripts/fixture-seed.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    readFileSync(
      new URL("../scripts/fixture-seed-03.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    "DELETE FROM tool_run_steps;DELETE FROM tool_resource_dependencies;DELETE FROM tool_lifecycle_resources;DELETE FROM tool_runs;DELETE FROM xyz_ai_requests;",
  );
  await pg.query(
    "UPDATE tool_definitions SET configuration=$1,status='enabled',published=true WHERE id='prompt-optimizer'",
    [JSON.stringify(cfg())],
  );
  await pg.exec("UPDATE tool_engine_policy SET dispatch_enabled=true");
  store = createToolPersistence(driver);
});
const create = (key = "one", value: PromptInput = input(), owner = "u1") =>
  store.workshop.create(owner, {
    operation: value.operation,
    idempotencyKey: key,
    input: json(value),
  });
const execute = (id: string, t = scripted([events()])) =>
  createPromptExecutor(store, () => t.transport).execute(id, "workshop-worker");
it("F1101-UNICODE original and output boundaries count Unicode code points without silent truncation", async () => {
  const s = "😀".repeat(20000);
  expect(codePoints(s)).toBe(20000);
  expect(() => validateInput(input(s))).not.toThrow();
  expect(() => validateInput(input(s + "😀"))).toThrow();
  expect(() => validateInput(input("\uD800"))).toThrow();
  const engine = createRequestEngine(
    cfg(),
    scripted([events(JSON.stringify({ prompt: s }))]).transport,
  );
  const result = await engine.attempt(
    input(s),
    { attemptId: "a", dispatchId: "d", providerKey: "p" },
    new AbortController().signal,
  );
  expect(result.report.quality).toBe("valid");
  expect(result.report.output).toEqual({ text: s });
});
it("F1101-LIMITS iteration test and variable limits accept exact astral boundaries and reject one code point over", () => {
  const iteration = {
    operation: "iterate" as const,
    mode: "system" as const,
    prompt: "原文",
    lastPrompt: "上一版",
    instruction: "😀".repeat(4000),
  };
  expect(() => validateInput(iteration)).not.toThrow();
  expect(() =>
    validateInput({ ...iteration, instruction: iteration.instruction + "a" }),
  ).toThrow();
  const test = {
    operation: "test" as const,
    systemPrompt: "s",
    userPrompt: "😀".repeat(8000),
  };
  expect(() => validateInput(test)).not.toThrow();
  expect(() =>
    validateInput({ ...test, userPrompt: test.userPrompt + "a" }),
  ).toThrow();
  expect(() =>
    validateInput({ ...input(), variables: { x: "😀".repeat(20000) } }),
  ).not.toThrow();
  expect(() =>
    validateInput({ ...input(), variables: { x: "😀".repeat(20000) + "x" } }),
  ).toThrow();
  expect(() =>
    validateInput({
      ...input(),
      variables: Object.fromEntries(
        Array.from({ length: 21 }, (_, i) => ["v" + i, ""]),
      ),
    }),
  ).toThrow();
  expect(
    draftIssue({
      mode: "system",
      prompt: "x",
      instruction: "",
      variables: [
        { name: "x", value: "" },
        { name: "x", value: "a" },
      ],
      testInput: "",
    }),
  ).toContain("唯一");
});
it("F1101-CONTEXT complete frozen template messages and output reserve use one conservative locked model budget", async () => {
  const prepared = await prepareMessages(cfg(), input("context"));
  const t = scripted([events()]);
  const r = await createRequestEngine(cfg(), t.transport).attempt(
    input("context"),
    { attemptId: "a", dispatchId: "d", providerKey: "p" },
    new AbortController().signal,
  );
  expect(t.calls[0].messages).toEqual(prepared.messages);
  expect(r.messagesDigest).toBe(prepared.messagesDigest);
  expect(prepared.budget?.outputReserved).toBe(4096);
  const used = prepared.budget!.inputUpperBound + 4096;
  expect(() =>
    messageBudget(
      prepared.messages,
      { ...approved, contextWindowTokens: used },
      true,
    ),
  ).not.toThrow();
  expect(() =>
    messageBudget(
      prepared.messages,
      { ...approved, contextWindowTokens: used - 1 },
      true,
    ),
  ).toThrowError("MODEL_CONTEXT_LIMIT");
});
it("F1101-EXPANSION expanded variables templates and JSON repair are budgeted before transport rather than raw text only", async () => {
  const small = configuration(
    { ...approved, maxOutputTokens: 100, contextWindowTokens: 1000 },
    templates,
    100,
  );
  await expect(
    prepareMessages(small, {
      operation: "test",
      systemPrompt: "{{x}}{{x}}",
      userPrompt: "case",
      variables: { x: "😀".repeat(100) },
    }),
  ).rejects.toMatchObject({ code: "MODEL_CONTEXT_LIMIT" });
  await expect(
    prepareMessages(small, input("short"), "😀".repeat(200)),
  ).rejects.toMatchObject({ code: "MODEL_CONTEXT_LIMIT" });
  const repeated = structuredClone(templates);
  repeated.system.content = [
    { role: "user", content: "{{{originalPrompt}}}{{{originalPrompt}}}" },
  ];
  const c = configuration(
    { ...approved, maxOutputTokens: 100, contextWindowTokens: 1000 },
    repeated,
    100,
  );
  await expect(
    prepareMessages(c, input("x".repeat(500))),
  ).rejects.toMatchObject({ code: "MODEL_CONTEXT_LIMIT" });
});
it("F1101-CONFIG missing context unknown token policy and invalid output reservation cannot open the workshop", async () => {
  expect(() => workshopConfiguration(model, 100)).toThrow();
  expect(() =>
    workshopConfiguration({ ...approved, contextWindowTokens: 4096 }, 100),
  ).toThrow();
  expect(() =>
    workshopConfiguration({ ...approved, maxOutputTokens: 0 }, 100),
  ).toThrow();
  expect(() =>
    workshopConfiguration(
      { ...approved, tokenBudgetVersion: "guess" as never },
      100,
    ),
  ).toThrow();
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(configuration(model, templates, 100)),
  ]);
  expect(await store.workshop.describe("u1")).toEqual({ ready: false });
});
it("F1101-PREFLIGHT invalid or over-context browser input allocates no run success reservation or provider attempt", async () => {
  const small = workshopConfiguration(
    { ...approved, maxOutputTokens: 100, contextWindowTokens: 1000 },
    100,
  );
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(small),
  ]);
  await expect(create("over", input("x".repeat(1000)))).rejects.toMatchObject({
    code: "MODEL_CONTEXT_LIMIT",
  });
  await expect(
    create("mismatch", { ...input(), operation: "iterate" } as PromptInput),
  ).rejects.toThrow();
  expect((await pg.query("SELECT * FROM xyz_ai_requests")).rows).toHaveLength(
    0,
  );
  expect(
    (await pg.query("SELECT * FROM xyz_ai_dispatch_attempts")).rows,
  ).toHaveLength(0);
});
it("F1101-DURABLE both system and user flows execute actual core and keep successful originals readable", async () => {
  for (const mode of ["system", "user"] as const) {
    const run = await create(mode, input("原始任务", mode));
    await execute(run.id);
    const read = await store.workshop.read("u1", run.id);
    expect(read.run.state).toBe("succeeded");
    expect(read.input).toMatchObject({ mode });
    expect(read.run.steps[0].output).toEqual({ text: "受控改写" });
    expect(await store.execution.inspect(run.id)).toMatchObject({
      success_charged: true,
    });
  }
});
it("F1101-ITERATE iteration binds the owned completed source text mode variables and immutable original in one transaction", async () => {
  const a = await create();
  await execute(a.id);
  const next = {
    operation: "iterate" as const,
    mode: "system" as const,
    prompt: "原始任务",
    lastPrompt: "受控改写",
    instruction: "更简洁",
    sourceRunId: a.id,
  };
  await expect(
    create("forge", { ...next, lastPrompt: "伪造" }),
  ).rejects.toMatchObject({ code: "ITERATION_SOURCE_MISMATCH" });
  await expect(create("other", next, "u2")).rejects.toMatchObject({
    status: 404,
  });
  const b = await create("next", next);
  await execute(b.id);
  expect((await store.workshop.read("u1", a.id)).input).toEqual(input());
  expect((await store.workshop.read("u1", b.id)).run.state).toBe("succeeded");
  expect(
    (
      await pg.query(
        "SELECT * FROM tool_resource_dependencies WHERE child_id=$1",
        [b.id],
      )
    ).rows,
  ).toHaveLength(1);
});
it("F1101-SOURCE-REVOKE deleting the iteration source after queueing prevents dispatch and stale restoration cannot revive it", async () => {
  const a = await create();
  await execute(a.id);
  const b = await create("next", {
    operation: "iterate",
    mode: "system",
    prompt: "原始任务",
    lastPrompt: "受控改写",
    instruction: "shorter",
    sourceRunId: a.id,
  });
  const node = await store.lifecycle.read("u1", "prompt-optimizer", a.id);
  const removed = await store.lifecycle.remove(
    "u1",
    "prompt-optimizer",
    a.id,
    node.revision,
  );
  const t = scripted([events()]);
  expect((await execute(b.id, t)).state).toBe("failed");
  expect(t.calls).toHaveLength(0);
  await expect(store.workshop.read("u1", b.id)).rejects.toThrow();
  await store.lifecycle.restore(
    "u1",
    "prompt-optimizer",
    a.id,
    removed.revision,
  );
  await expect(store.workshop.read("u1", b.id)).rejects.toThrow();
});
it("F1101-IDEMPOTENT an ambiguous submission confirmation returns the original run across profile changes without new dispatch", async () => {
  const a = await create();
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(
      workshopConfiguration(
        { ...approved, maxOutputTokens: 100, contextWindowTokens: 1000 },
        100,
      ),
    ),
  ]);
  expect((await create()).id).toBe(a.id);
  await expect(create("one", input("changed"))).rejects.toMatchObject({
    code: "IDEMPOTENCY_CONFLICT",
  });
  expect((await pg.query("SELECT * FROM xyz_ai_requests")).rows).toHaveLength(
    1,
  );
});
it("F1101-CANCEL-EMPTY cancellation and empty provider output never deliver a copyable success and preserve input for explicit recovery", async () => {
  const a = await create();
  await store.runs.cancel("u1", "prompt-optimizer", a.id);
  await execute(a.id);
  expect((await store.workshop.read("u1", a.id)).run.state).toBe("canceled");
  const b = await create("empty");
  await execute(b.id, scripted([events('{"prompt":" "}')]));
  const read = await store.workshop.read("u1", b.id);
  expect(read.run.state).toBe("failed");
  expect(read.run.result).toBeNull();
  expect(read.input).toMatchObject({ prompt: "原始任务" });
  expect((await store.execution.inspect(b.id)).success_charged).toBe(false);
});
it("F1101-REPAIR-BUDGET a large repair context is rejected before a second physical attempt and never resets the parent deadline", async () => {
  const c = workshopConfiguration(
    { ...approved, maxOutputTokens: 100, contextWindowTokens: 1200 },
    100,
  );
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify(c),
  ]);
  const a = await create();
  const t = scripted([events("x".repeat(600))]);
  const result = await execute(a.id, t);
  expect(result.state).toBe("failed");
  expect(t.calls).toHaveLength(1);
  expect(
    (await pg.query("SELECT * FROM xyz_ai_dispatch_attempts")).rows,
  ).toHaveLength(1);
  expect(result.error_code).toBe("MODEL_CONTEXT_LIMIT");
});
async function http() {
  const runtime = createRuntime(
    readConfig({ TOOL_ORIGIN: "http://127.0.0.1:3040" }),
    {
      ports: store.ports,
      runs: store.runs,
      workshop: store.workshop,
      store: store.grants,
    },
  );
  const token = runtime.authority!.login("u1");
  const headers = {
    cookie: "zr_xyz_session=" + token,
    origin: "http://127.0.0.1:3040",
    "content-type": "application/json",
  };
  const session = await (
    await runtime.api(
      new Request("http://127.0.0.1:3040/api/auth/session", { headers }),
    )
  ).json();
  return {
    runtime,
    headers: { ...headers, "x-csrf-token": session.data.csrfToken },
  };
}
it("F1101-HTTP authenticated CSRF protected writes accept 20000 astral code points beyond the former 16KB envelope", async () => {
  const { runtime, headers } = await http();
  const payload = {
    operation: "optimize",
    idempotencyKey: "wide",
    input: input("😀".repeat(20000)),
  };
  const path = "http://127.0.0.1:3040/api/prompt-workshop/runs";
  expect(
    (
      await runtime.api(
        new Request(path, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }),
      )
    ).status,
  ).toBe(202);
  const bad = { ...headers, origin: "https://evil.invalid" };
  expect(
    (
      await runtime.api(
        new Request(path, {
          method: "POST",
          headers: bad,
          body: JSON.stringify(payload),
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        new Request(path, {
          method: "POST",
          headers,
          body: " ".repeat(512001),
        }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(path, {
          method: "POST",
          headers,
          body: JSON.stringify({ ...payload, userId: "u2" }),
        }),
      )
    ).status,
  ).toBe(400);
});
it("F1101-READ-AUTH resume reads check current owner tool and lifecycle without exposing frozen model configuration", async () => {
  const a = await create();
  await execute(a.id);
  const { runtime, headers } = await http();
  const res = await runtime.api(
    new Request("http://127.0.0.1:3040/api/prompt-workshop/runs/" + a.id, {
      headers,
    }),
  );
  expect(res.status).toBe(200);
  const body = await res.text();
  expect(body).not.toContain("modelConfigDigest");
  await expect(store.workshop.read("u2", a.id)).rejects.toMatchObject({
    status: 404,
  });
  const page = await runtime.page(
    new Request("http://127.0.0.1:3040/prompt-optimizer", { headers }),
    "/prompt-optimizer",
    a.id,
  );
  expect(page.workshop).toMatchObject({
    ready: true,
    resumeId: a.id,
    maxOutputTokens: 4096,
  });
  await pg.query("UPDATE tool_runs SET input=$2 WHERE id=$1", [
    a.id,
    JSON.stringify(input("tampered")),
  ]);
  await expect(store.workshop.read("u1", a.id)).rejects.toMatchObject({
    code: "STORED_INPUT_INTEGRITY",
  });
  await pg.query("UPDATE tool_runs SET input=$2 WHERE id=$1", [
    a.id,
    JSON.stringify(input()),
  ]);
  await pg.query("UPDATE tool_run_steps SET output=$2 WHERE run_id=$1", [
    a.id,
    JSON.stringify({ text: "tampered" }),
  ]);
  await expect(store.workshop.read("u1", a.id)).rejects.toMatchObject({
    code: "HISTORICAL_OUTPUT_DIGEST_MISMATCH",
  });
});
it("F1101-RUNNER optimization remains admitted after source-bound full F10 and unsupported subtasks stay closed", async () => {
  const { parseArguments, assertPrerequisites, selectedSubtasks } =
    await import(new URL("../scripts/stage-policy.mjs", import.meta.url).href);
  expect(parseArguments(["F", "--task", "L2-F11-01"]).mode).toBe("fixture");
  for (const task of ["L2-F11-04"])
    expect(() => parseArguments(["F", "--task", task])).toThrow();
  expect(selectedSubtasks("L2-F11-01")).toEqual(["L2-F11-01"]);
  const registry = JSON.parse(
    readFileSync(
      new URL("../acceptance/prerequisites.json", import.meta.url),
      "utf8",
    ),
  );
  expect(
    assertPrerequisites(
      registry,
      (f: string) => readFileSync(new URL("../../../" + f, import.meta.url)),
      () => true,
      "L2-F11-01",
    ),
  ).toEqual(["L1-G-F", "L2-F09", "L2-F10"]);
});
