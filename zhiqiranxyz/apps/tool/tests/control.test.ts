import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { digest, type Driver, type Json } from "@zhiqiranxyz/ai-execution";
import {
  createToolPersistence,
  type ToolConfig,
} from "../src/server/persistence.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  createFixtureAuthority,
  readConfig,
  csrfToken,
} from "../src/server/auth.server";
import { eventCursor, eventResponse } from "../src/server/sse.server";
import { createAccess } from "../src/server/access.server";
import { createDelegations } from "../src/server/delegation.server";
let pg: PGlite,
  driver: Driver,
  store: ReturnType<typeof createToolPersistence>,
  now: number,
  authority: ReturnType<typeof createFixtureAuthority>,
  runtime: ReturnType<typeof createRuntime>;
const cfg: ToolConfig = {
  engineBuild: "fixture-engine-03",
  adapterVersion: "v1",
  upstreamCommit: "fixture-only",
  templateVersion: "v1",
  modelConfigDigest: "v1",
  messageAssemblyVersion: "v1",
  schemaVersion: "v1",
  provider: "fixture-provider",
  safeIdempotency: false,
  priceVersion: "fixture-price-v1",
  maxCost: 100,
};
const auth = readConfig({}),
  origin = auth.origin;
async function sql<T = Record<string, unknown>>(s: string, p: unknown[] = []) {
  return (await pg.query<T>(s, p)).rows;
}
const count = async (s: string, p: unknown[] = []) =>
  Number((await sql<{ n: number }>(s, p))[0].n);
const create = (key = "key-03", tool = "prompt-optimizer", owner = "u1") =>
  store.runs.create(owner, tool, {
    operation: tool === "prompt-optimizer" ? "optimize" : "qa",
    idempotencyKey: key,
    input: { text: "controlled private input" },
  });
