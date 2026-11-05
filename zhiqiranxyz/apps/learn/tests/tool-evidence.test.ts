import { createStudy } from "../src/server/study.server";
import { manifestFor } from "./study-fixture";
import { createRetestWorker } from "../src/server/retest-worker.server";
import {
  applyIdentityEvent,
  operationsCommand,
  toolIdentityRelay,
} from "../src/server/operations.server";
import { runRetention } from "../src/server/recovery.server";
import { runToolRetention } from "../../tool/src/server/retention.server";
import { learnEvidencePath } from "../../../packages/tool-contracts/src/evidence-bridge.server";
import { createCourseQaResolver } from "../../tool/src/server/qa-course.server";
import { encodeCourseSource } from "../../../packages/tool-contracts/src/document-qa";
import { ownerEvidenceExport } from "../src/server/owner-evidence-export.server";

import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import { Readable } from "node:stream";
import { EMPTY_ASSISTANCE } from "../../../packages/core/src/courses/attempts";

import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Driver } from "../../../packages/ai-execution/src/index";
import { createToolPersistence } from "../../tool/src/server/persistence.server";
import { createRuntime as toolRuntime } from "../../tool/src/server/runtime.server";
import {
  createFixtureAuthority as toolAuth,
  readConfig as toolConfig,
  csrfToken as toolCsrf,
} from "../../tool/src/server/auth.server";
import { prepareQa } from "../../tool/src/server/document-qa.server";
import { createRuntime as learnRuntime } from "../src/server/runtime.server";
import {
  createFixtureAuthority as learnAuth,
  readConfig as learnConfig,
  csrfToken as learnCsrf,
} from "../src/server/auth.server";
import { fixture, person } from "./platform-fixture";
import { seedReviews } from "./reviews-fixture";
import {
  evidenceBridge,
  toolEvidencePath,
} from "../../../packages/tool-contracts/src/evidence-bridge.server";
import type {
  Artifact,
  ArtifactRef,
} from "../../../packages/tool-contracts/src/evidence";
import { compareEvidence } from "../src/evidence-comparison";

let folder: string,
  learnDb: Awaited<ReturnType<typeof fixture>>,
  toolDb: PGlite;
let seed: Awaited<ReturnType<typeof seedReviews>>;
let tool: ReturnType<typeof toolRuntime>,
  learn: ReturnType<typeof learnRuntime>;
let store: ReturnType<typeof createToolPersistence>;
let clock: number;
const day = 86400000;
let ownerTool: ReturnType<typeof toolAuth>,
  ownerLearn: ReturnType<typeof learnAuth>;
const configT = toolConfig({ TOOL_ADAPTER_MODE: "fixture" }),
  configL = learnConfig({ LEARN_ADAPTER_MODE: "fixture" });
const cfg = {
  engineBuild: "fixture-evidence",
  adapterVersion: "fixture-v1",
  upstreamCommit: "local",
  templateVersion: "v1",
  modelConfigDigest: "fixture",
  messageAssemblyVersion: "fixture",
  schemaVersion: "fixture",
  provider: "fixture",
  safeIdempotency: false,
  priceVersion: "fixture-price-v1",
  maxCost: 10,
};
const qa = { ...cfg, adapterVersion: "document-qa-execution-v1" };
const url = (file: string) => new URL(file, import.meta.url);
const scripts = [
  "fixture-seed.sql",
  "fixture-seed-03.sql",
  "fixture-seed-qa.sql",
];
const transport: typeof fetch = async (target, init) => {
  const r = new Request(target, init);
  const origin = new URL(r.url).origin;
  if (origin === configT.origin) return tool.api(r);
  if (origin === configL.origin) return learn.api(r);
  throw Error("NON_LOOPBACK_EVIDENCE_REQUEST");
};
const resolveCourse = createCourseQaResolver("fixture", {}, transport);
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "learn-tool-evidence-"));
  learnDb = await fixture(join(folder, "learn"));
  toolDb = new PGlite(join(folder, "tool"));
  await toolDb.exec(
    await readFile(
      url("../../../packages/ai-execution/db/001-execution.sql"),
      "utf8",
    ),
  );
  const dir = url("../../tool/db/forward/");
  for (const file of (await readdir(dir))
    .filter((x) => x.endsWith(".sql"))
    .sort())
    await toolDb.exec(await readFile(new URL(file, dir), "utf8"));
}, 20000);
beforeEach(async () => {
  seed = await seedReviews(learnDb, folder);
  await toolDb.exec(
    "TRUNCATE tool_identity_events,tool_principals,tool_definitions,xyz_ai_requests,xyz_ai_policies,xyz_ai_usage_ledger CASCADE",
  );
  for (const file of scripts)
    await toolDb.exec(
      await readFile(url("../../tool/scripts/" + file), "utf8"),
    );
  for (const [id, c] of [
    ["prompt-optimizer", cfg],
    ["document-qa", qa],
  ] as const)
    await toolDb.query(
      "UPDATE tool_definitions SET status='enabled',configuration=$2::jsonb WHERE id=$1",
      [id, JSON.stringify(c)],
    );
  const driver: Driver = {
    transaction: (work) =>
      toolDb.transaction((c) => work({ query: (q, p) => c.query(q, p) })),
  };
  clock = Date.now();
  await toolDb.query("UPDATE tool_principals SET expires_at=$1", [
    clock + 365 * day,
  ]);
  await toolDb.query("UPDATE tool_entitlements SET expires_at=$1", [
    clock + 365 * day,
  ]);
  store = createToolPersistence(driver, () => clock, {
    requireDocumentQa: true,
    documentQaWorker: true,
    externalReferencesClear: async (c, id, revision) => {
      const fence =
        revision ??
        (
          await c.query<{ revision: number }>(
            "SELECT revision FROM tool_lifecycle_resources WHERE id=$1",
            [id],
          )
        ).rows[0]?.revision;
      const result = (await evidenceBridge("fixture", {}, transport).call(
        learnEvidencePath,
        { operation: "evidence:purge-check", runId: id, revision: fence },
      )) as { allowed: boolean };
      return result.allowed;
    },
  });
  ownerTool = toolAuth();
  ownerLearn = learnAuth();
  tool = toolRuntime(configT, {
    authority: ownerTool,
    ports: store.ports,
    runs: store.runs,
    documentQa: store.documentQa,
    evidenceStore: async () => store,
    evidenceTransport: transport,
    resolveQaCourse: resolveCourse,
  });
  learn = learnRuntime(
    configL,
    ownerLearn,
    transport,
    async () => learnDb.db,
    undefined,
    async () => seed.objects,
    transport,
  );
});
afterAll(async () => {
  await toolDb?.close();
  await learnDb?.pg.close();
  if (folder) await rm(folder, { recursive: true, force: true });
});
function request(
  service: "tool" | "learn",
  path: string,
  user = "u1",
  body?: object,
) {
  const isTool = service === "tool";
  const token = (isTool ? ownerTool : ownerLearn).login(user);
  const origin = isTool ? configT.origin : configL.origin;
  return (isTool ? tool : learn).api(
    new Request(origin + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        origin,
        cookie: "zr_xyz_session=" + token,
        "content-type": "application/json",
        "x-csrf-token": isTool
          ? toolCsrf(token, configT)
          : learnCsrf(token, configL),
      },
    }),
  );
}
async function value(r: Response) {
  const json = await r.json();
  expect(r.ok, JSON.stringify(json)).toBe(true);
  return json.data;
}
async function toolRun(
  kind: ArtifactRef["toolId"] = "prompt-optimizer",
  course = false,
) {
  const isQa = kind === "document-qa";
  const input = isQa
    ? await prepareQa(
        {
          question: "原文?",
          sources: course
            ? [
                {
                  kind: "course",
                  ref: encodeCourseSource({
                    subjectId: "study",
                    blockId: "study.text.body",
                    enrollmentId: "study-u1",
                  }),
                },
              ]
            : [{ kind: "text", text: "证据不转存" }],
        },
        (source) => resolveCourse("u1", source),
      )
    : { text: "fixture" };
  const run = await store.runs.create("u1", kind, {
    operation: isQa ? "qa" : "optimize",
    idempotencyKey: randomUUID(),
    input,
  });
  return finishFixtureRun(run.id, kind);
}
async function finishFixtureRun(id: string, kind: ArtifactRef["toolId"]) {
  const isQa = kind === "document-qa";
  const lease = await store.execution.claim(
    id,
    "fixture-worker",
    cfg.engineBuild,
    isQa ? qa.adapterVersion : cfg.adapterVersion,
  );
  const intent = await store.execution.prepare(lease, {
    step: "main",
    mode: "normal",
  });
  await store.execution.record(lease, intent.attemptId, {
    completion: "completed",
    quality: "valid",
    receiptId: randomUUID(),
    providerOperationId: randomUUID(),
    cost: 0,
    output: isQa
      ? {
          schema: "document-qa-result-v1",
          status: "answered",
          citations: [{ source: 1, start: 0, end: 2 }],
        }
      : { text: "保留行\n初版工具原文\n最后一行" },
  });
  return "/api/runs/" + id + "/artifact?expectedToolId=" + kind;
}
const attemptPath = (id: string) => "/api/personal/attempts/" + id;
const mentorPath = (id: string) => "/api/mentor/reviews/" + id + "?evidence=1";
async function confirm(
  id: string,
  slot: string,
  ref: ArtifactRef,
  user = "u1",
  revision?: number,
) {
  return request("learn", attemptPath(id), user, {
    action: "confirm_artifact",
    slot,
    ref,
    confirmed: true,
    expectedRevision:
      revision ?? (await seed.attempts.read(person(), id)).revision,
  });
}

