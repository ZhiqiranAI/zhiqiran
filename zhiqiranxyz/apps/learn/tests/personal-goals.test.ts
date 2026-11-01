import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixture, reset, person } from "./platform-fixture";
import { createPersonalGoals } from "../src/server/personal-goals.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import {
  accountData,
  operationsCommand,
} from "../src/server/operations.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { personalGoalCommandSchema } from "../../../packages/core/src/courses/personal-goals";
let f: Awaited<ReturnType<typeof fixture>>,
  api: ReturnType<typeof createPersonalGoals>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => f.pg.close());
beforeEach(async () => {
  await reset(f.pg);
  api = createPersonalGoals(async () => f.db);
});
const profile = () => ({
  objective: "独立核对资料结论",
  minutesPerWeek: null,
  scenario: "",
  audience: "",
  deliverable: "",
  criteria: "",
  timeNotes: "",
});
const entry = (extra: Record<string, unknown> = {}) => ({
  prompt: "不用AI代写，独立列出可核对事实",
  state: "incomplete",
  work: "原始首版\n<untrusted>不得自动抓取</untrusted>\n",
  elapsedMinutes: null,
  allowedTools: "可查原始资料，不代写",
  usedTools: "",
  attested: true,
  ...extra,
});
const create = (extra: Record<string, unknown> = {}, user = "u1") =>
  api.command(person(user), {
    action: "create",
    requestId: randomUUID(),
    profile: profile(),
    enrollmentId: null,
    ...extra,
  });