const session = (id = "u1") => {
  const token = authority.login(id);
  return { cookie: "zr_xyz_session=" + token, csrf: csrfToken(token, auth) };
};
async function call(
  path: string,
  s = session(),
  method = "GET",
  body?: unknown,
  extra: Record<string, string> = {},
) {
  return runtime.api(
    new Request(origin + path, {
      method,
      headers: {
        cookie: s.cookie,
        origin,
        "x-csrf-token": s.csrf,
        "content-type": "application/json",
        ...extra,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
}
async function resource(
  id: string,
  kind: "prompt" | "asset" = "prompt",
  sources: string[] = [],
  owner = "u1",
  tool = "prompt-optimizer",
) {
  return store.lifecycle.register(owner, tool, {
    id,
    kind,
    label: "受控资源 " + id,
    contentDigest: digest(id),
    sample: true,
    sources,
  });
}
beforeAll(async () => {
  pg = new PGlite();
  await pg.waitReady;
  for (const u of [
    "../../../packages/ai-execution/db/001-execution.sql",
    "../db/forward/001-tool-runtime.sql",
    "../db/forward/002-control-lifecycle.sql",
    "../db/forward/003-engine-history.sql",
    "../db/forward/004-prompt-comparisons.sql",
    "../db/forward/005-prompt-assets.sql",
  ])
    await pg.exec(await readFile(new URL(u, import.meta.url), "utf8"));
  driver = {
    transaction: (w) =>
      pg.transaction((c) => w({ query: (s, p = []) => c.query(s, p) })),
  };
});
afterAll(() => pg.close());
beforeEach(async () => {
  now = Date.parse("2026-11-01T02:00:00Z");
  await pg.exec(
    "TRUNCATE tool_principals,tool_definitions,xyz_ai_usage_ledger,xyz_ai_dispatch_attempts,xyz_ai_dispatches,xyz_ai_requests,xyz_ai_policies CASCADE",
  );
  await pg.exec(
    await readFile(
      new URL("../scripts/fixture-seed.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    await readFile(
      new URL("../scripts/fixture-seed-03.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    "DELETE FROM tool_lifecycle_resources;DELETE FROM tool_runs;DELETE FROM xyz_ai_requests;",
  );
  await pg.query("UPDATE tool_principals SET expires_at=$1", [now + 1e10]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [now + 1e10]);
  await pg.query("UPDATE tool_manager_assignments SET expires_at=$1", [
    now + 1e10,
  ]);
  await pg.query(
    "UPDATE tool_definitions SET status='enabled',configuration=$1",
    [JSON.stringify(cfg)],
  );
  store = createToolPersistence(driver, () => now, {
    adapterAvailable: async () => true,
  });
  authority = createFixtureAuthority(() => now);
  runtime = createRuntime(auth, {
    ports: store.ports,
    runs: store.runs,
    store: store.grants,
    management: store.management,
    lifecycle: store.lifecycle,
    authority,
    now: () => now,
    streamWait: async () => {},
  });
});
it("F0903-QUERY store reconstruction and repeated GET preserve original ID, outputs and attempt counts without executing", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "w",
      cfg.engineBuild,
      cfg.adapterVersion,
    ),
    a = await store.execution.prepare(l, { step: "main", mode: "normal" });
  await store.execution.record(l, a.attemptId, {
    completion: "completed",
    quality: "valid",
    receiptId: "q-receipt",
    providerOperationId: "q-operation",
    cost: 20,
    output: { text: "private output" },
  });
  const reconstructed = createToolPersistence(driver, () => now);
  for (let i = 0; i < 3; i++)
    expect(
      (await reconstructed.runs.read("u1", "prompt-optimizer", r.id)).result,
    ).toEqual([{ step: "main", output: { text: "private output" } }]);
  expect((await create()).id).toBe(r.id);
  expect(await count("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(
    1,
  );
  const s = session();
  expect(
    (await call("/api/runs/" + r.id + "?expectedToolId=document-qa", s)).status,
  ).toBe(404);
  expect(
    (
      await call(
        "/api/runs/" + r.id + "?expectedToolId=prompt-optimizer",
        session("u2"),
      )
    ).status,
  ).toBe(404);
});
it("F0903-RESUME SSE uses contiguous persistent sequence and Last-Event-ID, reconnecting never re-dispatches", async () => {
  const r = await create(),
    s = session(),
    path = "/api/runs/" + r.id + "/events?expectedToolId=prompt-optimizer";
  const response = await call(path, s);
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const reader = response.body!.getReader(),
    first = new TextDecoder().decode((await reader.read()).value);
  expect(first).toContain("id: 1\n");
  await reader.cancel();
  const l = await store.execution.claim(
      r.id,
      "worker",
      cfg.engineBuild,
      cfg.adapterVersion,
    ),
    a = await store.execution.prepare(l, { step: "main", mode: "normal" });
  const again = await call(path, s, "GET", undefined, { "last-event-id": "1" }),
    next = again.body!.getReader();
  expect(new TextDecoder().decode((await next.read()).value)).toContain(
    "id: 2\n",
  );
  await next.cancel();
  expect(await count("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(
    1,
  );
  expect((await store.execution.inspect(r.id)).state).toBe("running");
  expect(
    (
      await call(path + "&after=1", s, "GET", undefined, {
        "last-event-id": "2",
      })
    ).status,
  ).toBe(200);
  expect(a.attemptId).toBeTruthy();
});
it("F0903-CURSOR malformed, future and gapped event cursors fail closed and event DTO never returns arbitrary payload", async () => {
  const r = await create(),
    s = session(),
    p = "/api/runs/" + r.id + "/events?expectedToolId=prompt-optimizer";
  for (const id of ["-1", "01", "1\n2", "NaN", "2147483648"]) {
    if (id.includes("\n"))
      expect(() =>
        eventCursor(
          new Request(origin + p, { headers: { "last-event-id": id } }),
        ),
      ).toThrow();
    else
      expect(
        (await call(p, s, "GET", undefined, { "last-event-id": id })).status,
      ).toBe(400);
  }
  expect(
    (await call(p, s, "GET", undefined, { "last-event-id": "99" })).status,
  ).toBe(409);
  await sql("UPDATE tool_run_events SET payload=$2 WHERE run_id=$1", [
    r.id,
    JSON.stringify({
      step: "main",
      secret: "NEVER_SSE_SECRET",
      rawProviderError: "NEVER_SSE_SECRET",
    }),
  ]);
  const res = await call(p, s),
    rd = res.body!.getReader(),
    text = new TextDecoder().decode((await rd.read()).value);
  expect(text).not.toContain("NEVER_SSE_SECRET");
  await rd.cancel();
  await sql("UPDATE tool_run_events SET seq=2 WHERE run_id=$1", [r.id]);
  await expect(
    store.runs.events("u1", "prompt-optimizer", r.id, 0),
  ).rejects.toThrow("EVENT_SEQUENCE_GAP");
});
it("F0903-STREAM-REVOKE before first pull and between pulls current entitlement or SSO revocation emits no private content", async () => {
  const r = await create(),
    s = session(),
    p = "/api/runs/" + r.id + "/events?expectedToolId=prompt-optimizer";
  const response = await call(p, s),
    reader = response.body!.getReader();
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    false,
    now + 10000,
  );
  const text = new TextDecoder().decode((await reader.read()).value);
  expect(text).toContain("access_changed");
  expect(text).not.toContain("id: 1");
  expect((await reader.read()).done).toBe(true);
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    true,
    now + 10000,
  );
  const second = await call(p, s),
    rd = second.body!.getReader();
  await rd.read();
  await runtime.auth.logout(
    new Request(origin, { headers: { cookie: s.cookie } }),
  );
  expect(new TextDecoder().decode((await rd.read()).value)).toContain(
    "access_changed",
  );
  expect((await rd.read()).done).toBe(true);
  expect((await call(p, s)).status).toBe(401);
});
it("F0903-DISCONNECT canceling or aborting an SSE connection does not cancel, replay or charge its parent", async () => {
  const r = await create(),
    abort = new AbortController(),
    response = await eventResponse(
      new Request(origin + "/events", { signal: abort.signal }),
      "u1",
      "prompt-optimizer",
      r.id,
      store.runs,
      async () => ({ userId: "u1", sessionId: "fixed" }),
      async () => {},
    );
  const rd = response.body!.getReader();
  await rd.read();
  abort.abort();
  expect((await rd.read()).done).toBe(true);
  expect((await store.execution.inspect(r.id)).state).toBe("queued");
  expect(await count("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(
    0,
  );
});
it("F0903-MANAGEMENT publisher duties are independent of global admin and browser actor/config injection is refused", async () => {
  const user = session("u1"),
    manager = session("u2");
  expect((await call("/api/manage/tools", user)).status).toBe(403);
  expect((await call("/api/manage/tools", manager)).status).toBe(200);
  expect(
    (
      await call("/api/manage/tools/prompt-optimizer", manager, "POST", {
        action: "disable",
        expectedRevision: 1,
        actor: "u2",
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await call(
        "/api/manage/tools/prompt-optimizer",
        manager,
        "POST",
        { action: "disable", expectedRevision: 1 },
        { "x-csrf-token": "wrong" },
      )
    ).status,
  ).toBe(403);
  await sql(
    "UPDATE tool_manager_assignments SET active=false WHERE actor_id='u2'",
  );
  expect((await call("/api/manage/tools", manager)).status).toBe(403);
  expect(await count("SELECT count(*) n FROM tool_management_audit")).toBe(0);
});
it("F0903-PUBLISH default adapter readiness fails closed; CAS publishing and order changes are audited atomically", async () => {
  const defaultStore = createToolPersistence(driver, () => now);
  await expect(
    defaultStore.management.update("u2", "prompt-optimizer", {
      action: "publish",
      expectedRevision: 1,
    }),
  ).rejects.toThrow("TOOL_ADAPTER_NOT_READY");
  await store.management.update("u2", "prompt-optimizer", {
    action: "reorder",
    expectedRevision: 1,
    order: 9,
  });
  expect((await store.ports.registry())[0].id).toBe("document-qa");
  await expect(
    store.management.update("u2", "prompt-optimizer", {
      action: "disable",
      expectedRevision: 1,
    }),
  ).rejects.toThrow("CATALOG_REVISION_CONFLICT");
  await store.management.update("u2", "prompt-optimizer", {
    action: "publish",
    expectedRevision: 2,
  });
  expect(await count("SELECT count(*) n FROM tool_management_audit")).toBe(2);
});
it("F0903-DISABLE disable retires jobs and old streams but retains unknown supplier seats; republish does not revive them", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "worker",
      cfg.engineBuild,
      cfg.adapterVersion,
    ),
    a = await store.execution.prepare(l, { step: "main", mode: "normal" });
  const s = session(),
    response = await call(
      "/api/runs/" + r.id + "/events?expectedToolId=prompt-optimizer",
      s,
    ),
    rd = response.body!.getReader();
  await rd.read();
  await store.management.update("u2", "prompt-optimizer", {
    action: "disable",
    expectedRevision: 1,
  });
  await expect(store.runs.read("u1", "prompt-optimizer", r.id)).rejects.toThrow(
    "NOT_FOUND",
  );
  expect(
    await count(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
    ),
  ).toBe(1);
  await store.management.update("u2", "prompt-optimizer", {
    action: "publish",
    expectedRevision: 2,
  });
  expect(new TextDecoder().decode((await rd.read()).value)).toContain(
    "access_changed",
  );
  expect((await store.execution.inspect(r.id)).state).toBe("failed");
  await expect(
    store.execution.record(l, a.attemptId, {
      completion: "unknown",
      receiptId: "late",
      cost: null,
    }),
  ).rejects.toThrow("STALE_LEASE");
});
it("F0903-EXTEND a synthetic third tool publishes, routes, runs and settles through the unchanged common ledger", async () => {
  await store.administration.register([
    {
      id: "synthetic-third",
      routeBase: "/synthetic-third",
      title: "第三合成工具",
      order: 0,
      status: "preparing",
      sections: ["runs"],
      operations: ["qa"],
      configuration: cfg,
    },
  ]);
  expect((await runtime.catalog()).map((x) => x.id)).not.toContain(
    "synthetic-third",
  );
  await store.administration.entitlement(
    "u1",
    "synthetic-third",
    true,
    now + 100000,
  );
  await store.management.update("u2", "synthetic-third", {
    action: "publish",
    expectedRevision: 1,
  });
  expect((await runtime.catalog())[0].id).toBe("synthetic-third");
  const s = session(),
    info = await call("/api/login-info?returnTo=%2Fsynthetic-third%2Fruns", s);
  expect((await info.json()).data.returnTo).toBe(
    origin + "/synthetic-third/runs",
  );
  const page = await runtime.page(
    new Request(origin, { headers: { cookie: s.cookie } }),
    "/synthetic-third/runs",
  );
  expect(page.tool.id).toBe("synthetic-third");
  const r = await create("third", "synthetic-third"),
    l = await store.execution.claim(
      r.id,
      "third-worker",
      cfg.engineBuild,
      cfg.adapterVersion,
    ),
    a = await store.execution.prepare(l, { step: "main", mode: "normal" });
  await store.execution.record(l, a.attemptId, {
    completion: "completed",
    quality: "valid",
    receiptId: "third",
    providerOperationId: "third-op",
    cost: 10,
    output: { text: "synthetic output" },
  });
  expect((await store.runs.read("u1", "synthetic-third", r.id)).state).toBe(
    "succeeded",
  );
  expect(
    await count("SELECT count(*) n FROM xyz_ai_requests WHERE success_charged"),
  ).toBe(1);
});
it("F0903-EMPTY catalog can be empty after all tools are unpublished and direct pages remain inaccessible", async () => {
  await store.management.update("u2", "prompt-optimizer", {
    action: "disable",
    expectedRevision: 1,
  });
  await store.management.update("u2", "document-qa", {
    action: "disable",
    expectedRevision: 1,
  });
  expect(await runtime.catalog()).toEqual([]);
  await expect(
    runtime.page(
      new Request(origin, { headers: { cookie: session().cookie } }),
      "/prompt-optimizer",
    ),
  ).rejects.toThrow("NOT_FOUND");
});
it("F0903-DELETE deleting a run invalidates read/delegate/SSE and retires its parent without freeing unresolved capacity", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "worker",
      cfg.engineBuild,
      cfg.adapterVersion,
    );
  await store.execution.prepare(l, { step: "main", mode: "normal" });
  const d = createDelegations(
      "fixture-lifecycle-delegate-secret-32",
      store.grants,
      createAccess(store.ports),
      () => now,
    ),
    token = await d.issue(
      "u1",
      "session",
      "prompt-optimizer",
      "run",
      r.id,
      "resource:read",
      "tool-internal",
    );
  const s = session(),
    p = "/api/resources/" + r.id + "?expectedToolId=prompt-optimizer";
  expect(
    (await call(p, session("u2"), "DELETE", { expectedRevision: 1 })).status,
  ).toBe(404);
  expect((await call(p, s, "DELETE", { expectedRevision: 0 })).status).toBe(
    400,
  );
  const deleted = await call(p, s, "DELETE", { expectedRevision: 1 });
  expect(deleted.status).toBe(200);
  expect((await deleted.json()).data.revision).toBe(2);
  expect(
    (await call("/api/runs/" + r.id + "?expectedToolId=prompt-optimizer", s))
      .status,
  ).toBe(404);
  await expect(
    d.authorize(
      token,
      "tool-internal",
      "resource:read",
      "prompt-optimizer",
      "run",
      r.id,
    ),
  ).rejects.toThrow("NOT_FOUND");
  expect((await store.execution.inspect(r.id)).state).toBe("failed");
  expect(
    await count(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
    ),
  ).toBe(1);
});
it("F0903-RESTORE restore is revision-bound within 30 days and never revives grants, streams, jobs or old source edges", async () => {
  const r = await create(),
    source = await resource("source-03"),
    child = await resource("derived-03", "prompt", [source.id]);
  await store.lifecycle.remove("u1", "prompt-optimizer", source.id, 1);
  await expect(
    store.lifecycle.read("u1", "prompt-optimizer", child.id),
  ).rejects.toThrow("NOT_FOUND");
  await store.lifecycle.restore("u1", "prompt-optimizer", source.id, 2);
  await expect(
    store.lifecycle.read("u1", "prompt-optimizer", child.id),
  ).rejects.toThrow("NOT_FOUND");
  const response = await call(
      "/api/runs/" + r.id + "/events?expectedToolId=prompt-optimizer",
    ),
    rd = response.body!.getReader();
  await rd.read();
  const signer = createDelegations(
      "fixture-restore-generation-secret-32",
      store.grants,
      createAccess(store.ports),
      () => now,
    ),
    oldToken = await signer.issue(
      "u1",
      "restore-session",
      "prompt-optimizer",
      "run",
      r.id,
      "resource:read",
      "tool-internal",
    );
  await store.lifecycle.remove("u1", "prompt-optimizer", r.id, 1);
  await expect(
    store.lifecycle.restore("u1", "prompt-optimizer", r.id, 1),
  ).rejects.toThrow("RESOURCE_REVISION_CONFLICT");
  await store.lifecycle.restore("u1", "prompt-optimizer", r.id, 2);
  await expect(
    signer.authorize(
      oldToken,
      "tool-internal",
      "resource:read",
      "prompt-optimizer",
      "run",
      r.id,
    ),
  ).rejects.toThrow("INVALID_DELEGATION");
  expect((await store.execution.inspect(r.id)).state).toBe("failed");
  expect(new TextDecoder().decode((await rd.read()).value)).toContain(
    "access_changed",
  );
  await store.lifecycle.remove("u1", "prompt-optimizer", r.id, 3);
  now += 30 * 86400000;
  await expect(
    store.lifecycle.restore("u1", "prompt-optimizer", r.id, 4),
  ).rejects.toThrow("RESTORE_WINDOW_EXPIRED");
});
it("F0903-SOURCES source deletion blocks bound runs/transitive records and current resource generation protects model ingress", async () => {
  const parent = await resource("owned-input", "asset"),
    r = await create();
  await store.lifecycle.bind("u1", "prompt-optimizer", r.id, [parent.id], 1);
  const l = await store.execution.claim(
    r.id,
    "worker",
    cfg.engineBuild,
    cfg.adapterVersion,
  );
  await store.execution.prepare(l, { step: "main", mode: "normal" });
  await expect(
    store.lifecycle.bind("u1", "prompt-optimizer", r.id, [], 2),
  ).rejects.toThrow("RESOURCE_ALREADY_IN_USE");
  await store.lifecycle.remove("u1", "prompt-optimizer", parent.id, 1);
  await expect(store.runs.read("u1", "prompt-optimizer", r.id)).rejects.toThrow(
    "NOT_FOUND",
  );
  expect((await store.execution.inspect(r.id)).state).toBe("failed");
  expect(
    await count(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held",
    ),
  ).toBe(1);
});
it("F0903-CONTRACT lifecycle metadata refuses foreign ownership, cross-tool sources, cycles and real asset fabrication", async () => {
  const a = await resource("a"),
    b = await resource("b", "asset", [a.id]);
  await expect(
    store.lifecycle.bind("u1", "prompt-optimizer", a.id, [b.id], 1),
  ).rejects.toThrow("RESOURCE_DEPENDENCY_CYCLE");
  await resource("foreign", "asset", [], "u2");
  await expect(resource("child", "prompt", ["foreign"])).rejects.toThrow(
    "NOT_FOUND",
  );
  await resource("qa-source", "asset", [], "u1", "document-qa");
  await expect(resource("cross", "prompt", ["qa-source"])).rejects.toThrow(
    "NOT_FOUND",
  );
  await expect(
    store.lifecycle.register("u1", "prompt-optimizer", {
      id: "fake-real",
      kind: "asset",
      label: "bad",
      contentDigest: digest("bad"),
      sample: false,
    }),
  ).rejects.toThrow("INVALID_RESOURCE_CONTRACT");
});
it("F0903-PURGE physical payload purge requires retention expiry and authoritative reference clearance, preserves cost and tombstones", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "worker",
      cfg.engineBuild,
      cfg.adapterVersion,
    ),
    a = await store.execution.prepare(l, { step: "main", mode: "normal" });
  await store.execution.record(l, a.attemptId, {
    completion: "completed",
    quality: "valid",
    receiptId: "purge",
    providerOperationId: "purge-op",
    cost: 25,
    output: { text: "private payload" },
  });
  await store.lifecycle.remove("u1", "prompt-optimizer", r.id, 1);
  await expect(store.lifecycle.purge(r.id, 2)).rejects.toThrow(
    "RETENTION_WINDOW_ACTIVE",
  );
  now += 30 * 86400000;
  await expect(store.lifecycle.purge(r.id, 2)).rejects.toThrow(
    "RESOURCE_REFERENCES_UNCONFIRMED",
  );
  const cleared = createToolPersistence(driver, () => now, {
    externalReferencesClear: async () => true,
  });
  await cleared.lifecycle.purge(r.id, 2);
  expect(
    (
      await sql<{ input: Json }>("SELECT input FROM tool_runs WHERE id=$1", [
        r.id,
      ])
    )[0].input,
  ).toEqual({});
  expect((await store.execution.inspect(r.id)).result).toBe(null);
  expect(await count("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(
    25,
  );
  await expect(
    cleared.lifecycle.restore("u1", "prompt-optimizer", r.id, 3),
  ).rejects.toThrow("NOT_FOUND");
});
it("F0903-ATOMIC management and deletion rollback on fault with no partial audit, retirement or policy changes", async () => {
  const r = await create();
  const broken: Driver = {
    transaction: (w) =>
      driver.transaction((c) =>
        w({
          query: async <T>(s: string, p: unknown[] = []) => {
            if (s.startsWith("INSERT INTO tool_management_audit"))
              throw Error("INJECTED_AUDIT_FAILURE");
            return c.query<T>(s, p);
          },
        }),
      ),
  };
  await expect(
    createToolPersistence(broken, () => now).management.update(
      "u2",
      "prompt-optimizer",
      { action: "disable", expectedRevision: 1 },
    ),
  ).rejects.toThrow("INJECTED_AUDIT_FAILURE");
  expect((await store.execution.inspect(r.id)).state).toBe("queued");
  expect((await runtime.catalog())[0].status).toBe("enabled");
  expect(await count("SELECT count(*) n FROM tool_management_audit")).toBe(0);
});

it("F0903-FORWARD additive lifecycle indexing preserves existing deleted runs and never resets an unknown restore window", async () => {
  const legacy = new PGlite();
  await legacy.waitReady;
  try {
    for (const path of [
      "../../../packages/ai-execution/db/001-execution.sql",
      "../db/forward/001-tool-runtime.sql",
      "../scripts/fixture-seed.sql",
    ])
      await legacy.exec(await readFile(new URL(path, import.meta.url), "utf8"));
    await legacy.exec(
      "UPDATE tool_runs SET deleted=true WHERE id='sample-prompt-run'",
    );
    await legacy.exec(
      await readFile(
        new URL("../db/forward/002-control-lifecycle.sql", import.meta.url),
        "utf8",
      ),
    );
    await legacy.exec(
      await readFile(
        new URL("../db/forward/003-engine-history.sql", import.meta.url),
        "utf8",
      ),
    );
    const oldDriver: Driver = {
        transaction: (w) =>
          legacy.transaction((c) => w({ query: (s, p = []) => c.query(s, p) })),
      },
      restored = createToolPersistence(oldDriver, () => Date.now());
    expect(await restored.ports.resource("sample-prompt-run")).toBe(null);
    await expect(
      restored.runs.read("u1", "prompt-optimizer", "sample-prompt-run"),
    ).rejects.toThrow("NOT_FOUND");
    await expect(
      restored.lifecycle.restore(
        "u1",
        "prompt-optimizer",
        "sample-prompt-run",
        1,
      ),
    ).rejects.toThrow("RESTORE_WINDOW_EXPIRED");
  } finally {
    await legacy.close();
  }
});

it("L20801-TOOL-ORDER admits document QA publication only after the prompt workshop is published", async () => {
  await store.management.update("u2", "prompt-optimizer", { action: "disable", expectedRevision: 1 });
  await store.management.update("u2", "document-qa", { action: "disable", expectedRevision: 1 });
  await expect(store.management.update("u2", "document-qa", {
    action: "publish", expectedRevision: 2,
  })).rejects.toThrow("PROMPT_PUBLICATION_REQUIRED");
  expect(await runtime.catalog()).toEqual([]);
  expect(await count("SELECT count(*) n FROM tool_management_audit")).toBe(2);
  await store.management.update("u2", "prompt-optimizer", { action: "publish", expectedRevision: 2 });
  expect((await runtime.catalog()).map((item) => item.id)).toEqual(["prompt-optimizer"]);
  await store.management.update("u2", "document-qa", { action: "publish", expectedRevision: 2 });
  expect((await runtime.catalog()).map((item) => item.id)).toEqual(["prompt-optimizer","document-qa"]);
  expect(await count("SELECT count(*) n FROM tool_management_audit")).toBe(4);
});