it("F0501-FREEZE owner confirms fixed versions and submission stores only references under the evidence digest", async () => {
  const path = await toolRun();
  const first: Artifact = await value(await request("tool", path));
  expect((await request("tool", path, "u2")).status).toBe(404);
  const edit = {
    original: first.ref,
    version: randomUUID(),
    content: "保留行\n人工修订\n最后一行",
  };
  const revised: Artifact = await value(
    await request("tool", path, "u1", edit),
  );
  expect(await value(await request("tool", path, "u1", edit))).toEqual(revised);
  expect(
    (await request("tool", path, "u1", { ...edit, content: "覆写" })).status,
  ).toBe(409);
  expect((await value(await request("tool", path))).content).toBe(
    first.content,
  );
  const id = await seed.start();
  expect((await confirm(id, "first", first.ref, "u2")).status).toBe(403);
  expect(
    (await confirm(id, "first", { ...first.ref, digest: "f".repeat(64) }))
      .status,
  ).toBe(403);
  const previous = (await seed.attempts.read(person(), id)).revision;
  await value(await confirm(id, "first", first.ref));
  expect(
    (await confirm(id, "revision", revised.ref, "u1", previous)).status,
  ).toBe(409);
  await value(await confirm(id, "revision", revised.ref));
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(403);
  await seed.submit(id);
  const r = (
    await learnDb.pg.query<{ submission: unknown; bound: boolean }>(
      "SELECT submission,evidence_digest=learn_publish_hash(submission) AS bound FROM learn_attempts WHERE id=$1",
      [id],
    )
  ).rows[0];
  expect(r.bound).toBe(true);
  expect(r.submission).toMatchObject({
    toolEvidence: { first: first.ref, revision: revised.ref },
  });
  expect(JSON.stringify(r.submission)).not.toContain(first.content);
  expect((await confirm(id, "revision", revised.ref)).status).toBe(403);
  const view = await value(await request("learn", mentorPath(id), "teacher"));
  expect(view.items.map((x: { state: string }) => x.state)).toEqual([
    "available",
    "available",
    "missing",
    "missing",
  ]);
  expect(
    compareEvidence(
      { artifact: first, learningConditions: view.conditionDigest },
      { artifact: revised, learningConditions: view.conditionDigest },
    ),
  ).toEqual({
    state: "changed",
    line: 2,
    before: ["初版工具原文"],
    after: ["人工修订"],
  });
});

it("F0501-DELEGATE tool rechecks exact submitted scope and current assignment on every mentor read", async () => {
  const path = await toolRun();
  const { ref }: Artifact = await value(await request("tool", path));
  const privateVersion: Artifact = await value(
    await request("tool", path, "u1", {
      original: ref,
      version: randomUUID(),
      content: "另一份仅本人可读的修订",
    }),
  );
  const id = await seed.start();
  await value(await confirm(id, "first", ref));
  await seed.submit(id);
  const a = await seed.reviews.read(person("teacher"), id);
  const grant = {
    operation: "evidence:read",
    ownerId: "u1",
    actorId: "teacher",
    attemptId: id,
    assignmentRevision: a.assignmentRevision,
    slot: "first",
    ref,
  };
  const bridge = evidenceBridge("fixture", {}, transport);
  expect(
    ((await bridge.call(toolEvidencePath, grant)) as Artifact).ref,
  ).toEqual(ref);
  expect((await request("learn", mentorPath(id), "manager")).status).toBe(403);
  expect((await request("tool", path, "teacher")).status).toBe(404);
  for (const invalid of [
    { ...grant, slot: "revision" },
    { ...grant, actorId: "u2" },
    { ...grant, attemptId: randomUUID() },
    { ...grant, ref: privateVersion.ref },
    { ...grant, assignmentRevision: a.assignmentRevision + 1 },
  ])
    await expect(bridge.call(toolEvidencePath, invalid)).rejects.toThrow();
  const unsigned = await transport(configT.origin + toolEvidencePath, {
    method: "POST",
    body: JSON.stringify(grant),
  });
  expect(unsigned.status).toBe(404);
  await learnDb.pg.query(
    "UPDATE learn_review_assignments SET revoked=true,revision=revision+1 WHERE attempt_id=$1",
    [id],
  );
  await expect(bridge.call(toolEvidencePath, grant)).rejects.toThrow();
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(403);
});

