import { createAccess } from "../src/server/access.server";
import { createDelegations } from "../src/server/delegation.server";
import { beforeAll, beforeEach, afterAll, it, expect, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import type postgres from "postgres";
import {
  createExecution,
  day,
  type Driver,
  type Json,
  type Report,
  type Hooks,
} from "@zhiqiranxyz/ai-execution";
import {
  createToolPersistence,
  sendOnce,
  type ToolConfig,
} from "../src/server/persistence.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  readConfig,
  createFixtureAuthority,
  csrfToken,
} from "../src/server/auth.server";
import {
  createPostgresDriver,
  validateDatabaseEnvironment,
} from "../src/server/configured-persistence.server";
let pg: PGlite,
  clock: number,
  store: ReturnType<typeof createToolPersistence>,
  driver: Driver;
const config: ToolConfig = {
  engineBuild: "fixture-engine-v1",
  adapterVersion: "adapter-v1",
  upstreamCommit: "fixture-only",
  templateVersion: "template-v1",
  modelConfigDigest: "model-v1",
  messageAssemblyVersion: "assembly-v1",
  schemaVersion: "v1",
  provider: "fixture-provider",
  safeIdempotency: false,
  priceVersion: "fixture-price-v1",
  maxCost: 100,
};
async function sql<T = Record<string, unknown>>(s: string, a: unknown[] = []) {
  return (await pg.query<T>(s, a)).rows;
}
const n = async (s: string, a: unknown[] = []) =>
  Number((await sql<{ n: number }>(s, a))[0].n);
const good = (id: string, cost: number | null = 30): Report => ({
  completion: "completed",
  quality: "valid",
  receiptId: "receipt-" + id,
  providerOperationId: "operation-" + id,
  cost,
  output: { text: "受控有效输出" },
});
const create = (
  key = "key-1",
  tool = "prompt-optimizer",
  owner = "u1",
  op = tool === "document-qa" ? "qa" : "optimize",
) =>
  store.runs.create(owner, tool, {
    idempotencyKey: key,
    operation: op,
    input: { text: "原始用户输入" },
  });