async function baseline(id: string, extra: Record<string, unknown> = {}) {
  const g = await api.detail(person(), id);
  return api.command(person(), {
    action: "baseline",
    goalId: id,
    expectedRevision: g.revision,
    requestId: randomUUID(),
    entry: entry(),
    ...extra,
  });
}
it("L20201-MINIMAL personal-only user saves a minimal human goal and unknown capacity without creating enrollment class or baseline", async () => {
  await f.pg.exec("INSERT INTO learn_accounts VALUES('tool-only',true)");
  const result = await create({}, "tool-only"),
    list = await api.index(person("tool-only"));
  expect(list.goals).toHaveLength(1);
  expect(list.goals[0]).toMatchObject({
    id: result.goalId,
    enrollmentId: null,
    baselineCount: 0,
    profile: { minutesPerWeek: null, scenario: "", audience: "" },
  });
  for (const table of ["learn_enrollments", "learn_memberships"])
    expect(
      (
        await f.pg.query(
          "SELECT * FROM " + table + " WHERE user_id='tool-only'",
        )
      ).rows,
    ).toEqual([]);
  expect(
    (await api.detail(person("tool-only"), result.goalId)).baselines,
  ).toEqual([]);
});
it("L20201-PROGRESSIVE zero capacity and optional scenario audience deliverable criteria can be explicitly completed without fabricating ability", async () => {
  const g = await create();
  await api.command(person(), {
    action: "update",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    enrollmentId: null,
    profile: {
      ...profile(),
      minutesPerWeek: 0,
      scenario: "资料核对",
      audience: "本人",
      deliverable: "事实表",
      criteria: "每项有出处",
      timeNotes: "暂时没有可用时间",
    },
  });
  const actual = await api.detail(person(), g.goalId);
  expect(actual.profile?.minutesPerWeek).toBe(0);
  expect(actual.profile?.criteria).toBe("每项有出处");
  expect(actual.baselines).toEqual([]);
  expect(actual.revision).toBe(2);
});
it("L20201-ORIGINAL baseline keeps exact original text tools elapsed self-report and target snapshot after later goal edits", async () => {
  const g = await create();
  await baseline(g.goalId, {
    entry: entry({ state: "completed", elapsedMinutes: 12 }),
  });
  await api.command(person(), {
    action: "update",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    enrollmentId: null,
    profile: { ...profile(), objective: "调整后的目标", minutesPerWeek: 90 },
  });
  const b = (await api.detail(person(), g.goalId)).baselines[0];
  expect(b.work).toBe(entry().work);
  expect(b.elapsedMinutes).toBe(12);
  expect(b.goalRevision).toBe(1);
  expect(b.goalSnapshot.objective).toBe(profile().objective);
  expect(b.goalSnapshot.minutesPerWeek).toBeNull();
  expect(b.entryMethod).toBe("self_reported_manual");
});
it("L20201-UNABLE unable and incomplete states preserve empty work and unknown elapsed rather than inventing completion or zero minutes", async () => {
  const g = await create();
  for (const state of ["unable", "incomplete"])
    await baseline(g.goalId, {
      entry: entry({ state, work: "", elapsedMinutes: null }),
    });
  const detail = await api.detail(person(), g.goalId);
  expect(detail.baselines.map((b) => b.state)).toEqual([
    "incomplete",
    "unable",
  ]);
  expect(
    detail.baselines.every((b) => b.work === "" && b.elapsedMinutes === null),
  ).toBe(true);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_task_outcomes WHERE enrollment_id='e1'",
      )
    ).rows,
  ).toHaveLength(0);
  expect(
    (await f.pg.query("SELECT * FROM learn_prerequisite_receipts")).rows,
  ).toHaveLength(0);
});
it("L20201-MANUAL no AI origin owner model or manufactured first-version fields are accepted and attestation never defaults true", async () => {
  const g = await create();
  for (const bad of [
    { ...entry(), source: "ai" },
    { ...entry(), attested: false },
    { ...entry(), state: "completed", work: "", elapsedMinutes: null },
    { ...entry(), origin: "human" },
    { ...entry(), owner: "u2" },
  ])
    await expect(baseline(g.goalId, { entry: bad })).rejects.toMatchObject({
      code: "INVALID_GOAL",
    });
  expect((await api.detail(person(), g.goalId)).baselineCount).toBe(0);
  expect(
    personalGoalCommandSchema.safeParse({
      action: "create",
      requestId: randomUUID(),
      profile: profile(),
      enrollmentId: null,
      owner: "u2",
    }).success,
  ).toBe(false);
});
it("L20201-BOUNDS whitespace goals unknown fields negative excessive fractional and nonfinite capacities reject without partial writes", async () => {
  for (const patch of [
    { objective: "   " },
    { minutesPerWeek: -1 },
    { minutesPerWeek: 10081 },
    { minutesPerWeek: 0.5 },
    { minutesPerWeek: Infinity },
    { criteria: "x".repeat(2001) },
    { model: "ai" },
  ])
    await expect(
      create({ profile: { ...profile(), ...patch } }),
    ).rejects.toMatchObject({ code: "INVALID_GOAL" });
  expect((await api.index(person())).goals.map((g) => g.id)).toEqual(["g1"]);
});
it("L20201-OWNER other users teacher management and expired principals cannot read change or append another owner baseline", async () => {
  const g = await create();
  await baseline(g.goalId);
  await expect(api.detail(person("u2"), g.goalId)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    api.command(person("u2"), {
      action: "update",
      goalId: g.goalId,
      expectedRevision: 1,
      requestId: randomUUID(),
      enrollmentId: null,
      profile: profile(),
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  for (const surface of ["teacher", "management", "reviewer"] as const)
    await expect(
      f.db.withIdentity(person(), surface, (c) =>
        c.query("SELECT public.learn_goal_detail($1,NULL)", [g.goalId]),
      ),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    api.index({ ...person(), expiresAt: "2000-01-01" }),
  ).rejects.toMatchObject({ code: "AUTH_REQUIRED" });
});
it("L20201-ASSOCIATION only existing current owner course can be linked while revoked course leaves personal records editable", async () => {
  await f.pg.query("INSERT INTO learn_current_courses VALUES($1,$2,$3)", [
    "s1",
    JSON.stringify({ subject: { id: "s1" } }),
    "a".repeat(64),
  ]);
  const g = await create({ enrollmentId: "e1" });
  await expect(create({ enrollmentId: "e2" })).rejects.toThrow();
  await baseline(g.goalId);
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='e1'");
  expect((await api.index(person())).courses).toEqual([]);
  const d = await api.detail(person(), g.goalId);
  expect(d.baselineCount).toBe(1);
  await api.command(person(), {
    action: "update",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    enrollmentId: "e1",
    profile: { ...profile(), objective: "个人记录继续" },
  });
  await baseline(g.goalId);
  expect((await api.detail(person(), g.goalId)).baselineCount).toBe(2);
});
it("L20201-CAS stale edits and stale baseline context fail and do not overwrite original work", async () => {
  const g = await create();
  await api.command(person(), {
    action: "update",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    enrollmentId: null,
    profile: profile(),
  });
  await expect(
    baseline(g.goalId, { expectedRevision: 1 }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  expect((await api.detail(person(), g.goalId)).baselineCount).toBe(0);
});
it("L20201-IDEMPOTENCY unknown-response replay creates exactly one goal and one baseline and never replaces later target changes", async () => {
  const command = {
    action: "create",
    requestId: randomUUID(),
    profile: profile(),
    enrollmentId: null,
  };
  const g = await api.command(person(), command);
  expect((await api.command(person(), command)).goalId).toBe(g.goalId);
  const b = {
    action: "baseline",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    entry: entry(),
  };
  const first = await api.command(person(), b);
  expect((await api.command(person(), b)).baselineId).toBe(first.baselineId);
  await api.command(person(), {
    action: "update",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    enrollmentId: null,
    profile: { ...profile(), objective: "新目标" },
  });
  await api.command(person(), b);
  expect((await api.detail(person(), g.goalId)).baselineCount).toBe(1);
  await expect(
    api.command(person(), { ...b, entry: entry({ work: "changed" }) }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
it("L20201-LEGACY existing objectives remain unfilled profiles until owner explicitly supplies a plan before adding a baseline", async () => {
  const g = await api.detail(person(), "g1");
  expect(g.profile).toBeNull();
  await expect(baseline("g1")).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await api.command(person(), {
    action: "update",
    goalId: "g1",
    expectedRevision: g.revision,
    requestId: randomUUID(),
    enrollmentId: null,
    profile: { ...profile(), objective: g.objective },
  });
  await baseline("g1");
  expect((await api.detail(person(), "g1")).baselineCount).toBe(1);
});
it("L20201-PAGES bounded goal and original baseline pagination keeps all records reachable without crossing owners", async () => {
  const g = await create();
  for (let i = 0; i < 23; i++)
    await baseline(g.goalId, { entry: entry({ work: "baseline-" + i }) });
  const first = await api.detail(person(), g.goalId),
    second = await api.detail(person(), g.goalId, first.nextBefore!);
  expect(first.baselines).toHaveLength(20);
  expect(second.baselines).toHaveLength(3);
  expect(second.baselines.at(-1)?.work).toBe("baseline-0");
  expect(
    new Set([...first.baselines, ...second.baselines].map((b) => b.id)).size,
  ).toBe(23);
  await expect(
    api.detail(person("u2"), g.goalId, first.nextBefore!),
  ).rejects.toThrow();
  for (let i = 0; i < 52; i++)
    await f.pg.query(
      "INSERT INTO learn_goals(id,user_id,objective)VALUES($1,'u1','legacy')",
      ["zz-" + String(i).padStart(3, "0")],
    );
  const a = await api.index(person()),
    b = await api.index(person(), a.nextCursor!);
  expect(a.goals).toHaveLength(50);
  expect([...a.goals, ...b.goals].some((x) => x.id === g.goalId)).toBe(true);
});
it("L20201-EXPORT account data includes only owner plans original work snapshots and preserves manual provenance", async () => {
  const g = await create();
  await baseline(g.goalId);
  const own = (await accountData(f.db, person(), true)).personalGoalPlans!;
  expect(own.baselines).toHaveLength(1);
  expect((own.baselines[0] as { work: string }).work).toBe(entry().work);
  expect(
    (await accountData(f.db, person("u2"), true)).personalGoalPlans?.baselines,
  ).toEqual([]);
});
it("L20201-PRIVACY soft deletion hides data and blocks old commands restore preserves raw work purge removes it without reviving capability", async () => {
  const g = await create();
  await baseline(g.goalId);
  await operationsCommand(f.db, person(), "account", {
    action: "delete_goal",
    id: g.goalId,
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await expect(api.detail(person(), g.goalId)).rejects.toThrow();
  const d = (
    await f.pg.query<{ id: string }>(
      "SELECT id FROM learn_privacy_deletions WHERE target_id=$1",
      [g.goalId],
    )
  ).rows[0];
  await operationsCommand(f.db, person(), "account", {
    action: "restore",
    id: d.id,
  });
  expect((await api.detail(person(), g.goalId)).baselines[0].work).toBe(
    entry().work,
  );
  const current = await api.detail(person(), g.goalId);
  await operationsCommand(f.db, person(), "account", {
    action: "delete_goal",
    id: g.goalId,
    revision: current.revision,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await f.pg.query(
    "UPDATE learn_privacy_deletions SET purge_at=statement_timestamp()-interval '1 second'WHERE target_id=$1",
    [g.goalId],
  );
  await f.pg.query("SELECT public.learn_retention_run(statement_timestamp())");
  expect(
    (
      await f.pg.query("SELECT * FROM learn_goal_baselines WHERE goal_id=$1", [
        g.goalId,
      ])
    ).rows,
  ).toEqual([]);
  expect(
    (
      await f.pg.query("SELECT * FROM learn_goal_plans WHERE goal_id=$1", [
        g.goalId,
      ])
    ).rows,
  ).toEqual([]);
});
it("L20201-ERASURE account purge clears raw baseline snapshots and command responses before anonymizing owner", async () => {
  const g = await create();
  await baseline(g.goalId);
  await f.pg.query("SELECT public.learn_purge_person($1)", ["u1"]);
  expect((await f.pg.query("SELECT * FROM learn_goal_baselines")).rows).toEqual(
    [],
  );
  expect((await f.pg.query("SELECT * FROM learn_goal_plans")).rows).toEqual([]);
  expect(
    (
      await f.pg.query<{ response: unknown }>(
        "SELECT response FROM learn_goal_commands",
      )
    ).rows.every((r) => JSON.stringify(r.response) === "{}"),
  ).toBe(true);
  expect(
    (await f.pg.query("SELECT * FROM learn_accounts WHERE user_id='u1'")).rows,
  ).toEqual([]);
});
it("L20201-RECOVERY replay of a purged privacy decision clears restored baseline data and keeps deleted targets inaccessible", async () => {
  const g = await create();
  await baseline(g.goalId);
  const hashes = (
    await f.pg.query<{ identity: string; target: string }>(
      "SELECT public.learn_private_id('u1')identity,public.learn_private_id($1)target",
      [g.goalId],
    )
  ).rows[0];
  await f.pg.query("SELECT public.learn_recovery_lock()");
  await f.pg.query("SELECT public.learn_recovery_replay($1::jsonb)", [
    JSON.stringify({
      events: [
        {
          seq: 1,
          event: {
            table: "learn_privacy_deletions",
            operation: "UPDATE",
            row: {
              identityHash: hashes.identity,
              targetHash: hashes.target,
              kind: "goal",
              state: "purged",
              purgeAt: "2000-01-01T00:00:00Z",
            },
          },
        },
      ],
    }),
  ]);
  expect((await f.pg.query("SELECT * FROM learn_goal_baselines")).rows).toEqual(
    [],
  );
  await expect(api.detail(person(), g.goalId)).rejects.toThrow();
});
it("L20201-SQL actual Web role can initialize owner service but cannot mutate raw tables or baseline rows and Worker cannot enter manual writer", async () => {
  for (const role of ["web", "worker"])
    await f.pg.exec("CREATE ROLE learn_" + role + "_runtime");
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  const db = createDatabase({
      transaction: (work) =>
        f.pg.transaction(async (tx) => {
          await tx.query("SET LOCAL ROLE learn_web_runtime");
          return work(tx as SqlConnection);
        }),
    }),
    web = createPersonalGoals(async () => db),
    g = await web.command(person(), {
      action: "create",
      requestId: randomUUID(),
      profile: profile(),
      enrollmentId: null,
    });
  expect((await web.detail(person(), g.goalId)).objective).toBe(
    profile().objective,
  );
  await web.command(person(), {
    action: "baseline",
    goalId: g.goalId,
    expectedRevision: 1,
    requestId: randomUUID(),
    entry: entry(),
  });
  expect((await web.detail(person(), g.goalId)).baselines[0].work).toBe(
    entry().work,
  );
  for (const sql of [
    "UPDATE learn_goal_baselines SET work='forged'",
    "SELECT public.learn_goal_data('g1')",
  ]) {
    await expect(
      db.withIdentity(person(), "learner", (c) => c.query(sql)),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  }
  await expect(
    f.db.withIdentity(person(), "learner", async (c) => {
      await c.query("SET LOCAL ROLE learn_worker_runtime");
      return c.query("SELECT public.learn_goal_command('{}')");
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20201-HTTP current identity same-origin CSRF strict fields body limit and owner gate protect every manual write and raw read", async () => {
  const authority = createFixtureAuthority(),
    config = readConfig({
      LEARN_ADAPTER_MODE: "fixture",
      LEARN_ORIGIN: "http://127.0.0.1:3020",
    }),
    runtime = createRuntime(config, authority, fetch, async () => f.db),
    origin = config.origin,
    session = authority.login("u1"),
    cookie = "zr_xyz_session=" + session,
    headers = {
      cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": (
        await (
          await runtime.api(
            new Request(origin + "/api/auth/session", { headers: { cookie } }),
          )
        ).json()
      ).data.csrfToken,
    },
    url = origin + "/api/personal/goals";
  expect((await runtime.api(new Request(url))).status).toBe(401);
  const body = {
    action: "create",
    requestId: randomUUID(),
    profile: profile(),
    enrollmentId: null,
  };
  const good = await runtime.api(
    new Request(url, { method: "POST", headers, body: JSON.stringify(body) }),
  );
  expect(good.status).toBe(200);
  const g = (await good.json()).data;
  expect(
    (
      await runtime.api(
        new Request(url + "/" + g.goalId, {
          headers: { cookie: "zr_xyz_session=" + authority.login("u2") },
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        new Request(url, {
          method: "POST",
          headers: { ...headers, origin: "http://evil.invalid" },
          body: JSON.stringify(body),
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await runtime.api(
        new Request(url, {
          method: "POST",
          headers,
          body: JSON.stringify({ ...body, source: "ai" }),
        }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(url, { method: "POST", headers, body: " ".repeat(65537) }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await runtime.api(
        new Request(url + "/" + g.goalId + "?before=-1", { headers }),
      )
    ).status,
  ).toBe(400);
});
it("L20201-PERSIST original records survive actual local SQL close and reopen with stable owner and no model or enrollment creation", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "goal-plan-persist-"));
  let store: Awaited<ReturnType<typeof fixture>> | undefined;
  try {
    store = await fixture(folder);
    await reset(store.pg);
    const service = createPersonalGoals(async () => store!.db),
      g = await service.command(person(), {
        action: "create",
        requestId: randomUUID(),
        profile: profile(),
        enrollmentId: null,
      });
    await service.command(person(), {
      action: "baseline",
      goalId: g.goalId,
      expectedRevision: 1,
      requestId: randomUUID(),
      entry: entry(),
    });
    await store.pg.close();
    store = await fixture(folder, false);
    expect((await service.detail(person(), g.goalId)).baselines[0].work).toBe(
      entry().work,
    );
    await expect(service.detail(person("u2"), g.goalId)).rejects.toThrow();
  } finally {
    await store?.pg.close();
    await rm(folder, { recursive: true, force: true });
  }
}, 20000);
it("L20201-FORWARD additive SQL is repeatable without rewriting existing goals profiles baseline originals or idempotency receipts", async () => {
  const g = await create();
  const b = await baseline(g.goalId);
  await f.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/020-personal-goal-plans.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect((await api.detail(person(), g.goalId)).baselines[0].id).toBe(
    b.baselineId,
  );
});
it("L20201-RUNNER manual-goal subtask requires source-bound full F01 evidence while F02 continuation package and real stages remain closed", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(policy.selectSuite("F", "L2-F02-01").assertions).toContain(
    "L20201-MINIMAL",
  );
  for (const task of ["L2-F02", "L2-F02-02", "L2-F02-03"])
    expect(() => policy.selectSuite("F", task)).toThrow();
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => policy.selectSuite(stage, "L2-F02-01")).toThrow();
});