it("F0501-QA authorization loss hides confirmed references and structured output never includes source bytes", async () => {
  const path = await toolRun("document-qa");
  const first: Artifact = await value(await request("tool", path));
  expect(first.format).toBe("structured");
  expect(first.content).toContain("document-qa-result-v1");
  expect(first.content).not.toContain("证据不转存");
  const id = await seed.start();
  await value(await confirm(id, "first", first.ref));
  await seed.submit(id);
  expect(
    (await value(await request("learn", mentorPath(id), "teacher"))).items[0]
      .state,
  ).toBe("available");
  await store.lifecycle.remove(
    "u1",
    "document-qa",
    first.ref.runId,
    first.ref.revision,
  );
  expect(
    (await value(await request("learn", mentorPath(id), "teacher"))).items[0],
  ).toEqual({ slot: "first", state: "missing" });
  await learnDb.pg.query("UPDATE learn_goals SET deleted=true WHERE id='g1'");
  expect(
    (await learnDb.pg.query("SELECT * FROM learn_tool_evidence_links")).rows,
  ).toEqual([]);
  expect((await request("learn", attemptPath(id) + "?evidence=1")).status).toBe(
    403,
  );
});

it("F0501-COMPARE frozen retest and transfer examples distinguish differences from incomparable and missing conditions", () => {
  const first = {
    artifact: {
      ref: {
        toolId: "prompt-optimizer",
        runId: "sample",
        version: "original",
        revision: 1,
        digest: "a".repeat(64),
      },
      format: "text",
      content: "条件说明\n首版",
      conditions: "model-a",
    } as Artifact,
    learningConditions: "task-a",
  };
  expect(
    compareEvidence(first, {
      ...first,
      artifact: { ...first.artifact, content: "条件说明\n复测" },
    }),
  ).toEqual({ state: "changed", line: 2, before: ["首版"], after: ["复测"] });
  expect(
    compareEvidence(first, {
      ...first,
      learningConditions: "transfer-criteria",
    }),
  ).toEqual({ state: "incomparable" });
  expect(compareEvidence(first, undefined)).toEqual({ state: "missing" });
});

it("F0501-ROLE learn web role can call the scoped functions without direct reference table access", async () => {
  await learnDb.pg.exec(
    "CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime",
  );
  await learnDb.pg.exec(
    await readFile(url("../db/initialization/permissions.sql"), "utf8"),
  );
  const id = await seed.start();
  const rows = await learnDb.pg.transaction(async (c) => {
    await c.exec("SET LOCAL ROLE learn_web_runtime");
    await c.exec(
      "SELECT set_config('learn.actor_id','u1',true),set_config('learn.surface','learner',true)",
    );
    return (
      await c.query("SELECT public.learn_tool_evidence($1)->'links' AS links", [
        id,
      ])
    ).rows;
  });
  expect(rows).toEqual([{ links: {} }]);
  await expect(
    learnDb.pg.transaction(async (c) => {
      await c.exec("SET LOCAL ROLE learn_web_runtime");
      return c.query("SELECT * FROM learn_tool_evidence_links");
    }),
  ).rejects.toThrow(/permission denied/);
});

const exportPath = (id: string) => "/api/account/export?attemptId=" + id;
async function uploadEvidence(id: string, name: string, bytes: Buffer) {
  const current = await seed.attempts.read(person(), id);
  const file = await seed.attempts.command(person(), id, {
    action: "reserve",
    requestId: randomUUID(),
    expectedRevision: current.revision,
    file: {
      name,
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    },
  });
  await seed.attempts.upload(
    person(),
    id,
    file.fileId!,
    new Response(new Uint8Array(bytes)).body,
  );
  return file.fileId!;
}
async function readExport(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/zip");
  expect(response.headers.get("cache-control")).toContain("no-store");
  const zip = Buffer.from(await response.arrayBuffer());
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  let offset = zip.readUInt32LE(end + 16);
  const files = new Map<string, Buffer>();
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    expect(zip.readUInt32LE(offset)).toBe(0x02014b50);
    const length = zip.readUInt16LE(offset + 28);
    const name = zip.subarray(offset + 46, offset + 46 + length).toString();
    const size = zip.readUInt32LE(offset + 24);
    const local = zip.readUInt32LE(offset + 42);
    expect(zip.readUInt32LE(local)).toBe(0x04034b50);
    expect(zip.subarray(local + 30, local + 30 + length).toString()).toBe(name);
    const bytes = zip.subarray(local + 30 + length, local + 30 + length + size);
    expect(crc32(bytes)).toBe(zip.readUInt32LE(offset + 16));
    expect(files.has(name)).toBe(false);
    files.set(name, bytes);
    offset += 46 + length;
  }
  expect(offset).toBe(end);
  const manifest = JSON.parse(files.get("manifest.json")!.toString()) as {
    entries: {
      path: string;
      size: number;
      sha256: string;
      origin: string;
      originalName?: string;
    }[];
    omissions: { category: string; reason: string }[];
  };
  expect(manifest.entries.map((e) => e.path)).toEqual(
    [...files.keys()].filter((n) => n !== "manifest.json"),
  );
  for (const e of manifest.entries) {
    const bytes = files.get(e.path)!;
    expect(bytes.length).toBe(e.size);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(e.sha256);
  }
  return {
    zip,
    manifest,
    files,
    record: JSON.parse(files.get("record.json")!.toString()),
  };
}

it("F0502-EXPORT expired enrollment keeps own text uploads and tool output with exact ZIP inventory", async () => {
  const id = await seed.start();
  const first: Artifact = await value(await request("tool", await toolRun()));
  await value(await confirm(id, "first", first.ref));
  const original = Buffer.from("仅本人原创\n");
  await uploadEvidence(id, "原稿.txt", original);
  const restricted = await uploadEvidence(
    id,
    "受限文件.txt",
    Buffer.from("受限正文不进入归档"),
  );
  await seed.submit(id, "本人原创内容仍可取回");
  await seed.reviews.decide(person("teacher"), id, await seed.decision(id));
  await learnDb.pg.query(
    "INSERT INTO learn_artifact_dependencies VALUES($1,'content','study.text.body','restricted')",
    [restricted],
  );
  await learnDb.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
  );
  const { zip, manifest, files, record } = await readExport(
    await request("learn", exportPath(id)),
  );
  expect(record.text).toBe("本人原创内容仍可取回");
  expect(JSON.stringify(record.feedback)).toContain(
    "已依据提交原件核对关键事实",
  );
  expect(JSON.stringify(record)).not.toMatch(
    /内部复核提示|objectKey|materialDigests|rubric/,
  );
  const upload = manifest.entries.find((e) => e.origin === "owner_upload")!;
  expect(upload.originalName).toBe("原稿.txt");
  expect(files.get(upload.path)).toEqual(original);
  expect(JSON.parse(files.get("tool-first.json")!.toString()).ref).toEqual(
    first.ref,
  );
  expect(manifest.omissions).toContainEqual({
    category: "uploads",
    reason: "restricted_or_unavailable:1",
  });
  expect(JSON.stringify(manifest)).not.toContain("受限文件");
  expect((await request("learn", exportPath(id), "u2")).status).toBe(403);
  expect((await request("learn", exportPath(id), "teacher")).status).toBe(403);
  expect(
    (await request("learn", exportPath(id) + "&attemptId=" + id)).status,
  ).toBe(400);
  const account = await value(await request("learn", "/api/account/export"));
  expect(account.attempts[0].snapshot).toBeNull();
  expect(
    account.attempts[0].files.map((f: { name: string }) => f.name),
  ).toEqual(["原稿.txt"]);
  const proofId = process.env.LEARN_OWNER_EXPORT_PROOF_ID;
  if (proofId && /^[a-f0-9-]{36}$/.test(proofId)) {
    const directory = new URL("../.artifacts/owner-evidence/", import.meta.url);
    await mkdir(directory, { recursive: true });
    await writeFile(new URL(proofId + ".zip", directory), zip);
  }
});

