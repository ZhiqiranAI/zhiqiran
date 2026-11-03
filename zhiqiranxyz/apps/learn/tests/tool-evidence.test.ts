import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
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
    "TRUNCATE tool_principals,tool_definitions,xyz_ai_requests,xyz_ai_policies,xyz_ai_usage_ledger CASCADE",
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
  store = createToolPersistence(driver, Date.now, {
    requireDocumentQa: true,
    documentQaWorker: true,
  });
  ownerTool = toolAuth();
  ownerLearn = learnAuth();
  tool = toolRuntime(configT, {
    authority: ownerTool,
    ports: store.ports,
    evidenceStore: async () => store,
    evidenceTransport: transport,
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
async function toolRun(kind: ArtifactRef["toolId"] = "prompt-optimizer") {
  const isQa = kind === "document-qa";
  const input = isQa
    ? await prepareQa(
        { question: "原文?", sources: [{ kind: "text", text: "证据不转存" }] },
        async () => {
          throw Error();
        },
      )
    : { text: "fixture" };
  const run = await store.runs.create("u1", kind, {
    operation: isQa ? "qa" : "optimize",
    idempotencyKey: randomUUID(),
    input,
  });
  const lease = await store.execution.claim(
    run.id,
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
  return "/api/runs/" + run.id + "/artifact?expectedToolId=" + kind;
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
