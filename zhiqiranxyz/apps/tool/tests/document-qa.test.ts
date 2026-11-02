import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import type { Driver } from "@zhiqiranxyz/ai-execution";
import {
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
import { definitions } from "@zhiqiranxyz/tool-contracts";

let pg: PGlite;
let driver: Driver;
let store: ReturnType<typeof createToolPersistence>;
let runtime: ReturnType<typeof createRuntime>;
let authority: ReturnType<typeof createFixtureAuthority>;
let allowed = true;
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
  store = createToolPersistence(driver, Date.now, { requireDocumentQa: true });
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
  const page = new Request(config.origin + "/prompt-optimizer/runs/" + data.id, {
    headers: { cookie: "zr_xyz_session=" + authority.login("u1") },
  });
  await expect(runtime.page(page, "/prompt-optimizer/runs/" + data.id)).rejects.toThrow("NOT_FOUND");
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