it("F0502-FAIL-CLOSED changed bytes or authorization never return a partial ZIP", async () => {
  const id = await seed.start();
  const file = await uploadEvidence(id, "work.txt", Buffer.from("correct"));
  const row = (
    await learnDb.pg.query<{ object_key: string }>(
      "SELECT object_key FROM learn_attempt_files WHERE id=$1",
      [file],
    )
  ).rows[0];
  await seed.objects.deleteObject!(row.object_key);
  await seed.objects.putObject(
    row.object_key,
    Readable.from([Buffer.from("corrupt")]),
    { contentType: "application/octet-stream", maxBytes: 7 },
  );
  const corrupt = await request("learn", exportPath(id));
  expect(corrupt.ok).toBe(false);
  expect(corrupt.headers.get("content-disposition")).toBeNull();
  await learnDb.pg.exec("UPDATE learn_goals SET deleted=true WHERE id='g1'");
  const revoked = await request("learn", exportPath(id));
  expect(revoked.status).toBe(403);
  expect(revoked.headers.get("content-disposition")).toBeNull();
});

it("F0502-SOURCE teacher examples and course-derived QA versions are filtered from the owner archive", async () => {
  const id = await seed.start();
  const current = await seed.attempts.read(person(), id);
  await seed.attempts.command(person(), id, {
    action: "save",
    requestId: randomUUID(),
    expectedRevision: current.revision,
    text: "教师示例内容不得导出",
    links: [],
    assistance: {
      ...EMPTY_ASSISTANCE,
      sourceKind: "teacher_example",
      elapsedMinutes: 1,
      toolsUsed: "无",
    },
  });
  await uploadEvidence(id, "teacher-example.txt", Buffer.from("示例文件"));
  const example = await readExport(await request("learn", exportPath(id)));
  expect(example.record.text).toBeNull();
  expect(example.files.size).toBe(2);
  expect(example.manifest.omissions).toContainEqual({
    category: "work",
    reason: "non_original_or_unknown_source",
  });
  const qaId = await seed.start();
  const first: Artifact = await value(
    await request("tool", await toolRun("document-qa", true)),
  );
  await value(await confirm(qaId, "first", first.ref));
  const comparison = await value(
    await request("learn", attemptPath(qaId) + "?evidence=1"),
  );
  expect(comparison.items[0].state).toBe("available");
  const archive = await readExport(await request("learn", exportPath(qaId)));
  expect(archive.files.has("tool-first.json")).toBe(false);
  expect(archive.manifest.omissions).toContainEqual({
    category: "tool-first",
    reason: "restricted_or_unavailable",
  });
});

it("F0502-RACE rechecks the export projection after file collection and before emitting bytes", async () => {
  const id = await seed.start();
  const fileId = await uploadEvidence(id, "work.txt", Buffer.from("own work"));
  await expect(
    ownerEvidenceExport(
      learnDb.db,
      person(),
      id,
      {
        async download(p, attempt, file) {
          const data = await seed.attempts.download(p, attempt, file);
          await learnDb.pg.query(
            "INSERT INTO learn_artifact_dependencies VALUES($1,'content','study.text.body','restricted')",
            [fileId],
          );
          return data;
        },
      },
      {
        async view() {
          return { items: [], conditionDigest: "test", assistance: {} };
        },
      },
    ),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});

it("F0503-IDENTITY shared identity replay revokes tool jobs grants and fixed generations without restoring rights", async () => {
  const path = await toolRun();
  const old: Artifact = await value(await request("tool", path));
  const queued = await store.runs.create("u1", "prompt-optimizer", {
    idempotencyKey: randomUUID(),
    operation: "optimize",
    input: { text: "待取消" },
  });
  const grant = {
    version: 1 as const,
    id: "identity-grant",
    ownerId: "u1",
    actorId: "u1",
    toolId: "prompt-optimizer",
    kind: "run" as const,
    resourceId: old.ref.runId,
    revision: old.ref.revision,
    operation: "resource:read" as const,
    audience: "tool-internal" as const,
    expiresAt: clock + 30000,
  };
  await store.grants.put(grant, "fixture-issuer");
  const relay = toolIdentityRelay(evidenceBridge("fixture", {}, transport));
  const disabled = { userId: "u1", revision: 2, status: "disabled" as const };
  await expect(
    applyIdentityEvent(learnDb.db, disabled, async () => {
      throw Error("relay unavailable");
    }),
  ).rejects.toThrow("relay unavailable");
  await applyIdentityEvent(learnDb.db, disabled, relay);
  await applyIdentityEvent(learnDb.db, disabled, relay);
  expect(await store.grants.get(grant.id)).toBeNull();
  expect((await store.execution.inspect(queued.id)).error_code).toBe(
    "AUTHORIZATION_REVOKED",
  );
  expect((await request("tool", path)).status).toBe(404);
  await expect(
    relay({ userId: "u1", revision: 1, status: "active" }),
  ).rejects.toThrow();
  await applyIdentityEvent(
    learnDb.db,
    { userId: "u1", revision: 3, status: "active" },
    relay,
  );
  expect((await request("tool", path)).status).toBe(404);
  await store.administration.principal("u1", true, clock + day);
  expect((await request("tool", path)).status).toBe(404);
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    true,
    clock + day,
  );
  const current: Artifact = await value(await request("tool", path));
  expect(current.ref.revision).toBe(old.ref.revision + 1);
  await expect(
    evidenceBridge("fixture", {}, transport).call(toolEvidencePath, {
      operation: "evidence:owner",
      ownerId: "u1",
      ref: old.ref,
    }),
  ).rejects.toThrow();
});

