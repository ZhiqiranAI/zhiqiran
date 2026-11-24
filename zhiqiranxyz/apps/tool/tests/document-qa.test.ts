import quality from "../acceptance/document-qa-cases.v1.json";
import { verifyQaCase } from "../acceptance/document-qa-quality.mjs";

import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { digest, type Driver } from "@zhiqiranxyz/ai-execution";
import {
  createDocumentQaWorker,
  readQaCitations,
} from "../src/server/document-qa-worker.server";
import type {
  EngineTransport,
  TransportEvent,
} from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import {
  documentQaExecution,
  encodeCourseSource,
  maxDocumentBytes,
} from "../../../packages/tool-contracts/src/document-qa";
import {
  verifyDocumentQaSignature,
  documentQaBridgeSecret,
} from "../../../packages/tool-contracts/src/document-qa-auth.server";
import { createToolPersistence } from "../src/server/persistence.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  createFixtureAuthority,
  csrfToken,
  readConfig,
  safeReturnTo,
} from "../src/server/auth.server";
import { createCourseQaResolver } from "../src/server/qa-course.server";
import { uploadText } from "../src/server/document-qa.server";
import { definitions, ToolError } from "@zhiqiranxyz/tool-contracts";

let pg: PGlite;
let driver: Driver;
let store: ReturnType<typeof createToolPersistence>;
let runtime: ReturnType<typeof createRuntime>;
let authority: ReturnType<typeof createFixtureAuthority>;
let allowed = true;
let clock: number;
const now = () => clock;
const config = readConfig({ TOOL_ADAPTER_MODE: "fixture" });
const tool = "/api/tools/document-qa";
const reference = encodeCourseSource({
  subjectId: "study",
  blockId: "study.text.body",
  enrollmentId: "study-u1",
});
const files = [
  "../../../packages/ai-execution/db/001-execution.sql",
  ...[
    "001-tool-runtime",
    "002-control-lifecycle",
    "003-engine-history",
    "004-prompt-comparisons",
    "005-prompt-assets",
    "006-document-qa",
  ].map((n) => "../db/forward/" + n + ".sql"),
];
async function sql(s: string) {
  return (await pg.query(s)).rows;
}
async function request(
  path: string,
  method = "GET",
  body?: BodyInit,
  owner = "u1",
  extra: Record<string, string> = {},
) {
  const token = authority.login(owner);
  return runtime.api(
    new Request(config.origin + path, {
      method,
      body,
      headers: {
        cookie: "zr_xyz_session=" + token,
        origin: config.origin,
        "x-csrf-token": csrfToken(token, config),
        "content-type": "application/json",
        ...extra,
      },
    }),
  );
}
const source = (text = "合成课程材料") => ({ kind: "text", text });
const create = (
  sources: unknown[],
  idempotencyKey = randomUUID(),
  owner = "u1",
  question = "依据是什么？",
) =>
  request(
    tool + "/runs",
    "POST",
    JSON.stringify({
      operation: "qa",
      idempotencyKey,
      input: { question, sources },
    }),
    owner,
  );
const upload = (name: string, value: BodyInit, owner = "u1") =>
  request(
    tool + "/assets?name=" + encodeURIComponent(name),
    "POST",
    value,
    owner,
    { "content-type": "application/octet-stream" },
  );