async function attempt(id: string, step = "main", worker = "worker-1") {
  const lease = await store.execution.claim(
      id,
      worker,
      config.engineBuild,
      config.adapterVersion,
    ),
    intent = await store.execution.prepare(lease, { step, mode: "normal" });
  return { lease, ...intent };
}
beforeAll(async () => {
  pg = new PGlite();
  await pg.waitReady;
  await pg.exec(
    await readFile(
      new URL(
        "../../../packages/ai-execution/db/001-execution.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await pg.exec(
    await readFile(
      new URL("../db/forward/001-tool-runtime.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    await readFile(
      new URL("../db/forward/002-control-lifecycle.sql", import.meta.url),
      "utf8",
    ),
  );
  await pg.exec(
    await readFile(
      new URL("../db/forward/003-engine-history.sql", import.meta.url),
      "utf8",
    ),
  );
  driver = {
    transaction: (work) =>
      pg.transaction((c) => work({ query: (s, a = []) => c.query(s, a) })),
  };
});
afterAll(async () => pg.close());
beforeEach(async () => {
  clock = Date.parse("2026-10-31T02:00:00Z");
  await pg.exec(
    "TRUNCATE tool_delegation_grants,tool_run_events,tool_run_steps,tool_runs,tool_entitlements,tool_definitions,tool_principals,xyz_ai_usage_ledger,xyz_ai_dispatch_attempts,xyz_ai_dispatches,xyz_ai_requests,xyz_ai_policies CASCADE",
  );
  await pg.exec(
    await readFile(
      new URL("../scripts/fixture-seed.sql", import.meta.url),
      "utf8",
    ),
  );
  // The explicit sample records are not real executions or quota successes.
  await pg.exec("DELETE FROM tool_runs; DELETE FROM xyz_ai_requests;");
  await pg.query("UPDATE tool_principals SET expires_at=$1", [clock + 1e9]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [clock + 1e9]);
  await pg.query(
    "UPDATE tool_definitions SET status='enabled',configuration=$1",
    [JSON.stringify(config)],
  );
  store = createToolPersistence(driver, () => clock);
});
it("F0902-REGISTRY durable explicit registry, entitlement expiry/revocation and stable route conflicts fail closed", async () => {
  expect((await store.ports.registry()).length).toBe(2);
  await expect(
    store.administration.register([
      {
        id: "third",
        routeBase: "/api",
        title: "x",
        order: 3,
        status: "enabled",
        sections: ["runs"],
        operations: ["qa"],
        configuration: config,
      },
    ]),
  ).rejects.toThrow("INVALID_REGISTRY");
  await expect(
    store.administration.register([
      {
        id: "prompt-optimizer",
        routeBase: "/changed",
        title: "x",
        order: 3,
        status: "enabled",
        sections: ["runs"],
        operations: ["qa"],
        configuration: config,
      },
    ]),
  ).rejects.toThrow("STABLE_ROUTE_CONFLICT");
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    false,
    clock + 10000,
  );
  await expect(create()).rejects.toThrow("NOT_FOUND");
  await store.administration.entitlement("u1", "prompt-optimizer", true, clock);
  await expect(create()).rejects.toThrow("NOT_FOUND");
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    true,
    clock + 10000,
  );
  await store.administration.principal("u1", false, clock + 10000);
  await expect(create()).rejects.toThrow("NOT_FOUND");
  expect(await n("SELECT count(*) n FROM xyz_ai_requests")).toBe(0);
});
it("F0902-IDEMPOTENCY concurrent same input reuses one durable run and reservation; different input or operation rejects", async () => {
  const [a, b] = await Promise.all([create(), create()]);
  expect(a.id).toBe(b.id);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_reserve'",
    ),
  ).toBe(1);
  await expect(
    store.runs.create("u1", "prompt-optimizer", {
      idempotencyKey: "key-1",
      operation: "optimize",
      input: { text: "tampered" },
    }),
  ).rejects.toThrow("IDEMPOTENCY_CONFLICT");
  await expect(
    create("key-1", "prompt-optimizer", "u1", "iterate"),
  ).rejects.toThrow("IDEMPOTENCY_CONFLICT");
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify({ ...config, engineBuild: "v2" }),
  ]);
  expect((await create()).id).toBe(a.id);
  expect((await store.execution.inspect(a.id)).snapshot).toMatchObject({
    engineBuild: config.engineBuild,
  });
});
it("F0902-OWNER API uses current SSO/Origin/CSRF and durable owner/tool runs; a browser cannot inject actor/snapshot", async () => {
  const authority = createFixtureAuthority(() => clock),
    token = authority.login("u1"),
    auth = readConfig({});
  const app = createRuntime(auth, {
    ports: store.ports,
    store: store.grants,
    runs: store.runs,
    authority,
    now: () => clock,
  });
  const call = (
    tool: string,
    value: unknown,
    extra: Record<string, string> = {},
  ) =>
    app.api(
      new Request("http://127.0.0.1:3040/api/tools/" + tool + "/runs", {
        method: "POST",
        headers: {
          cookie: "zr_xyz_session=" + token,
          origin: auth.origin,
          "x-csrf-token": csrfToken(token, auth),
          "content-type": "application/json",
          ...extra,
        },
        body: JSON.stringify(value),
      }),
    );
  const body = {
    operation: "optimize",
    idempotencyKey: "api-key",
    input: { text: "fixture" },
  };
  expect(
    (await call("prompt-optimizer", body, { "x-csrf-token": "wrong" })).status,
  ).toBe(403);
  expect(
    (await call("prompt-optimizer", { ...body, ownerId: "u2" })).status,
  ).toBe(400);
  const res = await call("prompt-optimizer", body);
  expect(res.status).toBe(202);
  const id = (await res.json()).data.id;
  const cancel = (tool: string, csrf = csrfToken(token, auth)) =>
    app.api(
      new Request(
        "http://127.0.0.1:3040/api/runs/" +
          id +
          "/cancel?expectedToolId=" +
          tool,
        {
          method: "POST",
          headers: {
            cookie: "zr_xyz_session=" + token,
            origin: auth.origin,
            "x-csrf-token": csrf,
          },
        },
      ),
    );
  expect((await cancel("prompt-optimizer", "bad")).status).toBe(403);
  expect((await cancel("document-qa")).status).toBe(404);
  expect((await cancel("prompt-optimizer")).status).toBe(200);
  expect((await store.execution.inspect(id)).state).toBe("canceled");
  await expect(store.runs.read("u2", "prompt-optimizer", id)).rejects.toThrow(
    "NOT_FOUND",
  );
  await expect(store.runs.read("u1", "document-qa", id)).rejects.toThrow(
    "NOT_FOUND",
  );
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    false,
    clock + 10000,
  );
  await expect(store.runs.read("u1", "prompt-optimizer", id)).rejects.toThrow(
    "NOT_FOUND",
  );
});
it("F0902-ATOMIC output, parent success and exactly one success charge roll back together on commit-path fault", async () => {
  const r = await create(),
    a = await attempt(r.id);
  let injected = false;
  const broken: Driver = {
    transaction: (work) =>
      driver.transaction((c) =>
        work({
          query: async <T>(s: string, p: unknown[] = []) => {
            if (
              s.startsWith("INSERT INTO xyz_ai_usage_ledger") &&
              p[3] === "success_commit"
            ) {
              injected = true;
              throw Error("INJECTED_BEFORE_COMMIT");
            }
            return c.query<T>(s, p);
          },
        }),
      ),
  };
  await expect(
    createToolPersistence(broken, () => clock).execution.record(
      a.lease,
      a.attemptId,
      good("atomic"),
    ),
  ).rejects.toThrow("INJECTED_BEFORE_COMMIT");
  expect(injected).toBe(true);
  expect((await store.execution.inspect(r.id)).state).toBe("running");
  expect(
    await n("SELECT count(*) n FROM tool_run_steps WHERE state='succeeded'"),
  ).toBe(0);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  await store.execution.record(a.lease, a.attemptId, good("atomic"));
  expect((await store.runs.read("u1", "prompt-optimizer", r.id)).state).toBe(
    "succeeded",
  );
  await store.execution.reconcile(a.attemptId, good("atomic"));
  await store.execution.reconcile(a.attemptId, {
    ...good("atomic"),
    receiptId: "same-operation-second-receipt",
  });
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
  ).toBe(1);
  expect(
    await n(
      "SELECT sum(amount) n FROM xyz_ai_usage_ledger WHERE kind='provider_receipt'",
    ),
  ).toBe(30);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(1);
});
it("F0902-CANCEL cancel before delivery releases parent quota but retains provider seat and cost; late output never revives it", async () => {
  const r = await create(),
    a = await attempt(r.id);
  expect((await store.runs.cancel("u1", "prompt-optimizer", r.id)).state).toBe(
    "canceled",
  );
  const parent = await store.execution.inspect(r.id);
  expect(parent.success_reserved).toBe(false);
  expect(parent.success_charged).toBe(false);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  expect(await n("SELECT sum(cost_reserved) n FROM xyz_ai_dispatches")).toBe(
    100,
  );
  await expect(
    store.execution.record(a.lease, a.attemptId, good("late")),
  ).rejects.toThrow("STALE_LEASE");
  await store.execution.reconcile(a.attemptId, good("late"));
  expect((await store.execution.inspect(r.id)).state).toBe("canceled");
  expect(
    (await store.runs.read("u1", "prompt-optimizer", r.id)).steps[0].output,
  ).toBe(null);
  expect(
    (
      await sql<{ response: unknown }>(
        "SELECT response FROM xyz_ai_dispatches WHERE id=$1",
        [a.dispatchId],
      )
    )[0].response,
  ).toBe(null);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
  const next = await create("next", "document-qa");
  expect(next.state).toBe("queued");
});
it("F0902-SUCCESS cancel after committed success returns completed and never refunds its charge", async () => {
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, good("done"));
  expect((await store.runs.cancel("u1", "prompt-optimizer", r.id)).state).toBe(
    "succeeded",
  );
  expect((await store.execution.inspect(r.id)).success_charged).toBe(true);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_release'",
    ),
  ).toBe(0);
});
it("F0902-QUOTA ten successes are shared across toolId and repeated terminal replay never consumes again", async () => {
  for (let i = 0; i < 10; i++) {
    const tool = i % 2 ? "document-qa" : "prompt-optimizer",
      r = await create("success-" + i, tool),
      a = await attempt(r.id);
    await store.execution.record(a.lease, a.attemptId, good("success-" + i));
    clock += 61000;
  }
  await expect(create("eleven", "document-qa")).rejects.toThrow(
    "SUCCESS_QUOTA",
  );
  expect((await create("success-0")).state).toBe("succeeded");
  expect(
    await n("SELECT count(*) n FROM xyz_ai_requests WHERE success_charged"),
  ).toBe(10);
});
it("F0902-DISPATCH thirty actual attempts including failed requests are shared across tools and never refunded", async () => {
  for (let i = 0; i < 30; i++) {
    const tool = i % 2 ? "document-qa" : "prompt-optimizer",
      r = await create("failed-" + i, tool),
      a = await attempt(r.id);
    await store.execution.record(a.lease, a.attemptId, {
      completion: "not_accepted",
      receiptId: "no-" + i,
      providerOperationId: "no-" + i,
      cost: 0,
    });
    clock += 11000;
  }
  const r = await create("31", "document-qa"),
    l = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    );
  await expect(
    store.execution.prepare(l, { step: "main", mode: "normal" }),
  ).rejects.toThrow("DISPATCH_QUOTA");
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE sent_confirmed",
    ),
  ).toBe(30);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_requests WHERE success_charged"),
  ).toBe(0);
});
it("F0902-GLOBAL five unresolved executions remain held across cancel, lease expiry and new tool requests", async () => {
  for (let i = 0; i < 5; i++) {
    const r = await create(
      "held-" + i,
      i % 2 ? "document-qa" : "prompt-optimizer",
    );
    await attempt(r.id);
    await store.runs.cancel(
      "u1",
      i % 2 ? "document-qa" : "prompt-optimizer",
      r.id,
    );
    clock += 10001;
  }
  const r = await create("sixth"),
    l = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    );
  await expect(
    store.execution.prepare(l, { step: "main", mode: "normal" }),
  ).rejects.toThrow("EXECUTION_FULL");
  clock += 130000;
  await store.execution.sweep();
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(5);
});
it("F0902-BUDGET mandatory budget, conservative unknown cost and positive end evidence protect later admissions", async () => {
  await pg.exec("DELETE FROM xyz_ai_policies");
  await expect(create()).rejects.toThrow("BUDGET_NOT_CONFIGURED");
  await pg.exec(
    "INSERT INTO xyz_ai_policies VALUES('default',100,10,30,20,60,'fixture-price-v1',0)",
  );
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, {
    completion: "unknown",
    receiptId: "unknown",
    cost: null,
  });
  await expect(create("next", "document-qa")).rejects.toThrow("DAILY_BUDGET");
  await expect(
    store.execution.reconcile(a.attemptId, {
      completion: "unknown",
      receiptId: "lie-zero",
      cost: 0,
    }),
  ).rejects.toThrow("UNCONFIRMED_COST");
  await store.execution.reconcile(a.attemptId, {
    ...good("end", null),
    output: undefined,
  });
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
  await expect(create("still-held")).rejects.toThrow("DAILY_BUDGET");
  await store.execution.reconcile(a.attemptId, {
    ...good("end", 25),
    receiptId: "usage-arrived",
    output: undefined,
  });
  expect((await create("after-usage")).state).toBe("queued");
});
it("F0902-LEASE lease expiry with a send intent becomes durable uncertain, cannot requeue or reclaim, never frees provider capacity", async () => {
  const r = await create(),
    a = await attempt(r.id);
  clock += 15001;
  await expect(
    store.execution.claim(
      r.id,
      "worker-2",
      config.engineBuild,
      config.adapterVersion,
    ),
  ).rejects.toThrow("REQUEST_TERMINAL");
  expect((await store.execution.inspect(r.id)).state).toBe("uncertain");
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  await expect(
    store.execution.record(a.lease, a.attemptId, good("old-worker")),
  ).rejects.toThrow("STALE_LEASE");
  expect((await create()).id).toBe(r.id);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(1);
});
it("F0902-FENCE safe pre-send lease recovery increments epoch without extending execution deadline and rejects old workers/builds", async () => {
  const r = await create();
  await expect(
    store.execution.claim(
      r.id,
      "worker-1",
      "new-engine",
      config.adapterVersion,
    ),
  ).rejects.toThrow("ENGINE_MISMATCH");
  const old = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    ),
    deadline = (await store.execution.inspect(r.id)).execution_deadline;
  clock += 15001;
  const fresh = await store.execution.claim(
    r.id,
    "worker-2",
    config.engineBuild,
    config.adapterVersion,
  );
  expect(fresh.epoch).toBe(old.epoch + 1);
  expect((await store.execution.inspect(r.id)).execution_deadline).toBe(
    deadline,
  );
  await expect(
    store.execution.prepare(old, { step: "main", mode: "normal" }),
  ).rejects.toThrow("STALE_LEASE");
  await store.execution.prepare(fresh, { step: "main", mode: "normal" });
});
it("F0902-DEADLINES queue timeout and execution timeout are fixed and retain outstanding seats/cost", async () => {
  const q = await create();
  clock += 120000;
  await store.execution.sweep();
  expect((await store.execution.inspect(q.id)).state).toBe("timed_out");
  const r = await create("after-queue"),
    a = await attempt(r.id);
  clock += 120000;
  await store.execution.sweep();
  expect((await store.execution.inspect(r.id)).state).toBe("timed_out");
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
  await expect(
    store.execution.record(a.lease, a.attemptId, good("expired")),
  ).rejects.toThrow("STALE_LEASE");
});
it("F0902-RETRY confirmed temporary nonacceptance resumes same logical dispatch/provider key with one new attempt", async () => {
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, {
    completion: "not_accepted",
    temporary: true,
    receiptId: "temporary",
    providerOperationId: "rejected-request",
    cost: 0,
  });
  const b = await store.execution.prepare(a.lease, {
    step: "main",
    mode: "resume",
    previousDispatchId: a.dispatchId,
  });
  expect(b.dispatchId).toBe(a.dispatchId);
  expect(b.providerKey).toBe(a.providerKey);
  await store.execution.record(a.lease, b.attemptId, good("retry"));
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatches")).toBe(1);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(2);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
  ).toBe(1);
});
it("F0902-IDEMPOTENT-PROVIDER guaranteed safe transport resume holds original seat/cost and settles logical usage once", async () => {
  await pg.query("UPDATE tool_definitions SET configuration=$1", [
    JSON.stringify({ ...config, safeIdempotency: true }),
  ]);
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, {
    completion: "transport_error",
    receiptId: "transport-failed",
    cost: null,
  });
  const b = await store.execution.prepare(a.lease, {
    step: "main",
    mode: "resume",
    previousDispatchId: a.dispatchId,
  });
  expect(b.dispatchId).toBe(a.dispatchId);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(2);
  expect(await n("SELECT sum(cost_reserved) n FROM xyz_ai_dispatches")).toBe(
    100,
  );
  await store.execution.record(a.lease, b.attemptId, good("same-logical-op"));
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(30);
});
it("F0902-REPAIR structure repair is a new dispatch bound to original output digest and shares the one retry budget", async () => {
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, {
    ...good("invalid"),
    quality: "invalid_structure",
    output: "bad structure",
  });
  const b = await store.execution.prepare(a.lease, {
    step: "main",
    mode: "repair",
    previousDispatchId: a.dispatchId,
  });
  expect(b.dispatchId).not.toBe(a.dispatchId);
  await store.execution.record(a.lease, b.attemptId, {
    completion: "not_accepted",
    temporary: true,
    receiptId: "repair-rejected",
    providerOperationId: "rejected",
    cost: 0,
  });
  expect((await store.execution.inspect(r.id)).state).toBe("failed");
  expect(
    (
      await sql<{ repair_of: string }>(
        "SELECT repair_of FROM xyz_ai_dispatches WHERE id=$1",
        [b.dispatchId],
      )
    )[0].repair_of,
  ).toBe(a.dispatchId);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(2);
});
it("F0902-UNSAFE unknown, truncated and non-temporary failure cannot trigger automatic retry or repair", async () => {
  for (const [i, report] of [
    { completion: "unknown", receiptId: "u", cost: null },
    { ...good("truncated"), quality: "truncated" },
    {
      completion: "not_accepted",
      receiptId: "permanent",
      providerOperationId: "permanent",
      cost: 0,
    },
  ].entries()) {
    const r = await create("unsafe-" + i),
      a = await attempt(r.id);
    await store.execution.record(a.lease, a.attemptId, report as Report);
    await expect(
      store.execution.prepare(a.lease, {
        step: "main",
        mode: "resume",
        previousDispatchId: a.dispatchId,
      }),
    ).rejects.toThrow("STALE_LEASE");
  }
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(3);
});
it("F0902-AB A/B are serial, share one success and max three attempts; successful A is never rerun", async () => {
  const r = await create("compare", "prompt-optimizer", "u1", "compare"),
    l = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    );
  await expect(
    store.execution.prepare(l, { step: "B", mode: "normal" }),
  ).rejects.toThrow("STEP_ORDER");
  const a = await store.execution.prepare(l, { step: "A", mode: "normal" });
  await store.execution.record(l, a.attemptId, good("A"));
  await expect(
    store.execution.prepare(l, { step: "A", mode: "normal" }),
  ).rejects.toThrow("STEP_NOT_PENDING");
  const b = await store.execution.prepare(l, { step: "B", mode: "normal" });
  await store.execution.record(l, b.attemptId, {
    completion: "not_accepted",
    temporary: true,
    receiptId: "B-retry",
    providerOperationId: "B-retry",
    cost: 0,
  });
  const c = await store.execution.prepare(l, {
    step: "B",
    mode: "resume",
    previousDispatchId: b.dispatchId,
  });
  await store.execution.record(l, c.attemptId, good("B"));
  expect(
    (await store.runs.read("u1", "prompt-optimizer", r.id)).result,
  ).toHaveLength(2);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(3);
  expect((await store.execution.inspect(r.id)).success_charged).toBe(true);
});
it("F0902-PARTIAL partial comparison preserves A and its cost, releases parent success, never repairs QA or comparison", async () => {
  const r = await create("partial", "prompt-optimizer", "u1", "compare"),
    a = await attempt(r.id, "A");
  await store.execution.record(a.lease, a.attemptId, good("partial-A"));
  const b = await store.execution.prepare(a.lease, {
    step: "B",
    mode: "normal",
  });
  await store.execution.record(a.lease, b.attemptId, {
    ...good("bad-B"),
    quality: "invalid_structure",
  });
  const view = await store.runs.read("u1", "prompt-optimizer", r.id);
  expect(view.state).toBe("failed");
  expect(view.partial).toBe(true);
  expect(view.steps[0].output).not.toBe(null);
  expect((await store.execution.inspect(r.id)).success_charged).toBe(false);
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(60);
});
it("F0902-RATE all tool IDs share per-minute rate and one active category; admission never leaks partial ledger", async () => {
  const r = await create();
  await expect(create("parallel", "document-qa")).rejects.toThrow(
    "CATEGORY_CONCURRENCY",
  );
  await store.runs.cancel("u1", "prompt-optimizer", r.id);
  for (let i = 1; i < 6; i++) {
    const x = await create("rate-" + i);
    await store.runs.cancel("u1", "prompt-optimizer", x.id);
  }
  await expect(create("rate-seven", "document-qa")).rejects.toThrow(
    "REQUEST_RATE",
  );
  expect(await n("SELECT count(*) n FROM xyz_ai_requests")).toBe(6);
});
// Admission and empty claims exercise hundreds of serial fixture transactions.
it("F0902-QUEUE 100 queued requests across users is a hard atomic global boundary", async () => {
  for (let i = 0; i < 101; i++) {
    const u = "queue-user-" + i;
    await store.administration.principal(u, true, clock + 1e7);
    await store.administration.entitlement(
      u,
      "prompt-optimizer",
      true,
      clock + 1e7,
    );
    if (i < 100) await create("q-" + i, "prompt-optimizer", u);
    else
      await expect(create("q-last", "prompt-optimizer", u)).rejects.toThrow(
        "QUEUE_FULL",
      );
  }
  expect(
    await n("SELECT count(*) n FROM xyz_ai_requests WHERE state='queued'"),
  ).toBe(100);
  for (const r of await sql<{ id: string }>(
    "SELECT id FROM xyz_ai_requests WHERE state='queued'",
  ))
    await store.execution.claim(
      r.id,
      "preflight-only",
      config.engineBuild,
      config.adapterVersion,
    );
  await expect(
    create("after-empty-claims", "prompt-optimizer", "queue-user-100"),
  ).rejects.toThrow("QUEUE_FULL");
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(0);
}, 90000);
it("F0902-DAY Asia/Shanghai day boundary applies to attempt/success buckets without extending or releasing old executions", async () => {
  clock = Date.parse("2026-10-31T15:59:59Z");
  await pg.query("UPDATE tool_principals SET expires_at=$1", [clock + 1e8]);
  await pg.query("UPDATE tool_entitlements SET expires_at=$1", [clock + 1e8]);
  const r = await create(),
    a = await attempt(r.id);
  await store.runs.cancel("u1", "prompt-optimizer", r.id);
  clock += 2000;
  const b = await create("new-day", "document-qa");
  expect((await store.execution.inspect(b.id)).quota_day).toBe("2026-11-01");
  expect(day(clock)).toBe("2026-11-01");
  expect(
    (
      await sql<{ quota_day: string }>(
        "SELECT quota_day FROM xyz_ai_dispatch_attempts WHERE id=$1",
        [a.attemptId],
      )
    )[0].quota_day,
  ).toBe("2026-10-31");
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(1);
});
it("F0902-REVOKE current entitlement/deletion blocks the next Worker step and owner query while known cost can still reconcile", async () => {
  const r = await create(),
    a = await attempt(r.id);
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    false,
    clock + 1e8,
  );
  await expect(
    store.execution.record(a.lease, a.attemptId, good("revoked")),
  ).rejects.toThrow("STALE_LEASE");
  await store.execution.reconcile(a.attemptId, good("revoked"));
  expect((await store.execution.inspect(r.id)).success_charged).toBe(false);
  await store.administration.entitlement(
    "u1",
    "prompt-optimizer",
    true,
    clock + 1e8,
  );
  expect((await store.execution.inspect(r.id)).state).toBe("failed");
  await pg.query("UPDATE tool_runs SET deleted=true WHERE id=$1", [r.id]);
  await expect(store.runs.read("u1", "prompt-optimizer", r.id)).rejects.toThrow(
    "NOT_FOUND",
  );
});
it("F0902-SEND platform invokes injected transport once per persisted attempt, stopped preflight sends nothing", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    );
  let calls = 0;
  await sendOnce(
    store,
    l,
    { step: "main", mode: "normal" },
    async () => {
      calls++;
      expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(
        1,
      );
      return good("transport");
    },
    new AbortController().signal,
  );
  expect(calls).toBe(1);
  const next = await create("stopped"),
    nl = await store.execution.claim(
      next.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    ),
    abort = new AbortController();
  abort.abort();
  await expect(
    sendOnce(
      store,
      nl,
      { step: "main", mode: "normal" },
      async () => {
        calls++;
        return good("should-not-send");
      },
      abort.signal,
    ),
  ).rejects.toThrow("WORKER_STOPPED");
  expect(calls).toBe(1);
});
it("F0902-PRODUCTION PostgreSQL driver factory rejects fixture and insecure configuration before any transport; schema has no automatic DDL", async () => {
  await expect(
    createPostgresDriver({
      TOOL_ADAPTER_MODE: "fixture",
      TOOL_DATABASE_URL: "postgres://secret@remote/db",
    }),
  ).rejects.toThrow("TOOL_REAL_DATABASE_DISABLED");
  expect(() =>
    validateDatabaseEnvironment({
      TOOL_ADAPTER_MODE: "real",
      TOOL_DATABASE_URL: "postgres://user@remote/db?sslmode=disable",
    }),
  ).toThrow("INVALID_TOOL_DATABASE_CONFIGURATION");
  expect(
    validateDatabaseEnvironment({
      TOOL_ADAPTER_MODE: "real",
      TOOL_DATABASE_URL: "postgres://user@approved-db/db",
    }),
  ).toBe("postgres://user@approved-db/db");
});
it("F0902-PRODUCTION PostgreSQL binds already serialized JSON text once for JSON and JSONB", async () => {
  const factory = vi.fn<
    (url: string, options: postgres.Options<{ json: postgres.PostgresType }>) => void
  >();
  vi.doMock("postgres", () => ({ default: factory }));
  try {
    await createPostgresDriver({
      TOOL_ADAPTER_MODE: "real",
      TOOL_DATABASE_URL: "postgres://user@approved-db/db",
    });
    const [url, options] = factory.mock.calls[0];
    expect(url).toBe("postgres://user@approved-db/db");
    const json = options?.types?.json;
    expect(json?.from).toEqual([114, 3802]);
    const snapshot = { model: "synthetic", settings: { temperature: 0 } };
    const encoded = JSON.stringify(snapshot);
    expect(json?.serialize(encoded)).toBe(encoded);
    expect(json?.serialize(snapshot)).toBe(encoded);
    expect(json?.serialize('"synthetic"')).toBe('"synthetic"');
    expect(json?.parse(encoded)).toEqual(snapshot);
    expect(options?.ssl).toEqual({ rejectUnauthorized: true });
  } finally {
    vi.doUnmock("postgres");
  }
});
// Shared execution-domain proof only: no coach UI/business acceptance is claimed.
it("F0902-SHARED coach contract consumer uses the same tables/global seats with independent 20/60 category allowances", async () => {
  const hooks: Hooks = {
    authorize: async () => {},
    create: async () => {},
    beforeStep: async () => {},
    saveStep: async () => ({ done: true, result: { text: "coach contract" } }),
    event: async () => {},
  };
  const shared = createExecution(driver, hooks, () => clock),
    spec = {
      ownerId: "u1",
      category: "coach" as const,
      entityId: "coach-contract",
      operation: "coach",
      idempotencyKey: "coach-key",
      input: { text: "contract" } as Json,
      snapshot: config as unknown as Json,
    };
  const tool = await create(),
    coach = await shared.create(spec);
  expect(coach.id).not.toBe(tool.id);
  await expect(
    shared.create({ ...spec, idempotencyKey: "coach-2" }),
  ).rejects.toThrow("CATEGORY_CONCURRENCY");
  await shared.cancel("u1", coach.id);
  await store.runs.cancel("u1", "prompt-optimizer", tool.id);
  for (let i = 0; i < 20; i++) {
    const r = await shared.create({
        ...spec,
        idempotencyKey: "coach-success-" + i,
      }),
      l = await shared.claim(
        r.id,
        "cw",
        config.engineBuild,
        config.adapterVersion,
      ),
      a = await shared.prepare(l, { step: "main", mode: "normal" });
    await shared.record(l, a.attemptId, good("coach-" + i));
    clock += 61000;
  }
  await expect(
    shared.create({ ...spec, idempotencyKey: "coach-21" }),
  ).rejects.toThrow("SUCCESS_QUOTA");
  expect((await create("tool-still-separate")).state).toBe("queued");
});
it("F0902-EVALUATION explicit evaluation policy is separate, cannot be selected by browser input or bypass global held seats", async () => {
  const r = await create();
  await store.runs.cancel("u1", "prompt-optimizer", r.id);
  await expect(
    store.runs.create("u1", "prompt-optimizer", {
      operation: "optimize",
      idempotencyKey: "inject",
      input: {},
      scope: "evaluation",
    } as never),
  ).rejects.toThrow("INVALID_REQUEST");
  const hooks: Hooks = {
    authorize: async () => {},
    create: async () => {},
    beforeStep: async () => {},
    saveStep: async () => ({ done: true, result: {} }),
    event: async () => {},
  };
  const shared = createExecution(driver, hooks, () => clock);
  const spec = {
    ownerId: "evaluation-operator",
    category: "tool" as const,
    entityId: "evaluation-contract",
    operation: "optimize",
    idempotencyKey: "eval",
    input: {} as Json,
    snapshot: config as unknown as Json,
    scope: "evaluation" as const,
  };
  await expect(shared.create(spec)).rejects.toThrow("BUDGET_NOT_CONFIGURED");
  await pg.exec(
    "INSERT INTO xyz_ai_policies VALUES('evaluation',100000,100,300,200,600,'fixture-price-v1',0)",
  );
  const evaluation = await shared.create(spec);
  expect(evaluation.scope).toBe("evaluation");
  for (let i = 0; i < 5; i++) {
    const r = await shared.create({
      ...spec,
      scope: "default",
      ownerId: "held-eval-" + i,
      idempotencyKey: "held-" + i,
    });
    const l = await shared.claim(
      r.id,
      "evaluation-worker",
      config.engineBuild,
      config.adapterVersion,
    );
    await shared.prepare(l, { step: "main", mode: "normal" });
    await shared.cancel(r.owner_id, r.id);
  }
  const l = await shared.claim(
    evaluation.id,
    "evaluation-worker",
    config.engineBuild,
    config.adapterVersion,
  );
  await expect(
    shared.prepare(l, { step: "main", mode: "normal" }),
  ).rejects.toThrow("EXECUTION_FULL");
});

