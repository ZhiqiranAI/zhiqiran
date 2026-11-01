import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fixture, reset, person, self } from "./platform-fixture";
import {
  selfIndex,
  claimSelf,
  commandSelf,
} from "../src/server/self-entitlements.server";
import { resolveAccess } from "../src/server/access.server";
import { createRuntime } from "../src/server/runtime.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  f = await fixture();
}, 20000);
afterAll(async () => {
  await f.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(
    "DELETE FROM learn_task_outcomes;DELETE FROM learn_enrollments WHERE mode='self_paced_online';INSERT INTO learn_people_admins VALUES('manager','s1','2099-01-01',false);INSERT INTO learn_current_courses VALUES('s1','{\"subject\":{\"deliveryModes\":[\"self_paced\"]}}',repeat('c',64));",
  );
});
const command = (input: Record<string, unknown>, user = "manager") =>
  commandSelf(f.db, person(user), {
    offeringId: "online",
    requestId: randomUUID(),
    ...input,
  });
const policy = () =>
  command({
    action: "policy",
    expectedRevision: 0,
    claimMode: "login_claim",
    durationDays: 30,
  });
const claim = (user = "u1", extra: Record<string, unknown> = {}) =>
  claimSelf(f.db, person(user), {
    offeringId: "online",
    expectedPolicyRevision: 1,
    ...extra,
  });
const access = (id: string, user = "u1") =>
  f.db.withIdentity(person(user), "learner", (c) =>
    resolveAccess(c, {
      kind: "content",
      resourceId: "student",
      action: "read",
      context: { kind: "self_paced", enrollmentId: id },
    }),
  );
