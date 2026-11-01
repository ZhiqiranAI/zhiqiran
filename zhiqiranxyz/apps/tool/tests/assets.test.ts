import { it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { type Driver, type Json } from "@zhiqiranxyz/ai-execution";
import { type PromptInput } from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { workshopConfiguration } from "../src/server/workshop.server";
import { createToolPersistence } from "../src/server/persistence.server";
import { createPromptExecutor } from "../src/server/prompt-executor.server";
import { createRuntime } from "../src/server/runtime.server";
import { readConfig } from "../src/server/auth.server";
import { model, events, scripted } from "./prompt-fixtures";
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
let clock = Date.now(),
  externalClear = false;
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
  clock = Date.now();
  externalClear = false;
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
  store = createToolPersistence(driver, () => clock, {
    externalReferencesClear: async () => externalClear,
  });
});
const create = (key = "one", value: PromptInput = input(), owner = "u1") =>
  store.workshop.create(owner, {
    operation: value.operation,
    idempotencyKey: key,
    input: json(value),
  });
const execute = (id: string, t = scripted([events()])) =>
  createPromptExecutor(store, () => t.transport).execute(id, "workshop-worker");
const save = (over: Record<string, unknown> = {}) => ({
  idempotencyKey: "asset-one",
  name: "写作助手",
  tags: ["写作"],
  mode: "system" as const,
  text: "请根据{{facts}}写说明",
  variables: { facts: "仅使用给定资料" },
  ...over,
});
const asset = async (over: Record<string, unknown> = {}) =>
  store.assets.create("u1", save(over));
const version = async (
  id: string,
  baseRevision: number,
  baseVersionId: string,
  key = "version-two",
) =>
  store.assets.version("u1", id, {
    ...save({ idempotencyKey: key, text: "请精简{{facts}}" }),
    baseRevision,
    baseVersionId,
  });