it("F0902-COMMIT-UNKNOWN lost commit acknowledgement replays by key and queries completed outcome without new attempt", async () => {
  let lose = true;
  const uncertain: Driver = {
    async transaction<T>(
      work: (c: import("@zhiqiranxyz/ai-execution").Connection) => Promise<T>,
    ) {
      const result = await driver.transaction(work);
      if (
        lose &&
        typeof result === "object" &&
        result !== null &&
        "state" in result
      ) {
        lose = false;
        throw Error("COMMIT_ACK_UNKNOWN");
      }
      return result;
    },
  };
  const s = createToolPersistence(uncertain, () => clock);
  await expect(
    s.runs.create("u1", "prompt-optimizer", {
      idempotencyKey: "lost-create",
      operation: "optimize",
      input: { text: "原始用户输入" },
    }),
  ).rejects.toThrow("COMMIT_ACK_UNKNOWN");
  const r = await create("lost-create");
  expect(await n("SELECT count(*) n FROM xyz_ai_requests")).toBe(1);
  const a = await attempt(r.id);
  lose = true;
  await expect(
    s.execution.record(a.lease, a.attemptId, good("lost-success")),
  ).rejects.toThrow("COMMIT_ACK_UNKNOWN");
  expect((await store.runs.read("u1", "prompt-optimizer", r.id)).state).toBe(
    "succeeded",
  );
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(1);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_usage_ledger WHERE kind='success_commit'",
    ),
  ).toBe(1);
});
it("F0902-OVERRUN actual cost above conservative reserve is preserved and blocks later spending, never clamped to quota", async () => {
  await pg.exec("UPDATE xyz_ai_policies SET daily_budget=150");
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, good("overrun", 200));
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(200);
  await expect(create("after-overrun")).rejects.toThrow("DAILY_BUDGET");
});
it("F0902-RECEIPT conflicting duplicate provider receipts cannot change cost or reopen an ended operation", async () => {
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, good("unique"));
  await expect(
    store.execution.reconcile(a.attemptId, { ...good("unique"), cost: 31 }),
  ).rejects.toThrow("RECEIPT_CONFLICT");
  await expect(
    store.execution.reconcile(a.attemptId, {
      completion: "unknown",
      receiptId: "regression",
      cost: null,
    }),
  ).rejects.toThrow("EVIDENCE_REGRESSION");
  expect(await n("SELECT sum(cost_actual) n FROM xyz_ai_dispatches")).toBe(30);
});
it("F0902-PREFLIGHT durable intent explicitly abandoned before invoking transport releases only its proven unused reservation", async () => {
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.notSent(a.lease, a.attemptId);
  expect((await store.execution.inspect(r.id)).state).toBe("canceled");
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE sent_confirmed",
    ),
  ).toBe(0);
  expect(await n("SELECT sum(cost_reserved) n FROM xyz_ai_dispatches")).toBe(0);
});