it("F0503-RESTORE goal restore keeps originals and never restores submitted tool or mentor grants", async () => {
  const id = await seed.start();
  const first: Artifact = await value(await request("tool", await toolRun()));
  await value(await confirm(id, "first", first.ref));
  await seed.submit(id);
  const old = await seed.reviews.read(person("teacher"), id);
  const grant = {
    operation: "evidence:read",
    ownerId: "u1",
    actorId: "teacher",
    attemptId: id,
    assignmentRevision: old.assignmentRevision,
    slot: "first",
    ref: first.ref,
  };
  const bridge = evidenceBridge("fixture", {}, transport);
  expect(await bridge.call(toolEvidencePath, grant)).toMatchObject({
    ref: first.ref,
  });
  await operationsCommand(learnDb.db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  const deleted = (
    await learnDb.pg.query<{ id: string }>(
      "SELECT id FROM learn_privacy_deletions WHERE target_id='g1'",
    )
  ).rows[0];
  expect((await request("learn", exportPath(id))).status).toBe(403);
  await operationsCommand(learnDb.db, person(), "account", {
    action: "restore",
    id: deleted.id,
  });
  expect((await seed.attempts.read(person(), id)).text).toContain(
    "本人核对完成",
  );
  const view = await value(
    await request("learn", attemptPath(id) + "?evidence=1"),
  );
  expect(view.items[0]).toEqual({ slot: "first", state: "missing" });
  await expect(bridge.call(toolEvidencePath, grant)).rejects.toThrow();
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(403);
  expect(
    (await readExport(await request("learn", exportPath(id)))).files.has(
      "tool-first.json",
    ),
  ).toBe(false);
});

it("F0503-COURSE reactivation and recovery keep same-content old course runs fenced", async () => {
  const path = await toolRun("document-qa", true);
  const old: Artifact = await value(await request("tool", path));
  await learnDb.pg.exec(
    "UPDATE learn_enrollments SET active=false WHERE id='study-u1'",
  );
  expect((await request("tool", path)).ok).toBe(false);
  await learnDb.pg.exec(
    "UPDATE learn_enrollments SET active=true WHERE id='study-u1'",
  );
  expect((await request("tool", path)).ok).toBe(false);
  const fresh = await toolRun("document-qa", true);
  const current: Artifact = await value(await request("tool", fresh));
  expect(current.content).toBe(old.content);
  await learnDb.pg.exec("SELECT public.learn_recovery_lock()");
  expect((await request("tool", fresh)).ok).toBe(false);
  await learnDb.pg.exec(
    "UPDATE learn_recovery_boundary SET quarantined=false WHERE id",
  );
  expect((await request("tool", fresh)).ok).toBe(false);
});

it("F0503-TOOL-RETENTION expired runs revisions prompt versions and QA objects are reclaimed with signed clearance", async () => {
  const path = await toolRun();
  const original: Artifact = await value(await request("tool", path));
  const edit = await value(
    await request("tool", path, "u1", {
      version: randomUUID(),
      original: original.ref,
      content: "需要回收",
    }),
  );
  await toolDb.query(
    "INSERT INTO tool_prompt_comparisons(run_id,assembly_version,spec,spec_digest,comparison,comparison_digest,created_at) VALUES($1,'fixture','{\"private\":true}','digest','{\"private\":true}','digest',$2)",
    [original.ref.runId, clock],
  );
  await toolDb.query(
    "INSERT INTO tool_management_audit VALUES('old-tool-log','u1','prompt-optimizer','fixture',1,2,$1)",
    [clock],
  );
  const prompt = await store.assets.create("u1", {
    name: "私有待清理",
    text: "作者输入",
    variables: {},
    tags: [],
    idempotencyKey: randomUUID(),
    mode: "user",
  });
  const qaAsset = await store.documentQa.upload(
    "u1",
    "owner.txt",
    "私有临时问答材料",
  );
  const id = await seed.start();
  await value(await confirm(id, "first", original.ref));
  await seed.submit(id);
  const relay = toolIdentityRelay(evidenceBridge("fixture", {}, transport));
  await applyIdentityEvent(
    learnDb.db,
    { userId: "u1", revision: 1, status: "deleted" },
    relay,
  );
  clock += 30 * day - 1;
  expect((await runToolRetention(store)).purged).toBe(0);
  clock++;
  expect((await runToolRetention(store)).purged).toBeGreaterThanOrEqual(4);
  expect(
    (
      await toolDb.query("SELECT * FROM tool_evidence_versions WHERE id=$1", [
        edit.ref.version,
      ])
    ).rows,
  ).toEqual([]);
  expect(
    (await toolDb.query("SELECT id FROM tool_storage_objects")).rows,
  ).toEqual([]);
  expect(
    (
      await toolDb.query(
        "SELECT snapshot,purged FROM tool_prompt_versions WHERE id=$1",
        [prompt.versionId],
      )
    ).rows,
  ).toEqual([{ snapshot: {}, purged: true }]);
  expect(
    (
      await toolDb.query(
        "SELECT purged FROM tool_lifecycle_resources WHERE id=$1",
        [qaAsset.id],
      )
    ).rows,
  ).toEqual([{ purged: true }]);
  expect(
    (
      await toolDb.query("SELECT output FROM tool_run_steps WHERE run_id=$1", [
        original.ref.runId,
      ])
    ).rows,
  ).toEqual([{ output: null }]);
  expect((await runToolRetention(store)).purged).toBe(0);
  expect(
    (
      await toolDb.query(
        "SELECT spec,comparison,purged FROM tool_prompt_comparisons WHERE run_id=$1",
        [original.ref.runId],
      )
    ).rows,
  ).toEqual([{ spec: {}, comparison: null, purged: true }]);
  clock += 60 * day - 1;
  await runToolRetention(store);
  expect(
    (
      await toolDb.query(
        "SELECT id FROM tool_management_audit WHERE id='old-tool-log'",
      )
    ).rows,
  ).toHaveLength(1);
  clock++;
  await runToolRetention(store);
  expect(
    (
      await toolDb.query(
        "SELECT id FROM tool_management_audit WHERE id='old-tool-log'",
      )
    ).rows,
  ).toHaveLength(0);
});

it("F0503-LEARN-RETENTION removed uploads and orphan leases respect seven days and old logs respect ninety days", async () => {
  const id = await seed.start();
  const live = await uploadEvidence(id, "live.txt", Buffer.from("retained"));
  const removed = await uploadEvidence(id, "old.txt", Buffer.from("removed"));
  await seed.attempts.command(person(), id, {
    action: "remove",
    requestId: randomUUID(),
    expectedRevision: (await seed.attempts.read(person(), id)).revision,
    fileId: removed,
  });
  const removedObject = (
    await learnDb.pg.query<{ object_key: string }>(
      "SELECT object_key FROM learn_attempt_files WHERE id=$1",
      [removed],
    )
  ).rows[0].object_key;
  const ready = await seed.attempts.command(person(), id, {
    action: "reserve",
    requestId: randomUUID(),
    expectedRevision: (await seed.attempts.read(person(), id)).revision,
    file: {
      name: "late.txt",
      size: 4,
      sha256: createHash("sha256").update("late").digest("hex"),
    },
  });
  const orphan = await learnDb.db.withIdentity(
    person(),
    "learner",
    async (c) =>
      (
        await c.query<{ data: { objectKey: string; lease: string } }>(
          "SELECT public.learn_attempt_file($1,$2,'begin',NULL) data",
          [id, ready.fileId],
        )
      ).rows[0].data,
  );
  await seed.objects.putObject(
    orphan.objectKey,
    Readable.from([Buffer.from("late")]),
    { maxBytes: 4, contentType: "application/octet-stream" },
  );
  const mark = new Date();
  await learnDb.pg.query(
    "UPDATE learn_storage_registration SET created_at=$1 WHERE object_key IN($2,$3)",
    [mark.toISOString(), removedObject, orphan.objectKey],
  );
  await learnDb.pg.query(
    "INSERT INTO learn_failure_requests(request_id,user_id,code,status,occurred_at) VALUES('f050300000000000','u1','TEST',400,$1)",
    [mark.toISOString()],
  );
  const collect = (now: number) =>
    runRetention(
      learnDb.db,
      (key) => seed.objects.deleteObject!(key),
      () => new Date(now),
    );
  expect((await collect(+mark + 7 * day - 1)).deletedObjects).toBe(0);
  expect((await collect(+mark + 7 * day)).deletedObjects).toBe(2);
  await expect(seed.objects.headObject(orphan.objectKey)).rejects.toThrow();
  await expect(seed.objects.headObject(removedObject)).rejects.toThrow();
  await expect(
    learnDb.db.withIdentity(person(), "learner", (c) =>
      c.query("SELECT public.learn_attempt_file($1,$2,'finish',$3)", [
        id,
        ready.fileId,
        orphan.lease,
      ]),
    ),
  ).rejects.toThrow();
  expect(
    (await seed.attempts.download(person(), id, live)).bytes.toString(),
  ).toBe("retained");
  const liveObject = (
    await learnDb.pg.query<{ object_key: string }>(
      "SELECT object_key FROM learn_attempt_files WHERE id=$1",
      [live],
    )
  ).rows[0].object_key;
  await operationsCommand(learnDb.db, person(), "account", {
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  const tombstone = (
    await learnDb.pg.query<{ id: string; due: number }>(
      "SELECT id,(extract(epoch from purge_at)*1000)::bigint due FROM learn_privacy_deletions WHERE target_id='g1'",
    )
  ).rows[0];
  await collect(Number(tombstone.due) - 1);
  expect((await seed.objects.headObject(liveObject)).size).toBe(8);
  // PostgreSQL timestamps may retain sub-millisecond precision.
  await collect(Number(tombstone.due) + 1);
  await expect(seed.objects.headObject(liveObject)).rejects.toThrow();
  await expect(
    operationsCommand(learnDb.db, person(), "account", {
      action: "restore",
      id: tombstone.id,
    }),
  ).rejects.toThrow();
  await collect(+mark + 90 * day - 1);
  expect(
    (
      await learnDb.pg.query(
        "SELECT request_id FROM learn_failure_requests WHERE request_id='f050300000000000'",
      )
    ).rows,
  ).toHaveLength(1);
  await collect(+mark + 90 * day);
  expect(
    (
      await learnDb.pg.query(
        "SELECT request_id FROM learn_failure_requests WHERE request_id='f050300000000000'",
      )
    ).rows,
  ).toHaveLength(0);
});

it("F0503-PENDING deletion defers tool purge until late provider end evidence releases the seat", async () => {
  const request = await store.runs.create("u1", "prompt-optimizer", {
    operation: "optimize",
    idempotencyKey: randomUUID(),
    input: { text: "late" },
  });
  const lease = await store.execution.claim(
    request.id,
    "fixture-worker",
    cfg.engineBuild,
    cfg.adapterVersion,
  );
  const intent = await store.execution.prepare(lease, {
    step: "main",
    mode: "normal",
  });
  const node = await store.lifecycle.read("u1", "prompt-optimizer", request.id);
  await store.lifecycle.remove(
    "u1",
    "prompt-optimizer",
    request.id,
    node.revision,
  );
  clock += 30 * day;
  expect(await runToolRetention(store)).toEqual({ purged: 0, deferred: 1 });
  await store.execution.reconcile(intent.attemptId, {
    completion: "completed",
    quality: "valid",
    receiptId: randomUUID(),
    providerOperationId: randomUUID(),
    cost: 2,
    output: { text: "迟到不可复活" },
  });
  await learnDb.pg.exec("SELECT public.learn_recovery_lock()");
  expect(await runToolRetention(store)).toEqual({ purged: 0, deferred: 1 });
  await learnDb.pg.exec(
    "UPDATE learn_recovery_boundary SET quarantined=false WHERE id",
  );
  expect(await runToolRetention(store)).toEqual({ purged: 1, deferred: 0 });
  expect((await store.execution.inspect(request.id)).state).toBe("failed");
  expect(
    (
      await toolDb.query(
        "SELECT response,cost_actual::int cost FROM xyz_ai_dispatches WHERE id=$1",
        [intent.dispatchId],
      )
    ).rows,
  ).toEqual([{ response: null, cost: 2 }]);
});

async function enableFirstBatch() {
  await learnDb.pg.exec(`
    INSERT INTO learn_people_admins VALUES('manager','study','2099-01-01',false);
    UPDATE learn_subjects SET current_digest=(SELECT content_digest FROM learn_current_courses WHERE subject_id='study') WHERE id='study';
    INSERT INTO learn_first_batch_offerings SELECT 'study.online',content_digest,'F0802 fixture only','2099-01-01'
      FROM learn_current_courses WHERE subject_id='study';
    INSERT INTO learn_first_batch_audience VALUES('study.online','u1','2099-01-01'),('study.online','u2','2099-01-01');
    INSERT INTO learn_self_policies VALUES('study.online','manual_only',7,1);
    UPDATE learn_runtime_boundary SET allow_local_controlled=false;
  `);
}

const sourceBody = (enrollmentId: string) => ({
  operation: "qa", idempotencyKey: randomUUID(),
  input: { question: "原文依据是什么？", sources: [{
    kind: "course", ref: encodeCourseSource({
      subjectId: "study", blockId: "study.text.body", enrollmentId,
    }),
  }] },
});
const promptBody = () => ({ operation: "optimize", idempotencyKey: randomUUID(), input: { text: "合成指令" } });
const runsPath = (kind: ArtifactRef["toolId"]) => "/api/tools/" + kind + "/runs";
const feedbackPath = (id: string) => attemptPath(id) + "/feedback";

async function submitOnHttp(id: string, user: string, text: string, retest = false) {
  const draft = await value(await request("learn", attemptPath(id), user));
  const saved = await value(await request("learn", attemptPath(id), user, {
    action: "save", expectedRevision: draft.revision, requestId: randomUUID(), text, links: [],
    assistance: { ...EMPTY_ASSISTANCE, elapsedMinutes: 12, toolsUsed: "无",
      ...(retest ? { sourceKind: "independent_retest" } : {}) },
  }));
  await value(await request("learn", attemptPath(id), user, {
    action: "submit", expectedRevision: saved.revision, requestId: randomUUID(), confirm: "SUBMIT_ORIGINAL_EVIDENCE",
  }));
}
async function createCourseAttempt(user: string, enrollmentId: string, taskId: string) {
  const input = { subjectId: "study", enrollmentId, taskId, goalId: user === "u1" ? "g1" : "g2" };
  const context = await value(await request("learn", "/api/personal/attempt-context?" + new URLSearchParams(input), user));
  return (await value(await request("learn", "/api/personal/attempts", user, {
    ...input, action: "create", requestId: randomUUID(),
    graphFingerprint: context.offlineFingerprint ?? context.graphFingerprint,
  }))).attemptId as string;
}

it("L20802-JOURNEY exercises the first batch with two learners, two classes, two modes and both tool ledgers", async () => {
  await learnDb.pg.exec(`
    INSERT INTO learn_offerings VALUES('study.offline','study','offline_cohort');
    INSERT INTO learn_classes(id,subject_id,offering_id,access_until) VALUES
      ('batch-a','study','study.offline','2099-01-01'),('batch-b','study','study.offline','2099-01-01');
    INSERT INTO learn_memberships(class_id,user_id,access_until) VALUES
      ('batch-a','u1','2099-01-01'),('batch-b','u2','2099-01-01');
    INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_until) VALUES
      ('batch-u1','u1','study','study.offline','offline_cohort','batch-a','2099-01-01'),
      ('batch-u2','u2','study','study.offline','offline_cohort','batch-b','2099-01-01');
    INSERT INTO learn_sessions(id,class_id,subject_id,offering_id,lesson_id,opened) VALUES
      ('batch-session-a','batch-a','study','study.offline','study.text',false),
      ('batch-session-b','batch-b','study','study.offline','study.text',false);
    INSERT INTO learn_class_teachers VALUES('batch-a','teacher','2099-01-01',false),('batch-b','teacher','2099-01-01',false);
    INSERT INTO learn_subject_grants(user_id,subject_id,surface,capability,expires_at)
      VALUES('teacher','study','teacher','read','2099-01-01') ON CONFLICT DO NOTHING;
    INSERT INTO learn_access_bindings(
      id,subject_id,content_id,node_id,lesson_id,site_state,access_scope,offering_id,delivery_mode,
      audience,purpose,release_mode,condition_digest,release_nonce
    ) VALUES('batch.offline.read','study','study.text.body','study.text.node','study.text','published',
      'learner_delivery','study.offline','offline_cohort','learner','read','inherit_lesson','condition','nonce');
  `);
  const study = createStudy(async () => learnDb.db, async () => seed.objects);
  const map = (await study.admin(person("manager"), "study")).lessons.find((l) => l.lessonId === "study.text")!;
  await study.save(person("manager"), "study", {
    lessonId: map.lessonId, expectedRevision: map.revision, expectedLessonDigest: map.lessonDigest,
    requestId: randomUUID(), manifest: manifestFor("text"),
  });
  const admin = await seed.pre.admin(person("manager"), "study");
  await seed.pre.save(person("manager"), "study", {
    requestId: randomUUID(), expectedRevision: admin.offerings[0].revision,
    expectedSourceDigest: admin.sourceDigest, graph: admin.offerings[0].graph,
  });
  await enableFirstBatch();

  const classPath = (id: string, user: string) =>
    "/api/learner/classes/batch-" + id + "/sessions/batch-session-" + id + "?enrollmentId=batch-" + user;
  for (const [user, other, cls] of [["u1","u2","a"], ["u2","u1","b"]]) {
    const clsPath = "/api/teacher/classes/batch-" + cls + "/classroom";
    const state = await value(await request("learn", clsPath, "teacher"));
    expect((await request("learn", classPath(cls,user), user)).status).toBe(403);
    await value(await request("learn", clsPath, "teacher", {
      requestId: randomUUID(), expectedRevision: state.revision, expectedPolicy: state.policyFingerprint,
      action: "open_initial", sessionId: "batch-session-" + cls,
    }));
    expect((await value(await request("learn", classPath(cls,user), user))).materials)
      .toEqual(expect.arrayContaining([expect.objectContaining({ bindingId: "batch.offline.read" })]));
    expect((await request("learn", classPath(cls,user), other)).status).toBe(403);
    const self = encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId: "study-" + user }));
    const prereq = "/api/learner/courses/study/prerequisites?context=" + self;
    expect((await value(await request("learn", prereq, user))).tasks)
      .toEqual(expect.arrayContaining([expect.objectContaining({ id: "study.submit", satisfied: false })]));
    expect((await request("learn", prereq, other)).status).toBe(403);
    const offline = await createCourseAttempt(user, "batch-" + user, "batch-session-" + cls);
    await submitOnHttp(offline, user, "本班线下原始证据 " + cls);
    expect(await value(await request("learn", attemptPath(offline), user))).toMatchObject({
      mode: "offline_cohort", state: "submitted", decision: "submitted",
    });
    expect((await value(await request("learn", prereq, user))).tasks)
      .toEqual(expect.arrayContaining([expect.objectContaining({ id: "study.submit", satisfied: false })]));
  }

  const otherOnline = await createCourseAttempt("u2", "study-u2", "study.submit");
  await submitOnHttp(otherOnline, "u2", "第二位学员独立的无班提交");
  expect(await value(await request("learn", attemptPath(otherOnline), "u2"))).toMatchObject({
    mode: "self_paced_online", state: "submitted", decision: "submitted",
  });
  expect((await request("learn", attemptPath(otherOnline), "u1")).status).toBe(403);

  const prompt = await value(await request("tool", runsPath("prompt-optimizer"), "u1", promptBody()));
  const blockedWhileQueued = await request("tool", runsPath("document-qa"), "u1", sourceBody("study-u1"));
  expect((await blockedWhileQueued.json()).error.code).toBe("CATEGORY_CONCURRENCY");
  const first = await value(await request("tool", await finishFixtureRun(prompt.id, "prompt-optimizer")));
  const edited = await value(await request("tool", "/api/runs/" + prompt.id + "/artifact?expectedToolId=prompt-optimizer",
    "u1", { original: first.ref, version: randomUUID(), content: "人工修订后的自学成果" }));
  await toolDb.exec("UPDATE xyz_ai_policies SET tool_success=1");
  expect((await (await request("tool", runsPath("document-qa"), "u1", sourceBody("study-u1"))).json()).error.code)
    .toBe("SUCCESS_QUOTA");
  expect((await request("tool", runsPath("document-qa"), "u2", sourceBody("study-u1"))).status).toBe(403);
  const independent = await value(await request("tool", runsPath("document-qa"), "u2", {
    operation: "qa", idempotencyKey: randomUUID(), input: { question: "依据？", sources: [{ kind: "text", text: "本人资料" }] },
  }));
  await finishFixtureRun(independent.id, "document-qa");
  await toolDb.exec("UPDATE xyz_ai_policies SET tool_success=10");
  const courseQa = await value(await request("tool", runsPath("document-qa"), "u1", sourceBody("study-u1")));
  const qaPath = await finishFixtureRun(courseQa.id, "document-qa");
  expect((await request("tool", qaPath, "u1")).status).toBe(200);

  const now = new Date();
  const clockAt = (at: Date) => learnDb.pg.query(
    "INSERT INTO learn_review_clock VALUES(true,$1) ON CONFLICT(id) DO UPDATE SET fixture_now=excluded.fixture_now",
    [at.toISOString()],
  );
  await clockAt(new Date(now.getTime() - 60_000));
  const id = await createCourseAttempt("u1", "study-u1", "study.mentor");
  await value(await confirm(id, "first", first.ref));
  await value(await confirm(id, "revision", edited.ref));
  await submitOnHttp(id, "u1", "核对自学原始成果与修订条件");
  expect((await request("learn", mentorPath(id), "u2")).status).toBe(403);
  expect((await value(await request("learn", mentorPath(id), "teacher"))).items.slice(0,2))
    .toMatchObject([{ state: "available", artifact: { ref: first.ref } },{ state: "available", artifact: { ref: edited.ref } }]);
  await value(await request("learn", "/api/mentor/reviews/" + id, "teacher", await seed.decision(id)));
  const feedback = await value(await request("learn", feedbackPath(id)));
  expect(feedback).toMatchObject({ currentResult: "mentor_confirmed" });
  await value(await request("learn", feedbackPath(id), "u1", {
    confirm: "CONFIRM_FIRST_RETEST", reviewId: feedback.headId, reviewRevision: feedback.revision,
  }));
  const { retestSchedule: plan } = await value(await request("learn", feedbackPath(id)));
  const due = new Date(now.getTime() - 1000).toISOString().replace(/\.\d+Z$/, "Z");
  const schedule = await value(await request("learn", feedbackPath(id), "u1", {
    confirm: "UPDATE_FIRST_RETEST", action: "schedule", planId: plan.planId, expectedRevision: plan.revision,
    reviewId: plan.reviewId, reviewRevision: plan.reviewRevision, dueAt: due, timezone: "UTC",
    variant: "核对另一份合成记录", assistance: "independent",
  }));
  await clockAt(now);
  const worker = createRetestWorker(async () => learnDb.db);
  const claim = await worker.claim();
  expect(claim).toMatchObject({ planId: plan.planId });
  expect(await worker.deliver(claim!)).toBe(true);
  expect(await worker.deliver(claim!)).toBe(false);
  const retest = await createCourseAttempt("u1", "study-u1", "study.mentor");
  await submitOnHttp(retest, "u1", "另一份独立复测的原始记录", true);
  await value(await request("learn", feedbackPath(id), "u1", {
    confirm: "RECORD_PRACTICE_EVIDENCE", kind: "retest", targetAttemptId: retest, planRevision: schedule.revision,
  }));
  expect((await value(await request("learn", attemptPath(id) + "?evidence=1"))).practice)
    .toMatchObject([{ kind: "retest", attemptId: retest, state: "available" }]);
  expect((await readExport(await request("learn", exportPath(id)))).files.has("tool-first.json")).toBe(true);
  expect((await request("learn", exportPath(id), "u2")).status).toBe(403);
}, 20000);