beforeAll(async () => {
  pg = new PGlite();
  for (const file of files)
    await pg.exec(await readFile(new URL(file, import.meta.url), "utf8"));
  driver = {
    transaction: (work) =>
      pg.transaction((c) =>
        work({ query: (s, args = []) => c.query(s, args) }),
      ),
  };
});
afterAll(() => pg.close());
beforeEach(async () => {
  await pg.exec(
    "TRUNCATE tool_principals,tool_definitions,xyz_ai_requests,xyz_ai_policies,xyz_ai_usage_ledger CASCADE",
  );
  for (const file of [
    "fixture-seed.sql",
    "fixture-seed-03.sql",
    "fixture-seed-qa.sql",
  ])
    await pg.exec(
      await readFile(new URL("../scripts/" + file, import.meta.url), "utf8"),
    );
  clock = Date.now();
  store = createToolPersistence(driver, now, { requireDocumentQa: true });
  authority = createFixtureAuthority();
  allowed = true;
  const transport: typeof fetch = async (url, init) => {
    expect(String(url)).toBe(
      "http://127.0.0.1:3020/api/internal/document-qa/source",
    );
    expect(init?.redirect).toBe("error");
    const payload = String(init?.body);
    expect(
      verifyDocumentQaSignature(
        documentQaBridgeSecret("fixture"),
        payload,
        new Headers(init?.headers).get("x-document-qa-signature")!,
      ),
    ).toBe(true);
    const data = JSON.parse(payload);
    expect(data.source).toMatchObject({
      subjectId: "study",
      blockId: "study.text.body",
    });
    if (!allowed || data.ownerId !== "u1")
      return new Response(null, { status: 403 });
    return Response.json({
      data: { ownerId: "u1", size: 18, sha256: "b".repeat(64) },
    });
  };
  runtime = createRuntime(config, {
    authority,
    ports: store.ports,
    runs: store.runs,
    lifecycle: store.lifecycle,
    assets: store.assets,
    history: store.history,
    documentQa: store.documentQa,
    resolveQaCourse: createCourseQaResolver("fixture", {}, transport),
  });
});
it("F0401-RUN independent input uses shared persisted run history idempotency and cancellation without model dispatch", async () => {
  const key = randomUUID();
  const r = await create([source()], key);
  expect(r.status).toBe(202);
  const { data } = await r.json();
  expect(data).toMatchObject({
    toolId: "document-qa",
    state: "queued",
    operation: "qa",
  });
  expect((await (await create([source()], key)).json()).data.id).toBe(data.id);
  expect((await create([source("变更内容")], key)).status).toBe(409);
  expect((await request(tool + "/runs/" + data.id)).status).toBe(200);
  expect(
    (await request(tool + "/runs/" + data.id, "GET", undefined, "u2")).status,
  ).toBe(404);
  expect(
    (await request("/api/tools/prompt-optimizer/runs/" + data.id)).status,
  ).toBe(404);
  expect((await request(tool + "/runs/sample-prompt-run")).status).toBe(404);
  const list = await (await request(tool + "/runs")).json();
  expect(list.data.some((item: { id: string }) => item.id === data.id)).toBe(
    true,
  );
  const page = new Request(
    config.origin + "/prompt-optimizer/runs/" + data.id,
    {
      headers: { cookie: "zr_xyz_session=" + authority.login("u1") },
    },
  );
  await expect(
    runtime.page(page, "/prompt-optimizer/runs/" + data.id),
  ).rejects.toThrow("NOT_FOUND");
  const read = await store.runs.read("u1", "document-qa", data.id);
  expect(read.state).toBe("queued");
  expect(await sql("SELECT id FROM xyz_ai_dispatches")).toEqual([]);
  expect(await store.runs.cancel("u1", "document-qa", data.id)).toMatchObject({
    state: "canceled",
  });
});
it("F0401-ASSET private upload download ownership and atomic reclaim revoke dependent run", async () => {
  const bytes = "资料\r\n<script>inert</script>\n";
  const added = await upload("私有资料.md", bytes);
  expect(added.status).toBe(201);
  const { data: asset } = await added.json();
  const url = tool + "/assets/" + asset.id;
  const download = await request(url);
  expect(download.headers.get("content-disposition")).toContain("attachment");
  expect(download.headers.get("content-security-policy")).toBe("sandbox");
  expect(await download.text()).toBe(bytes);
  expect((await request(url, "GET", undefined, "u2")).status).toBe(404);
  expect(
    (await create([{ kind: "asset", id: asset.id }], randomUUID(), "u2"))
      .status,
  ).toBe(404);
  const run = (await (await create([{ kind: "asset", id: asset.id }])).json())
    .data;
  expect(
    (await request(url, "DELETE", JSON.stringify({ expectedRevision: 2 })))
      .status,
  ).toBe(409);
  expect(
    (await request(url, "DELETE", JSON.stringify({ expectedRevision: 1 })))
      .status,
  ).toBe(200);
  expect(await sql("SELECT id FROM tool_storage_objects")).toEqual([]);
  expect((await request(url)).status).toBe(404);
  expect((await request(tool + "/runs/" + run.id)).status).toBe(404);
  expect(
    await sql(
      "SELECT state,error_code FROM xyz_ai_requests WHERE operation='qa'",
    ),
  ).toEqual([{ state: "failed", error_code: "AUTHORIZATION_REVOKED" }]);
});
it("F0401-LIMIT bytes formats encoding aggregate and context are rejected without truncation", async () => {
  expect((await upload("wrong.pdf", "valid UTF-8")).status).toBe(400);
  expect((await upload("bad.txt", new Uint8Array([0xc3, 0x28]))).status).toBe(
    400,
  );
  expect((await upload("null.txt", "a\0b")).status).toBe(400);
  expect(
    (await upload("too-big.md", "x".repeat(maxDocumentBytes + 1))).status,
  ).toBe(413);
  const assets = [];
  for (const name of ["a.txt", "b.txt", "c.txt"]) {
    const r = await upload(name, "x".repeat(maxDocumentBytes));
    expect(r.status).toBe(201);
    const { data } = await r.json();
    assets.push({ kind: "asset", id: data.id });
  }
  expect((await create(assets)).status).toBe(413);
  const context = await create(assets.slice(0, 1));
  expect((await context.json()).error.code).toBe("DOCUMENT_CONTEXT_LIMIT");
  expect((await create([source(), source(), source(), source()])).status).toBe(
    400,
  );
  expect(
    (await create([{ kind: "url", url: "https://unsafe.invalid" }])).status,
  ).toBe(400);
  expect(
    await sql("SELECT id FROM xyz_ai_requests WHERE operation='qa'"),
  ).toEqual([]);
});
it("F0401-COURSE canonical practice link is verified by the authority and only source identity is persisted", async () => {
  expect(
    safeReturnTo("/document-qa?course=" + reference, config, definitions),
  ).toContain(reference);
  expect(() =>
    safeReturnTo("/prompt-optimizer?course=" + reference, config, definitions),
  ).toThrow();
  expect(() =>
    safeReturnTo("/document-qa?course=bad", config, definitions),
  ).toThrow();
  expect(
    (
      await create([
        { kind: "course", ref: reference, sha256: "0".repeat(64), size: 1 },
      ])
    ).status,
  ).toBe(400);
  expect(
    (await create([{ kind: "course", ref: reference }], randomUUID(), "u2"))
      .status,
  ).toBe(403);
  const r = await create([{ kind: "course", ref: reference }]);
  expect(r.status).toBe(202);
  expect(
    await sql("SELECT kind,sha256,size_bytes FROM tool_qa_run_sources"),
  ).toEqual([{ kind: "course", sha256: "b".repeat(64), size_bytes: 18 }]);
  expect(await sql("SELECT id FROM tool_storage_objects")).toEqual([]);
  allowed = false;
  expect((await create([{ kind: "course", ref: reference }])).status).toBe(403);
});
it("F0401-BOUNDARY csrf publishing entitlement and worker guards fail closed", async () => {
  expect(
    (
      await request(tool + "/assets?name=a.txt", "POST", "valid", "u1", {
        "content-type": "text/plain",
        "x-csrf-token": "wrong",
      })
    ).status,
  ).toBe(403);
  const { data } = await (await create([source()])).json();
  await expect(
    store.execution.claim(
      data.id,
      "qa-worker",
      "qa-intake-fixture",
      "document-qa-intake-v1",
    ),
  ).rejects.toThrow("DOCUMENT_QA_WORKER_PENDING");
  await pg.exec(
    "UPDATE tool_definitions SET published=false WHERE id='document-qa'",
  );
  expect((await request(tool + "/assets")).status).toBe(404);
  expect((await create([source()])).status).toBe(404);
  await pg.exec(
    "UPDATE tool_definitions SET published=true,configuration='{}' WHERE id='document-qa'",
  );
  expect((await create([source()])).status).toBe(501);
  expect(await sql("SELECT id FROM xyz_ai_dispatches")).toEqual([]);
});
it("F0401-STREAM actual upload stream byte limit and split UTF-8 hold across chunk boundaries", async () => {
  const request = (chunks: Uint8Array[]) =>
    new Request("http://127.0.0.1:3040/upload", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: new ReadableStream({
        start(c) {
          for (const b of chunks) c.enqueue(b);
          c.close();
        },
      }),
      duplex: "half",
    } as RequestInit);
  const bytes = Buffer.from("事实");
  expect(
    await uploadText(
      request([bytes.subarray(0, 2), bytes.subarray(2)]),
      "a.txt",
    ),
  ).toBe("事实");
  await expect(
    uploadText(
      request([
        new Uint8Array(maxDocumentBytes).fill(65),
        new Uint8Array([65]),
      ]),
      "a.txt",
    ),
  ).rejects.toThrow("DOCUMENT_TOO_LARGE");
});