it("F0902-COACH-ATTEMPTS sixty coach attempts remain separate from tool thirty in the same authority", async () => {
  const hooks: Hooks = {
    authorize: async () => {},
    create: async () => {},
    beforeStep: async () => {},
    saveStep: async () => ({ done: true, result: {} }),
    event: async () => {},
  };
  const shared = createExecution(driver, hooks, () => clock),
    spec = {
      ownerId: "u1",
      category: "coach" as const,
      entityId: "coach-contract",
      operation: "coach",
      input: {} as Json,
      snapshot: config as unknown as Json,
    };
  for (let i = 0; i < 60; i++) {
    const r = await shared.create({
        ...spec,
        idempotencyKey: "coach-fail-" + i,
      }),
      l = await shared.claim(
        r.id,
        "cw",
        config.engineBuild,
        config.adapterVersion,
      ),
      a = await shared.prepare(l, { step: "main", mode: "normal" });
    await shared.record(l, a.attemptId, {
      completion: "not_accepted",
      receiptId: "coach-no-" + i,
      providerOperationId: "coach-no-" + i,
      cost: 0,
    });
    clock += 11000;
  }
  const r = await shared.create({ ...spec, idempotencyKey: "coach-61" }),
    l = await shared.claim(
      r.id,
      "cw",
      config.engineBuild,
      config.adapterVersion,
    );
  await expect(
    shared.prepare(l, { step: "main", mode: "normal" }),
  ).rejects.toThrow("DISPATCH_QUOTA");
  await shared.cancel("u1", r.id);
  await expect(create("tool-too-soon")).rejects.toThrow("REQUEST_RATE");
  clock += 11000;
  const tool = await create("tool-independent"),
    a = await attempt(tool.id);
  await store.execution.record(a.lease, a.attemptId, good("tool-after-sixty"));
  expect(
    await n(
      "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE sent_confirmed",
    ),
  ).toBe(61);
});
it("F0902-RETRY-GUARDS retry rechecks cost budget and parent deadline before consuming an additional attempt", async () => {
  await pg.exec("UPDATE xyz_ai_policies SET daily_budget=100");
  const r = await create(),
    a = await attempt(r.id);
  await store.execution.record(a.lease, a.attemptId, {
    ...good("needs-repair", 100),
    quality: "invalid_structure",
    output: "invalid schema",
  });
  await expect(
    store.execution.prepare(a.lease, {
      step: "main",
      mode: "repair",
      previousDispatchId: a.dispatchId,
    }),
  ).rejects.toThrow("DAILY_BUDGET");
  expect((await store.execution.inspect(r.id)).retry_used).toBe(false);
  expect(await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts")).toBe(1);
  clock += 120000;
  await store.execution.sweep();
  expect((await store.execution.inspect(r.id)).state).toBe("timed_out");
});

it("F0902-ABORT worker stop during transport cannot publish a late valid result or success charge", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    ),
    controller = new AbortController();
  await sendOnce(
    store,
    l,
    { step: "main", mode: "normal" },
    async () => {
      controller.abort();
      return good("stopped-late");
    },
    controller.signal,
  );
  const v = await store.runs.read("u1", "prompt-optimizer", r.id);
  expect(v.state).toBe("canceled");
  expect(v.steps[0].output).toBe(null);
  expect((await store.execution.inspect(r.id)).success_charged).toBe(false);
  expect(
    await n("SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held"),
  ).toBe(0);
});