it("F1103-SAVE manual private assets need no model or A/B and duplicate save is idempotent", async () => {
  const a = await asset(),
    again = await asset();
  expect(again).toEqual(a);
  expect((await store.assets.read("u1", a.id)).selected.variables).toEqual({
    facts: "仅使用给定资料",
  });
  expect((await pg.query("SELECT * FROM xyz_ai_requests")).rows).toHaveLength(
    0,
  );
  expect((await pg.query("SELECT * FROM xyz_ai_dispatches")).rows).toHaveLength(
    0,
  );
  await expect(asset({ name: "changed" })).rejects.toThrow(
    "IDEMPOTENCY_CONFLICT",
  );
});
it("F1103-VERSION immutable fixed versions and metadata CAS permit explicit branches from old versions", async () => {
  const a = await asset(),
    old = await store.assets.read("u1", a.id);
  const b = await version(a.id, 1, a.versionId);
  await expect(version(a.id, 1, a.versionId, "conflict")).rejects.toThrow(
    "ASSET_REVISION_CONFLICT",
  );
  const branch = await version(a.id, 2, a.versionId, "branch");
  expect((await store.assets.read("u1", a.id)).selected.parentId).toBe(
    a.versionId,
  );
  expect((await store.assets.read("u1", a.id, a.versionId)).selected).toEqual(
    old.selected,
  );
  expect(
    (await store.assets.reference("u1", old.selected.reference)).selected.text,
  ).toBe(save().text);
  expect((await store.assets.read("u1", a.id)).versions).toHaveLength(3);
  expect(b.revision).toBe(2);
  expect(branch.revision).toBe(3);
  expect(await version(a.id, 1, a.versionId)).toEqual(b);
});
it("F1103-OWNER every detail/list/fixed reference rejects other owners and tool IDs", async () => {
  const a = await asset(),
    v = await store.assets.read("u1", a.id);
  await expect(store.assets.read("u2", a.id)).rejects.toThrow("NOT_FOUND");
  await expect(
    store.assets.reference("u2", v.selected.reference),
  ).rejects.toThrow("NOT_FOUND");
  expect((await store.assets.list("u2")).items).toHaveLength(0);
  await pg.query(
    "UPDATE tool_lifecycle_resources SET tool_id='document-qa' WHERE id=$1",
    [a.id],
  );
  await expect(store.assets.read("u1", a.id)).rejects.toThrow("NOT_FOUND");
});
it("F1103-SOURCE only completed owned output can be saved and source withdrawal revokes transitive assets", async () => {
  const r = await create();
  await execute(r.id);
  await expect(asset({ sourceRunId: r.id, text: "forged" })).rejects.toThrow(
    "PROMPT_SOURCE_MISMATCH",
  );
  const a = await asset({ sourceRunId: r.id, text: "受控改写" });
  expect((await store.assets.read("u1", a.id)).selected.origin).toEqual({
    type: "run",
    id: r.id,
  });
  await store.lifecycle.remove("u1", "prompt-optimizer", r.id, 1);
  await expect(store.assets.read("u1", a.id)).rejects.toThrow("NOT_FOUND");
  await store.lifecycle.restore("u1", "prompt-optimizer", r.id, 2);
  await expect(store.assets.read("u1", a.id)).rejects.toThrow("NOT_FOUND");
  expect((await store.assets.list("u1")).items[0].accessible).toBe(false);
});
it("F1103-RUN fixed asset reference is in the execution dependency graph; newer content never rewrites old jobs", async () => {
  const a = await asset(),
    v = await store.assets.read("u1", a.id);
  const r = await create("from-asset", {
    ...input(v.selected.text),
    variables: v.selected.variables,
    assetRef: v.selected.reference,
  });
  await version(a.id, 1, a.versionId);
  await execute(r.id, scripted([events('{"prompt":"受控改写 {{facts}}"}')]));
  expect((await store.history.detail("u1", r.id)).input).toMatchObject({
    assetRef: v.selected.reference,
    prompt: v.selected.text,
  });
  const saved = await asset({
    idempotencyKey: "derived",
    text: "受控改写 {{facts}}",
    sourceRunId: r.id,
    baseAssetRef: v.selected.reference,
  });
  await store.lifecycle.remove("u1", "prompt-optimizer", a.id, 1);
  await expect(store.history.detail("u1", r.id)).rejects.toThrow("NOT_FOUND");
  await expect(store.assets.read("u1", saved.id)).rejects.toThrow("NOT_FOUND");
});
it("F1103-RESTORE thirty day restore repairs only same-asset lineage and never resurrects old refs or queued runs", async () => {
  const a = await asset(),
    v = await store.assets.read("u1", a.id);
  await version(a.id, 1, a.versionId);
  const r = await create("queued", {
    ...input(v.selected.text),
    variables: v.selected.variables,
    assetRef: v.selected.reference,
  });
  await store.lifecycle.remove("u1", "prompt-optimizer", a.id, 1);
  expect((await store.assets.list("u1", true)).items).toHaveLength(1);
  expect((await store.assets.list("u1")).items).toHaveLength(0);
  await store.lifecycle.restore("u1", "prompt-optimizer", a.id, 2);
  expect((await store.assets.read("u1", a.id)).versions).toHaveLength(2);
  await expect(
    store.assets.reference("u1", v.selected.reference),
  ).rejects.toThrow("PROMPT_REFERENCE_CHANGED");
  await expect(store.history.detail("u1", r.id)).rejects.toThrow("NOT_FOUND");
  expect(
    (
      await pg.query<{ state: string }>(
        "SELECT state FROM xyz_ai_requests WHERE id=$1",
        [r.id],
      )
    ).rows[0].state,
  ).toBe("failed");
  const t = scripted([]);
  await createPromptExecutor(store, () => t.transport).execute(
    r.id,
    "restored-worker",
  );
  expect(t.calls).toHaveLength(0);
});
it("F1103-PURGE retention and unresolved consumers fail closed; eligible purge erases private bodies while retaining hashes", async () => {
  const a = await asset();
  await store.lifecycle.remove("u1", "prompt-optimizer", a.id, 1);
  await expect(store.lifecycle.purge(a.id, 2)).rejects.toThrow(
    "RETENTION_WINDOW_ACTIVE",
  );
  clock += 31 * 86400000;
  await pg.query("UPDATE tool_principals SET expires_at=$1", [clock + 1e9]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [clock + 1e9]);
  await expect(
    store.lifecycle.restore("u1", "prompt-optimizer", a.id, 2),
  ).rejects.toThrow("RESTORE_WINDOW_EXPIRED");
  await expect(store.lifecycle.purge(a.id, 2)).rejects.toThrow(
    "RESOURCE_REFERENCES_UNCONFIRMED",
  );
  externalClear = true;
  await store.lifecycle.purge(a.id, 2);
  const v = (
    await pg.query<{ snapshot: unknown; record_hash: string }>(
      "SELECT snapshot,record_hash FROM tool_prompt_versions WHERE id=$1",
      [a.versionId],
    )
  ).rows[0];
  expect(v.snapshot).toEqual({});
  expect(v.record_hash).toMatch(/^[a-f0-9]{64}$/);
  await expect(store.assets.read("u1", a.id)).rejects.toThrow("NOT_FOUND");
});
it("F1103-INTEGRITY altered immutable content and parent lineage fail closed and block upgrade compatibility", async () => {
  const a = await asset();
  await pg.query(
    "UPDATE tool_prompt_versions SET snapshot=jsonb_set(snapshot,'{text}','\"changed\"') WHERE id=$1",
    [a.versionId],
  );
  await expect(store.assets.read("u1", a.id)).rejects.toThrow(
    "STORED_ASSET_INTEGRITY",
  );
  const issues = await driver.transaction((c) =>
    store.assets.compatibilityIssues(c),
  );
  expect(issues).toEqual(["UNREADABLE_ASSET_VERSION:" + a.versionId]);
  expect(
    await driver.transaction((c) =>
      store.assets.readerReferences(c, "prompt-asset-v1"),
    ),
  ).toBe(1);
});
it("F1103-HISTORY list/details include actual input, immutable conditions, partial status and accounting without replay", async () => {
  const r = await create();
  await execute(r.id);
  const list = await store.history.list("u1"),
    d = await store.history.detail("u1", r.id);
  expect(list.items[0].id).toBe(r.id);
  expect(d.accounting).toMatchObject({
    attempts: 1,
    costActualKnown: 20,
    costUnknown: false,
    successCharged: true,
  });
  expect(d.versions.engineBuild).toMatch(/^po-/);
  expect((await store.history.list("u2")).items).toHaveLength(0);
  await store.lifecycle.remove("u1", "prompt-optimizer", r.id, 1);
  expect((await store.history.list("u1", true)).items).toHaveLength(1);
  await expect(store.history.detail("u1", r.id)).rejects.toThrow();
  await store.lifecycle.restore("u1", "prompt-optimizer", r.id, 2);
  expect((await store.history.detail("u1", r.id)).run.id).toBe(r.id);
  expect(d.accounting.attempts).toBe(1);
});
it("F1103-LIMITS validates Unicode, tags, variables and cursor and disabled-tool writes create nothing", async () => {
  await expect(asset({ text: "😀".repeat(20001) })).rejects.toThrow();
  await expect(asset({ tags: ["x", "x"] })).rejects.toThrow();
  await expect(asset({ variables: [] })).rejects.toThrow();
  await expect(store.assets.list("u1", false, "bad")).rejects.toThrow();
  await pg.exec(
    "UPDATE tool_definitions SET status='preparing' WHERE id='prompt-optimizer'",
  );
  expect(await store.assets.describe("u1")).toEqual({ assetsReady: false });
  await expect(asset()).rejects.toThrow("TOOL_OPERATION_NOT_AVAILABLE");
  expect(
    (await pg.query("SELECT * FROM tool_prompt_assets")).rows,
  ).toHaveLength(0);
});