async function execution(
  send: EngineTransport["send"],
  course = async (): Promise<{
    text: string;
    size: number;
    sha256: string;
  }> => {
    throw Error("unexpected course read");
  },
) {
  const model = {
    provider: "qa-fixture",
    modelId: "qa-model",
    temperature: 0,
    maxOutputTokens: 1024,
    contextWindowTokens: 32768,
    tokenBudgetVersion: "utf8-bytes-v1" as const,
    price: {
      version: "fixture-price-v1",
      inputMicrosPerMillion: 1000000,
      outputMicrosPerMillion: 2000000,
    },
  };
  const configuration = {
    engineBuild: "qa-extract-v1",
    adapterVersion: documentQaExecution,
    upstreamCommit: "local",
    templateVersion: "qa-extract-v1",
    modelConfigDigest: digest(model),
    messageAssemblyVersion: documentQaExecution,
    schemaVersion: "document-qa-result-v1",
    provider: model.provider,
    safeIdempotency: false,
    priceVersion: model.price.version,
    maxCost: 10,
    model,
  };
  await pg.query(
    "UPDATE tool_definitions SET configuration=$1::jsonb WHERE id='document-qa'",
    [JSON.stringify(configuration)],
  );
  const workerStore = createToolPersistence(driver, now, {
    requireDocumentQa: true,
    documentQaWorker: true,
  });
  const worker = () =>
    createDocumentQaWorker(
      workerStore,
      configuration,
      { provider: model.provider, safeIdempotency: false, sdkRetries: 0, send },
      course,
      "worker-test",
    );
  return {
    worker,
    workerStore,
    configuration,
    citations: (owner: string, id: string) =>
      readQaCitations(store, owner, id, course),
  };
}