it("L20101-CLAIM login claim creates only personal enrollment, returns stable ID and never rolls the expiry on replay", async () => {
  await policy();
  const a = await claim(),
    again = await claim();
  expect(a).toEqual(again);
  expect((await access(a.enrollmentId)).body).toBe("student body");
  const rows = (
    await f.pg.query<{ class_id: string | null; mode: string }>(
      "SELECT * FROM learn_enrollments WHERE id=$1",
      [a.enrollmentId],
    )
  ).rows;
  expect(rows[0].class_id).toBeNull();
  expect(rows[0].mode).toBe("self_paced_online");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_audit_events WHERE action='self.claim'",
      )
    ).rows,
  ).toHaveLength(1);
});
it("L20101-SEVEN-DAYS owner-only controlled claim clock gives two accounts seven-day independent start and expiry without classes", async () => {
  await policy();
  const t1 = new Date(),
    t0 = new Date(t1.getTime() - 7 * 86400000);
  async function at(user: string, date: Date) {
    return f.db.withIdentity(
      person(user),
      "learner",
      async (c) =>
        (
          await c.query<{
            data: {
              enrollmentId: string;
              validFrom: string;
              validUntil: string;
            };
          }>("SELECT public.learn_self_claim_at($1,$2,$3,$4) data", [
            "online",
            1,
            randomUUID(),
            date.toISOString(),
          ])
        ).rows[0].data,
    );
  }
  const a = await at("u1", t0),
    b = await at("u2", t1);
  expect(Date.parse(b.validFrom) - Date.parse(a.validFrom)).toBe(7 * 86400000);
  expect(Date.parse(b.validUntil) - Date.parse(a.validUntil)).toBe(
    7 * 86400000,
  );
  await expect(access(a.enrollmentId)).resolves.toHaveProperty("body");
  await expect(access(b.enrollmentId, "u2")).resolves.toHaveProperty("body");
  await f.pg.exec(
    "UPDATE learn_classes SET access_until='2000-01-01',state='archived';UPDATE learn_sessions SET opened=false;UPDATE learn_memberships SET active=false;",
  );
  await expect(access(a.enrollmentId)).resolves.toHaveProperty("body");
  await expect(access(b.enrollmentId, "u2")).resolves.toHaveProperty("body");
  expect(
    (await f.pg.query("SELECT * FROM learn_memberships WHERE user_id='u2'"))
      .rows,
  ).toHaveLength(0);
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE mode='self_paced_online' AND class_id IS NOT NULL",
      )
    ).rows,
  ).toHaveLength(0);
});
it("L20101-MANUAL current course people admin grants future validity and renews the same identity without self-claim permission", async () => {
  const t = new Date(Date.now() + 86400000).toISOString();
  const a = await command({
    action: "grant",
    expectedRevision: 0,
    userId: "u1",
    validFrom: t,
    validUntil: "2098-01-01T00:00:00Z",
  });
  await expect(access(a.enrollmentId!)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  const index = await selfIndex(f.db, person("u1"));
  expect(index.offerings[0].enrollments[0].status).toBe("scheduled");
  const b = await command({
    action: "grant",
    expectedRevision: 1,
    userId: "u1",
    validFrom: "2020-01-01T00:00:00Z",
    validUntil: "2098-01-01T00:00:00Z",
  });
  expect(b.enrollmentId).toBe(a.enrollmentId);
  await expect(access(a.enrollmentId!)).resolves.toHaveProperty("body");
  await expect(claim()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20101-REVOKE revoke denies content and re-claim but preserves goals and stable enrollment for authorized restore", async () => {
  await policy();
  const a = await claim();
  await f.pg.query("UPDATE learn_goals SET enrollment_id=$1 WHERE id='g1'", [
    a.enrollmentId,
  ]);
  await command({ action: "revoke", expectedRevision: 1, userId: "u1" });
  await expect(access(a.enrollmentId)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(claim()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    (await selfIndex(f.db, person("u1"))).offerings[0].enrollments[0].status,
  ).toBe("revoked");
  const restored = await command({
    action: "grant",
    expectedRevision: 2,
    userId: "u1",
    validFrom: "2020-01-01T00:00:00Z",
    validUntil: "2098-01-01T00:00:00Z",
  });
  expect(restored.enrollmentId).toBe(a.enrollmentId);
  await expect(access(a.enrollmentId)).resolves.toHaveProperty("body");
  expect(
    (
      await f.pg.query<{ objective: string; enrollment_id: string }>(
        "SELECT * FROM learn_goals WHERE id=$1",
        ["g1"],
      )
    ).rows[0],
  ).toMatchObject({ objective: "private goal", enrollment_id: a.enrollmentId });
});
it("L20101-EXPIRY expiry boundary is exclusive, stops restricted reads and cannot be reset by repeated claiming", async () => {
  await policy();
  const a = await claim();
  await f.pg.query(
    "UPDATE learn_enrollments SET valid_from='2020-01-01',valid_until=statement_timestamp() WHERE id=$1",
    [a.enrollmentId],
  );
  await expect(access(a.enrollmentId)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(claim()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect(
    (await selfIndex(f.db, person("u1"))).offerings[0].enrollments[0].status,
  ).toBe("expired");
  expect(
    (await f.pg.query("SELECT * FROM learn_goals WHERE user_id='u1'")).rows,
  ).toHaveLength(1);
});
it("L20101-ROLE users, editors and teachers cannot manage self entitlements or impersonate another subject admin", async () => {
  for (const user of ["u1", "teacher", "inactive"]) {
    await expect(policyFor(user)).rejects.toMatchObject({
      code: "ACCESS_DENIED",
    });
  }
  await expect(
    command({
      action: "grant",
      expectedRevision: 0,
      userId: "inactive",
      validFrom: "2020-01-01T00:00:00Z",
      validUntil: "2098-01-01T00:00:00Z",
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "INSERT INTO learn_offerings VALUES('online2','s2','self_paced_online')",
  );
  await expect(
    command({
      action: "policy",
      offeringId: "online2",
      expectedRevision: 0,
      claimMode: "login_claim",
      durationDays: 30,
    }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  async function policyFor(user: string) {
    return command(
      {
        action: "policy",
        expectedRevision: 0,
        claimMode: "login_claim",
        durationDays: 30,
      },
      user,
    );
  }
});
it("L20101-IDEMPOTENCY stale admin CAS and changed request payload fail; replayed old grant never resurrects a later revoke", async () => {
  const payload = {
      offeringId: "online",
      requestId: randomUUID(),
      action: "grant",
      expectedRevision: 0,
      userId: "u1",
      validFrom: "2020-01-01T00:00:00Z",
      validUntil: "2098-01-01T00:00:00Z",
    },
    a = await commandSelf(f.db, person("manager"), payload);
  await command({ action: "revoke", userId: "u1", expectedRevision: 1 });
  expect((await commandSelf(f.db, person("manager"), payload)).replayed).toBe(
    true,
  );
  await expect(access(a.enrollmentId!)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    commandSelf(f.db, person("manager"), {
      ...payload,
      validUntil: "2097-01-01T00:00:00Z",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await expect(
    command({ ...payload, requestId: randomUUID(), expectedRevision: 1 }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
});
it("L20101-POLICY stale rules cannot be accepted and policy updates affect only future claims", async () => {
  await policy();
  const a = await claim();
  await command({
    action: "policy",
    expectedRevision: 1,
    claimMode: "login_claim",
    durationDays: 7,
  });
  await expect(claim("u2")).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  const b = await claim("u2", { expectedPolicyRevision: 2 });
  expect(Date.parse(b.validUntil) - Date.parse(b.validFrom)).toBe(7 * 86400000);
  expect(
    new Date(
      (
        await f.pg.query<{ valid_until: string }>(
          "SELECT valid_until FROM learn_enrollments WHERE id=$1",
          [a.enrollmentId],
        )
      ).rows[0].valid_until,
    ).getTime(),
  ).toBe(Date.parse(a.validUntil));
});
it("L20101-PUBLICATION only current published self-paced entry can be claimed; hidden, trial, removed or cohort IDs are denied", async () => {
  await policy();
  await expect(claim("u1", { offeringId: "offline" })).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await f.pg.exec(
    "UPDATE learn_content_items SET site_state='trial' WHERE id='student'",
  );
  await expect(claim()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await f.pg.exec(
    "UPDATE learn_content_items SET site_state='published' WHERE id='student';UPDATE learn_nodes SET hidden=true WHERE id='node'",
  );
  await expect(claim()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  expect((await selfIndex(f.db, person("u1"))).offerings).toHaveLength(0);
});
it("L20101-PRIVATE only current owner sees enrollment IDs; cross-user and class-context mixes cannot read self content", async () => {
  await policy();
  const a = await claim();
  expect(JSON.stringify(await selfIndex(f.db, person("u2")))).not.toContain(
    a.enrollmentId,
  );
  await expect(access(a.enrollmentId, "u2")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    f.db.withIdentity(person(), "learner", (c) =>
      resolveAccess(c, {
        kind: "content",
        resourceId: "student",
        action: "read",
        context: {
          ...self,
          enrollmentId: a.enrollmentId,
          classId: "class1",
        } as never,
      }),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20101-VALIDATION owner, clock, class and unauthorized fields cannot enter claim or grant requests", async () => {
  await policy();
  for (const extra of [
    { userId: "u2" },
    { classId: "class1" },
    { now: "2020-01-01" },
    { validUntil: "2099-01-01" },
    { expectedPolicyRevision: 0 },
  ])
    await expect(claim("u1", extra)).rejects.toMatchObject({
      code: "INVALID_SELF",
    });
  await expect(
    command({
      action: "policy",
      expectedRevision: 1,
      claimMode: "login_claim",
      durationDays: 0,
    }),
  ).rejects.toMatchObject({ code: "INVALID_SELF" });
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_enrollments WHERE mode='self_paced_online'",
      )
    ).rows,
  ).toHaveLength(0);
});
it("L20101-RECOVERY revocations and policy changes enter existing security journal; recovery closes claim policies for explicit re-admission", async () => {
  await policy();
  await claim();
  await command({ action: "revoke", expectedRevision: 1, userId: "u1" });
  const journal = await f.pg.query<{ event: { table: string } }>(
    "SELECT event FROM learn_security_journal",
  );
  expect(journal.rows.some((x) => x.event.table === "learn_enrollments")).toBe(
    true,
  );
  expect(
    journal.rows.some((x) => x.event.table === "learn_self_policies"),
  ).toBe(true);
  await f.pg.exec("UPDATE learn_recovery_boundary SET quarantined=true");
  expect(
    (
      await f.pg.query<{ claim_mode: string }>(
        "SELECT claim_mode FROM learn_self_policies",
      )
    ).rows[0].claim_mode,
  ).toBe("manual_only");
  await expect(claim("u2")).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("L20101-FORWARD SQL017 is repeatable without resetting existing expiry revision or private records", async () => {
  await policy();
  const a = await claim();
  await f.pg.exec(
    await readFile(
      new URL(
        "../db/initialization/017-self-entitlements.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(await claim()).toEqual(a);
  expect(
    (await f.pg.query("SELECT * FROM learn_goals WHERE id='g1'")).rows,
  ).toHaveLength(1);
});
it("L20101-HTTP login CSRF and current-role checks protect claim management APIs and return no-store safe DTOs", async () => {
  await policy();
  const authority = createFixtureAuthority(),
    runtime = createRuntime(
      readConfig({
        LEARN_ADAPTER_MODE: "fixture",
        LEARN_ORIGIN: "http://127.0.0.1:3020",
      }),
      authority,
      fetch,
      async () => f.db,
    );
  const path = "http://127.0.0.1:3020";
  const h = {
    cookie: "zr_xyz_session=" + authority.login("u1"),
    origin: path,
    "content-type": "application/json",
  };
  const session = await (
    await runtime.api(new Request(path + "/api/auth/session", { headers: h }))
  ).json();
  const headers = { ...h, "x-csrf-token": session.data.csrfToken };
  const call = (route: string, method = "GET", value?: unknown, hs = headers) =>
    runtime.api(
      new Request(path + route, {
        method,
        headers: hs,
        ...(value ? { body: JSON.stringify(value) } : {}),
      }),
    );
  expect(
    (await call("/api/self/courses", "GET", undefined, {} as typeof headers))
      .status,
  ).toBe(401);
  const response = await call("/api/self/courses");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(
    (
      await call(
        "/api/self/claim",
        "POST",
        { offeringId: "online", expectedPolicyRevision: 1 },
        { ...headers, "x-csrf-token": "bad" },
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await call("/api/self/claim", "POST", {
        offeringId: "online",
        expectedPolicyRevision: 1,
      })
    ).status,
  ).toBe(200);
  expect((await call("/api/manage/enrollments")).status).toBe(403);
  expect((await call("/api/self/courses?userId=u2")).status).toBe(400);
});
it("L20101-JOB expired or revoked self source cannot be read or committed by an already claimed background job", async () => {
  await policy();
  const a = await claim();
  const run = await f.db.withIdentity(
    person(),
    "learner",
    async (c) =>
      (
        await c.query<{ data: { id: string } }>(
          "SELECT public.learn_enqueue_package($1,$2,$3::jsonb,$4::jsonb,$5,$6::timestamptz) data",
          [
            randomUUID(),
            "self-package",
            JSON.stringify([
              { assetId: "course-file", bindingId: "file-download" },
            ]),
            JSON.stringify({
              kind: "self_paced",
              enrollmentId: a.enrollmentId,
            }),
            600,
            "2099-01-01T00:00:00Z",
          ],
        )
      ).rows[0].data,
  );
  const lease = await f.db.transaction(
    async (c) =>
      (
        await c.query<{
          data: { id: string; worker: string; generation: number };
        }>("SELECT public.learn_claim_package('self-worker',60) data")
      ).rows[0].data,
  );
  expect(lease.id).toBe(run.id);
  await command({ action: "revoke", userId: "u1", expectedRevision: 1 });
  await expect(
    f.db.transaction((c) =>
      c.query("SELECT public.learn_package_input($1,$2,$3)", [
        lease.id,
        lease.worker,
        lease.generation,
      ]),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await command({
    action: "grant",
    userId: "u1",
    expectedRevision: 2,
    validFrom: "2020-01-01T00:00:00Z",
    validUntil: "2098-01-01T00:00:00Z",
  });
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_package_jobs WHERE id=$1",
        [lease.id],
      )
    ).rows[0].state,
  ).toBe("canceled");
});
it("L20101-SQL runtime receives only checked facades, cannot select private tables or supply the controlled owner clock", async () => {
  await f.pg.exec(
    "DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime')THEN CREATE ROLE learn_web_runtime;END IF;IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime')THEN CREATE ROLE learn_worker_runtime;END IF;END $$;",
  );
  await f.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  const v = (
    await f.pg.query<{
      facade: boolean;
      clock: boolean;
      readtable: boolean;
      writeenroll: boolean;
      worker: boolean;
    }>(
      "SELECT has_function_privilege('learn_web_runtime','public.learn_self_claim(text,bigint,text)','EXECUTE') facade,has_function_privilege('learn_web_runtime','public.learn_self_claim_at(text,bigint,text,timestamptz)','EXECUTE') clock,has_table_privilege('learn_web_runtime','learn_self_policies','SELECT') readtable,has_table_privilege('learn_web_runtime','learn_enrollments','UPDATE') writeenroll,has_function_privilege('learn_worker_runtime','public.learn_self_command(jsonb,text)','EXECUTE') worker",
    )
  ).rows[0];
  expect(v).toEqual({
    facade: true,
    clock: false,
    readtable: false,
    writeenroll: false,
    worker: false,
  });
});
it("L20101-RUNNER only implemented entitlement subtask is admitted; full F01 media prerequisite and real Gates remain closed", async () => {
  const policy = await import(
    new URL("../scripts/stage-policy.mjs", import.meta.url).href
  );
  expect(policy.selectSuite("F", "L2-F01-01").assertions).toContain(
    "L20101-CLAIM",
  );
  for (const task of ["L2-F01", "L2-F01-02", "L2-F01-03"])
    expect(() => policy.selectSuite("F", task)).toThrow(
      "MISSING_STAGE_ASSERTIONS",
    );
  for (const stage of ["I", "P", "RELEASE"])
    expect(() => policy.selectSuite(stage, "L2-F01-01")).toThrow();
});