it("F0902-GRANTS JSONB key order cannot invalidate an exact persistent delegate and logout issuer revocation survives store reconstruction", async () => {
  const r = await create(),
    access = createAccess(store.ports),
    secret = "fixture-persistent-delegation-secret-32";
  const d = createDelegations(secret, store.grants, access, () => clock),
    token = await d.issue(
      "u1",
      "session-one",
      "prompt-optimizer",
      "run",
      r.id,
      "resource:read",
      "tool-internal",
    );
  const reconstructed = createToolPersistence(driver, () => clock),
    next = createDelegations(
      secret,
      reconstructed.grants,
      createAccess(reconstructed.ports),
      () => clock,
    );
  expect(
    (
      await next.authorize(
        token,
        "tool-internal",
        "resource:read",
        "prompt-optimizer",
        "run",
        r.id,
      )
    ).id,
  ).toBe(r.id);
  await next.revokeSession("session-one");
  await expect(
    d.authorize(
      token,
      "tool-internal",
      "resource:read",
      "prompt-optimizer",
      "run",
      r.id,
    ),
  ).rejects.toThrow("INVALID_DELEGATION");
});

it("F0902-HEARTBEAT renewal preserves epoch/deadline and allows only the current Worker to finish", async () => {
  const r = await create(),
    l = await store.execution.claim(
      r.id,
      "worker-1",
      config.engineBuild,
      config.adapterVersion,
    ),
    deadline = (await store.execution.inspect(r.id)).execution_deadline;
  clock += 10000;
  await store.execution.heartbeat(l);
  clock += 10000;
  expect((await store.execution.inspect(r.id)).execution_deadline).toBe(
    deadline,
  );
  expect((await store.execution.inspect(r.id)).lease_epoch).toBe(l.epoch);
  const a = await store.execution.prepare(l, { step: "main", mode: "normal" });
  await store.execution.record(l, a.attemptId, good("renewed"));
  expect((await store.execution.inspect(r.id)).state).toBe("succeeded");
});