async function* completion(value: unknown): AsyncGenerator<TransportEvent> {
  yield { type: "sent", physicalAttempt: 1 };
  yield { type: "delta", text: JSON.stringify(value) };
  yield { type: "finish", reason: "stop" };
  yield { type: "end", requestId: "request-qa", operationId: "operation-qa" };
}
const quote = "合成课程材料";
const cited = { status: "answered", citations: [{ source: 1, quote }] };
async function runId(sources: unknown[] = [source()]) {
  const r = await create(sources);
  expect(r.status).toBe(202);
  return (await r.json()).data.id as string;
}
async function detail(id: string) {
  return (await (await request(tool + "/runs/" + id)).json()).data;
}

it("F0402-ANSWER persists verified citation positions and reads excerpts only for the owner", async () => {
  const intake = await create([source()], randomUUID(), "u2");
  const intakeId = (await intake.json()).data.id;
  let calls = 0;

  const { worker, citations } = await execution(async function* (request) {
    calls++;
    expect(JSON.parse(request.messages[1].content).documents).toEqual([
      { source: 1, text: quote },
    ]);
    yield* completion(cited);
  });
  const key = randomUUID();
  const created = await create([source()], key);
  expect(created.status).toBe(202);
  const id = (await created.json()).data.id;
  const replay = await create([source()], key);
  expect((await replay.json()).data.id).toBe(id);
  expect((await detail(id)).state).toBe("queued");
  expect(await worker().tick()).toBe("succeeded");
  expect(await worker().tick()).toBe("IDLE");
  const result = await detail(id);
  expect(result.steps[0].output).toEqual({
    schema: "document-qa-result-v1",
    status: "answered",
    citations: [{ source: 1, start: 0, end: quote.length }],
  });
  expect(JSON.stringify(result.steps[0].output)).not.toContain(quote);
  expect(await citations("u1", id)).toEqual([{ source: 1, text: quote }]);
  await expect(citations("u2", id)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  expect(
    (
      await (
        await request(tool + "/runs/" + intakeId, "GET", undefined, "u2")
      ).json()
    ).data.state,
  ).toBe("queued");
  expect(calls).toBe(1);
});

it.each([
  ["insufficient", { status: "insufficient", citations: [] }, "succeeded"],
  [
    "conflict",
    {
      status: "conflict",
      citations: [
        { source: 1, quote },
        { source: 2, quote: "相反材料" },
      ],
    },
    "succeeded",
  ],
  [
    "fabrication",
    { status: "answered", citations: [{ source: 1, quote: "无此原文" }] },
    "failed",
  ],
  [
    "single source conflict",
    {
      status: "conflict",
      citations: [
        { source: 1, quote },
        { source: 1, quote: "材料" },
      ],
    },
    "failed",
  ],
  ["extra answer", { ...cited, answer: "unverified" }, "failed"],
] as const)(
  "F0402-RESULT %s uses strict extractive result validation",
  async (_, result, state) => {
    const { worker } = await execution(() => completion(result));
    const id = await runId([source(), source("相反材料")]);
    expect(await worker().tick()).toBe(state);
    expect((await detail(id)).steps[0].output?.status ?? null).toBe(
      state === "succeeded" ? result.status : null,
    );
  },
);

it("F0402-UNKNOWN unknown send remains query-only after worker restart", async () => {
  let calls = 0;
  const send: EngineTransport["send"] = async function* () {
    calls++;
    yield { type: "sent", physicalAttempt: 1 };
    yield { type: "delta", text: JSON.stringify(cited) };
  };
  const { worker } = await execution(send);
  const id = await runId();
  expect(await worker().tick()).toBe("uncertain");
  const ledger = async () =>
    (await pg.query(
      `SELECT d.cost_actual::int AS cost,d.cost_reserved::int AS reserved,a.seat_held,r.success_charged
       FROM xyz_ai_dispatches d JOIN xyz_ai_requests r ON r.id=d.request_id
       JOIN xyz_ai_dispatch_attempts a ON a.dispatch_id=d.id WHERE r.id=$1`,
      [id],
    )).rows;
  const before = await ledger();
  expect(before).toEqual([
    { cost: null, reserved: 10, seat_held: true, success_charged: false },
  ]);
  const restarted = await execution(send);
  expect(await restarted.worker().tick()).toBe("IDLE");
  expect((await detail(id)).state).toBe("uncertain");
  expect((await detail(id)).steps[0].output).toBeNull();
  expect(await ledger()).toEqual(before);
  expect(calls).toBe(1);
});

it("F0402-CANCEL cancellation fences a late complete response and keeps one dispatch", async () => {
  let reached!: () => void, resume!: () => void;
  const sending = new Promise<void>((resolve) => {
    reached = resolve;
  });
  const release = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const { worker } = await execution(async function* () {
    reached();
    await release;
    yield* completion(cited);
  });
  const id = await runId();
  const running = worker().tick();
  await Promise.race([
    sending,
    running.then((state) => {
      throw Error("early worker exit: " + state);
    }),
  ]);
  try {
    expect((await detail(id)).state).toBe("running");
    await store.runs.cancel("u1", "document-qa", id);
  } finally {
    resume();
  }
  expect(await running).toBe("canceled");
  expect((await detail(id)).steps[0].output).toBeNull();
  expect(await sql("SELECT id FROM xyz_ai_dispatches")).toHaveLength(1);
});

it("F0402-SOURCE deleted private asset cannot be read as a citation", async () => {
  const { worker, citations } = await execution(() => completion(cited));
  const asset = (await (await upload("private.txt", quote)).json()).data;
  const id = await runId([{ kind: "asset", id: asset.id }]);
  expect(await worker().tick()).toBe("succeeded");
  expect(await citations("u1", id)).toEqual([{ source: 1, text: quote }]);
  await store.documentQa.remove("u1", asset.id, asset.revision);
  await expect(citations("u1", id)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  expect(await worker().tick()).toBe("IDLE");
});

it("F0402-COURSE source permissions are rechecked before dispatch and before result delivery", async () => {
  let calls = 0;
  const live = () =>
    allowed
      ? Promise.resolve({
          text: quote,
          size: Buffer.byteLength(quote),
          sha256: createHash("sha256").update(quote).digest("hex"),
        })
      : Promise.reject(new Error("revoked"));
  runtime = createRuntime(config, {
    authority,
    ports: store.ports,
    runs: store.runs,
    documentQa: store.documentQa,
    resolveQaCourse: live,
  });
  const { worker, citations } = await execution(async function* () {
    calls++;
    allowed = false;
    yield* completion(cited);
  }, live);
  const ref = [{ kind: "course", ref: reference }];
  const blocked = await runId(ref);
  allowed = false;
  expect(await worker().tick()).toBe("failed");
  expect(calls).toBe(0);
  expect((await detail(blocked)).state).toBe("failed");
  allowed = true;
  const revokedDuringSend = await runId(ref);
  expect(await worker().tick()).toBe("failed");
  expect(calls).toBe(1);
  expect((await detail(revokedDuringSend)).steps[0].output).toBeNull();
  await expect(citations("u1", revokedDuringSend)).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
});

it("F0402-CONTEXT escaped request over the frozen model limit fails before dispatch", async () => {
  const { worker } = await execution(async function* () {
    throw Error("unexpected dispatch");
  });
  const id = await runId([source("\\".repeat(20000))]);
  expect(await worker().tick()).toBe("failed");
  expect(await sql("SELECT id FROM xyz_ai_dispatches")).toHaveLength(0);
  expect((await detail(id)).steps[0].output).toBeNull();
});

async function* temporarilyRejected(): AsyncGenerator<TransportEvent> {
  yield { type: "sent", physicalAttempt: 1 };
  yield { type: "not_accepted", temporary: true, requestId: "rate-limited" };
}

it("F0403-RETRY temporary rejection resumes once under one logical dispatch with verified usage cost", async () => {
  let calls = 0;
  const keys: string[] = [];
  const { worker } = await execution(async function* (req) {
    keys.push(req.providerKey);
    if (++calls === 1) yield* temporarilyRejected();
    else
      for await (const event of completion(cited)) {
        if (event.type === "end")
          yield {
            type: "usage",
            usage: { inputTokens: 3, outputTokens: 2, totalTokens: 5 },
          };
        yield event;
      }
  });
  await runId();
  expect(await worker().tick()).toBe("succeeded");
  expect(calls).toBe(2);
  expect(keys[0]).toBe(keys[1]);
  expect(
    await sql(
      "SELECT safe_resume,outcome FROM xyz_ai_dispatch_attempts ORDER BY safe_resume",
    ),
  ).toEqual([
    { safe_resume: false, outcome: "not_accepted_temporary" },
    { safe_resume: true, outcome: "valid" },
  ]);
  const rows = await sql(
    "SELECT cost_actual::int AS cost,cost_reserved::int AS reserved FROM xyz_ai_dispatches",
  );
  expect(rows).toEqual([{ cost: 7, reserved: 0 }]);
  expect(
    await sql("SELECT id FROM xyz_ai_requests WHERE success_charged"),
  ).toHaveLength(1);
});

it("F0403-RETRY-LIMIT second temporary rejection ends execution without a third attempt", async () => {
  const { worker } = await execution(temporarilyRejected);
  await runId();
  expect(await worker().tick()).toBe("failed");
  expect(await worker().tick()).toBe("IDLE");
  expect(await sql("SELECT id FROM xyz_ai_dispatch_attempts")).toHaveLength(2);
  expect(
    await sql("SELECT id FROM xyz_ai_requests WHERE success_charged"),
  ).toHaveLength(0);
});

it("F0403-FENCE a restarted worker resumes verified rejection under a new lease and fences the old lease", async () => {
  const { worker, workerStore, configuration } = await execution(() =>
    completion(cited),
  );
  const id = await runId();
  const lease = await workerStore.execution.claim(
    id,
    "old-qa",
    configuration.engineBuild,
    configuration.adapterVersion,
  );
  const attempt = await workerStore.execution.prepare(lease, {
    step: "main",
    mode: "normal",
  });
  await workerStore.execution.record(lease, attempt.attemptId, {
    completion: "not_accepted",
    temporary: true,
    cost: 0,
    receiptId: "rejection",
  });
  clock += 16000;
  expect(await worker().tick()).toBe("succeeded");
  await expect(workerStore.execution.heartbeat(lease)).rejects.toMatchObject({
    code: "STALE_LEASE",
  });
  expect(
    await sql(
      "SELECT lease_epoch,safe_resume FROM xyz_ai_dispatch_attempts ORDER BY lease_epoch",
    ),
  ).toEqual([
    { lease_epoch: 1, safe_resume: false },
    { lease_epoch: 2, safe_resume: true },
  ]);
});

it("F0403-BILLING unverified usage keeps the shared reservation even after valid output", async () => {
  const { worker } = await execution(async function* () {
    for await (const event of completion(cited)) {
      if (event.type === "end")
        yield {
          type: "usage",
          usage: { inputTokens: 3, outputTokens: 2, pricingUnverified: true },
        };
      yield event;
    }
  });
  await runId();
  expect(await worker().tick()).toBe("succeeded");
  expect(
    await sql(
      "SELECT cost_actual::int AS cost,cost_reserved::int AS reserved FROM xyz_ai_dispatches",
    ),
  ).toEqual([{ cost: null, reserved: 10 }]);
});

async function promptRun() {
  await pg.query(
    "UPDATE tool_definitions SET status='enabled',configuration=$1::jsonb WHERE id='prompt-optimizer'",
    [
      JSON.stringify({
        engineBuild: "fixture-prompt",
        adapterVersion: "fixture-prompt-v1",
        upstreamCommit: "fixture-only",
        templateVersion: "v1",
        modelConfigDigest: "model-v1",
        messageAssemblyVersion: "v1",
        schemaVersion: "v1",
        provider: "fixture-prompt",
        safeIdempotency: false,
        priceVersion: "fixture-price-v1",
        maxCost: 10,
      }),
    ],
  );
  return store.runs.create("u1", "prompt-optimizer", {
    operation: "optimize",
    idempotencyKey: randomUUID(),
    input: { text: "synthetic" },
  });
}

it("F0403-SHARED prompt and QA share category concurrency and six-request frequency", async () => {
  await execution(() => completion(cited));
  const prompt = await promptRun();
  expect((await (await create([source()])).json()).error.code).toBe(
    "CATEGORY_CONCURRENCY",
  );
  await store.runs.cancel("u1", "prompt-optimizer", prompt.id);
  for (let i = 0; i < 5; i++) {
    const id = await runId();
    await store.runs.cancel("u1", "document-qa", id);
  }
  expect((await (await create([source()])).json()).error.code).toBe(
    "REQUEST_RATE",
  );
});

it("F0403-QUOTA QA honors a prompt success and dispatch charge in shared policy", async () => {
  const { worker } = await execution(() => completion(cited));
  const prompt = await promptRun();
  const lease = await store.execution.claim(
    prompt.id,
    "fixture-prompt-worker",
    "fixture-prompt",
    "fixture-prompt-v1",
  );
  const intent = await store.execution.prepare(lease, {
    step: "main",
    mode: "normal",
  });
  await store.execution.record(lease, intent.attemptId, {
    completion: "completed",
    quality: "valid",
    receiptId: "prompt-receipt",
    providerOperationId: "prompt-operation",
    cost: 10,
    output: { text: "fixture" },
  });
  await pg.exec("UPDATE xyz_ai_policies SET tool_success=1");
  expect((await (await create([source()])).json()).error.code).toBe(
    "SUCCESS_QUOTA",
  );
  await pg.exec("UPDATE xyz_ai_policies SET tool_success=10");
  const id = await runId();
  await pg.exec("UPDATE xyz_ai_policies SET daily_budget=10");
  expect(await worker().tick()).toBe("failed");
  expect((await store.execution.inspect(id)).error_code).toBe("DAILY_BUDGET");
  await pg.exec(
    "UPDATE xyz_ai_policies SET daily_budget=1000, tool_attempts=1",
  );
  const blocked = await runId();
  expect(await worker().tick()).toBe("failed");
  expect((await store.execution.inspect(blocked)).error_code).toBe(
    "DISPATCH_QUOTA",
  );
  expect(await sql("SELECT id FROM xyz_ai_dispatch_attempts")).toHaveLength(1);
});

for (const test of quality.cases)
  it("F0403-CASE " + test.id + " " + test.name, async () => {
    let calls = 0;
    const course = async (owner = "u1") => {
      if (!allowed || owner !== "u1")
        throw new ToolError("COURSE_SOURCE_UNAVAILABLE", 403);
      const text = test.texts[0];
      return {
        text,
        size: Buffer.byteLength(text),
        sha256: createHash("sha256").update(text).digest("hex"),
      };
    };
    const { worker } = await execution(async function* (request) {
      calls++;
      expect(JSON.parse(request.messages[1].content)).toEqual({
        question: test.question,
        documents: test.texts.map((text, index) => ({
          source: index + 1,
          text,
        })),
      });
      yield* completion({
        status: test.expected,
        citations: test.quotes ?? [],
      });
    }, course);
    runtime = createRuntime(config, {
      authority,
      ports: store.ports,
      runs: store.runs,
      documentQa: store.documentQa,
      resolveQaCourse: course,
    });
    let submitted: Response;
    switch (test.denial) {
      case "foreign-asset": {
        const asset = (
          await (await upload("fixture.txt", test.texts[0])).json()
        ).data;
        submitted = await create(
          [{ kind: "asset", id: asset.id }],
          randomUUID(),
          "u2",
          test.question,
        );
        expect(submitted.status).toBe(404);
        break;
      }
      case "foreign-course":
        submitted = await create(
          [{ kind: "course", ref: reference }],
          randomUUID(),
          "u2",
          test.question,
        );
        expect(submitted.status).toBe(403);
        break;
      case "revoked-course":
        submitted = await create(
          [{ kind: "course", ref: reference }],
          randomUUID(),
          "u1",
          test.question,
        );
        allowed = false;
        break;
      default:
        submitted = await create(
          test.texts.map(source),
          randomUUID(),
          "u1",
          test.question,
        );
    }
    let result = null;
    let denied = submitted.status === 403 || submitted.status === 404;
    if (submitted.status === 202) {
      const id = (await submitted.json()).data.id;
      await worker().tick();
      result = (await detail(id)).steps[0].output;
      const row = await store.execution.inspect(id);
      denied = row.state === "failed" && row.error_code === "QA_SOURCE_CHANGED";
    }
    const dispatches = (await sql("SELECT id FROM xyz_ai_dispatch_attempts"))
      .length;
    expect(dispatches).toBe(calls);
    expect(verifyQaCase(test, { result, denied, dispatches })).toBe(true);
    if (result?.citations.length)
      expect(
        verifyQaCase(test, {
          result: {
            ...result,
            citations: [{ source: 1, start: 0, end: 99999 }],
          },
          denied,
          dispatches,
        }),
      ).toBe(false);
  });