async function http() {
  const runtime = createRuntime(
    readConfig({ TOOL_ORIGIN: "http://127.0.0.1:3040" }),
    {
      ports: store.ports,
      assets: store.assets,
      history: store.history,
      lifecycle: store.lifecycle,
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
it("F1103-HTTP authenticated private save/export/delete/restore check current owner expected tool CSRF and headers", async () => {
  const { runtime, headers } = await http();
  const url = "http://127.0.0.1:3040/api/prompts",
    q = "?expectedToolId=prompt-optimizer";
  const post = await runtime.api(
    new Request(url + q, {
      method: "POST",
      headers,
      body: JSON.stringify(save()),
    }),
  );
  expect(post.status).toBe(201);
  const a = (await post.json()).data;
  const request = (
    suffix: string,
    method = "GET",
    value?: unknown,
    h = headers,
  ) =>
    runtime.api(
      new Request(url + "/" + a.id + suffix, {
        method,
        headers: h,
        ...(value ? { body: JSON.stringify(value) } : {}),
      }),
    );
  const exportResult = await request(
    "/export" + q + "&format=txt&versionId=" + a.versionId,
  );
  expect(await exportResult.text()).toBe(save().text);
  expect(exportResult.headers.get("cache-control")).toContain("no-store");
  expect(exportResult.headers.get("content-disposition")).toContain(
    "attachment",
  );
  expect((await request("?expectedToolId=document-qa")).status).toBe(404);
  expect(
    (
      await request(
        q,
        "DELETE",
        { expectedRevision: 1 },
        { ...headers, "x-csrf-token": "wrong" },
      )
    ).status,
  ).toBe(403);
  expect((await request(q, "DELETE", { expectedRevision: 1 })).status).toBe(
    200,
  );
  expect((await request("/export" + q)).status).toBe(404);
  expect(
    (await request("/restore" + q, "POST", { expectedRevision: 2 })).status,
  ).toBe(200);
  expect((await request(q)).status).toBe(200);
  const token = runtime.authority!.login("u2");
  expect(
    (
      await request(q, "GET", undefined, {
        ...headers,
        cookie: "zr_xyz_session=" + token,
      })
    ).status,
  ).toBe(404);
  expect((await pg.query("SELECT * FROM xyz_ai_requests")).rows).toHaveLength(
    0,
  );
});
it("F1103-SSO safe return retains only fixed prompt identifiers and never prompt bodies or arbitrary redirect parameters", async () => {
  const { safeReturnTo } = await import("../src/server/auth.server");
  const { definitions } = await import("@zhiqiranxyz/tool-contracts");
  const config = readConfig({ TOOL_ORIGIN: "http://127.0.0.1:3040" });
  expect(
    safeReturnTo(
      "/prompt-optimizer?asset=asset-one&version=version-one",
      config,
      definitions,
    ),
  ).toContain("asset=asset-one&version=version-one");
  expect(
    safeReturnTo(
      "/prompt-optimizer/prompts/asset-one?version=version-one",
      config,
      definitions,
    ),
  ).toContain("?version=version-one");
  for (const value of [
    "/prompt-optimizer?prompt=secret",
    "/prompt-optimizer?asset=a&asset=b",
    "/prompt-optimizer?redirect=evil",
    "/document-qa?version=a",
    "https://evil.invalid/",
  ])
    expect(() => safeReturnTo(value, config, definitions)).toThrow(
      "INVALID_RETURN_TO",
    );
});
it("F1103-COURSE frozen read contract rechecks current course permission before owned immutable version without granting cross-user access", async () => {
  const { readCoursePrompt } =
    await import("../../../packages/prompt-optimizer-adapter/src/course-reference-contract");
  const a = await asset(),
    v = await store.assets.read("u1", a.id);
  let allowed = true,
    reads = 0;
  const ports = {
    authorizeCurrentCourse: async () => {
      if (!allowed) throw Error("COURSE_REVOKED");
    },
    readCurrentOwnedVersion: async (
      actor: string,
      reference: typeof v.selected.reference,
    ) => {
      reads++;
      return store.assets.reference(actor, reference);
    },
  };
  const request = {
    courseId: "course-one",
    purpose: "mentor-read" as const,
    reference: v.selected.reference,
  };
  expect((await readCoursePrompt("u1", request, ports)).selected.id).toBe(
    a.versionId,
  );
  allowed = false;
  await expect(readCoursePrompt("u1", request, ports)).rejects.toThrow(
    "COURSE_REVOKED",
  );
  expect(reads).toBe(1);
  allowed = true;
  await expect(readCoursePrompt("u2", request, ports)).rejects.toThrow(
    "NOT_FOUND",
  );
});
it("F1103-RUNNER full F11 collects three slices only after both source-bound workshop predecessors and keeps real Gates closed", async () => {
  const policy = await import(
      new URL("../scripts/stage-policy.mjs", import.meta.url).href
    ),
    registry = JSON.parse(
      readFileSync(
        new URL("../acceptance/prerequisites.json", import.meta.url),
        "utf8",
      ),
    );
  expect(policy.parseArguments(["F", "--task", "L2-F11"]).mode).toBe("fixture");
  expect(policy.selectedSubtasks("L2-F11")).toEqual([
    "L2-F11-01",
    "L2-F11-02",
    "L2-F11-03",
  ]);
  expect(
    policy.assertPrerequisites(
      registry,
      (f: string) => readFileSync(new URL("../../../" + f, import.meta.url)),
      () => true,
      "L2-F11",
    ),
  ).toEqual(["L1-G-F", "L2-F09", "L2-F10", "L2-F11-01", "L2-F11-02"]);
  expect(() =>
    policy.assertPrerequisites(
      {
        ...registry,
        items: registry.items.filter(
          (x: { task: string }) => x.task !== "L2-F11-02",
        ),
      },
      () => Buffer.from("{}"),
      () => true,
      "L2-F11",
    ),
  ).toThrow();
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => policy.parseArguments([stage, "--task", "L2-F11"])).toThrow();
});
it("F1103-PAGINATION bounded private listings use validated stable cursors without leaking other owners", async () => {
  for (let i = 0; i < 52; i++)
    await asset({ idempotencyKey: "page-" + i, name: "资产 " + i });
  const first = await store.assets.list("u1");
  expect(first.items).toHaveLength(50);
  expect(first.nextCursor).toBeTruthy();
  const second = await store.assets.list("u1", false, first.nextCursor!);
  expect(second.items).toHaveLength(2);
  expect(second.nextCursor).toBeNull();
  expect(new Set([...first.items, ...second.items].map((x) => x.id)).size).toBe(
    52,
  );
  expect(
    (await store.assets.list("u2", false, first.nextCursor!)).items,
  ).toHaveLength(0);
});
it("F1103-PURGE-DEPENDENTS an externally cleared root cannot erase versions still referenced by an unpurged consumer", async () => {
  const a = await asset(),
    v = await store.assets.read("u1", a.id);
  await create("dependent", {
    ...input(v.selected.text),
    variables: v.selected.variables,
    assetRef: v.selected.reference,
  });
  await store.lifecycle.remove("u1", "prompt-optimizer", a.id, 1);
  clock += 31 * 86400000;
  externalClear = true;
  await expect(store.lifecycle.purge(a.id, 2)).rejects.toThrow(
    "RESOURCE_REFERENCES_UNCONFIRMED",
  );
  expect(
    (
      await pg.query<{ snapshot: { text: string } }>(
        "SELECT snapshot FROM tool_prompt_versions WHERE id=$1",
        [a.versionId],
      )
    ).rows[0].snapshot.text,
  ).toBe(save().text);
});