it("L20802-RECOVERY reopens persisted apps without resurrecting admission, old QA references or mentor delegation", async () => {
  await enableFirstBatch();
  const qaPath = await toolRun("document-qa", true);
  const old: Artifact = await value(await request("tool", qaPath));
  const id = await seed.start();
  await value(await confirm(id, "first", old.ref));
  await seed.submit(id);
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(200);

  // Removing and re-adding an audience row previously re-exposed old QA generations.
  await learnDb.pg.exec("DELETE FROM learn_first_batch_audience WHERE offering_id='study.online' AND user_id='u1'");
  expect((await request("tool", qaPath)).ok).toBe(false);
  await learnDb.pg.exec("INSERT INTO learn_first_batch_audience VALUES('study.online','u1','2099-01-01')");
  expect((await request("tool", qaPath)).ok).toBe(false);
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(403);
  expect((await request("tool", qaPath, "u2")).status).toBe(404);

  const enrolled = (await learnDb.pg.query<{ self_revision: number }>(
    "SELECT self_revision FROM learn_enrollments WHERE id='study-u1'",
  )).rows[0];
  await value(await request("learn", "/api/manage/enrollments", "manager", {
    action: "grant", requestId: randomUUID(), offeringId: "study.online", userId: "u1",
    expectedRevision: Number(enrolled.self_revision), validFrom: "2020-01-01T00:00:00Z", validUntil: "2098-01-01T00:00:00Z",
  }));
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(403);
  expect((await request("tool", qaPath)).ok).toBe(false);
  const newQaPath = await toolRun("document-qa", true);
  expect((await request("tool", newQaPath)).status).toBe(200);

  await operationsCommand(learnDb.db, person(), "account", {
    action: "delete_goal", id: "g1", revision: 1, confirm: "DELETE_AFTER_30_DAYS",
  });
  expect((await request("learn", exportPath(id))).status).toBe(403);
  const deletion = (await learnDb.pg.query<{ id: string }>(
    "SELECT id FROM learn_privacy_deletions WHERE target_id='g1'",
  )).rows[0];
  await operationsCommand(learnDb.db, person(), "account", { action: "restore", id: deletion.id });
  expect((await value(await request("learn", attemptPath(id)))).text).toContain("本人核对完成");

  await learnDb.pg.exec("SELECT public.learn_recovery_lock()");
  await Promise.all([learnDb.pg.close(), toolDb.close()]);
  learnDb = await fixture(join(folder,"learn"), false);
  toolDb = new PGlite(join(folder,"tool"));
  await toolDb.waitReady;
  await learnDb.pg.exec("UPDATE learn_recovery_boundary SET quarantined=false WHERE id");
  expect((await learnDb.pg.query("SELECT offering_id FROM learn_first_batch_offerings")).rows).toEqual([]);
  expect((await request("learn", mentorPath(id), "teacher")).status).toBe(403);
  expect((await request("tool", qaPath)).ok).toBe(false);
  expect((await request("tool", newQaPath)).ok).toBe(false);
  for (const user of ["u1","u2"]) {
    for (const path of ["/api/learner/courses/adp-fde", "/api/learner/assessments",
      "/api/learner/courses/adp-fde/prerequisites?practice=1&mock=1&paper=m1"]) {
      expect((await request("learn", path, user)).status).toBe(403);
    }
  }
  expect((await request("learn", "/api/manage/courses/adp-fde/prerequisites?questionBank=1", "manager")).status).toBe(403);
}, 20000);
