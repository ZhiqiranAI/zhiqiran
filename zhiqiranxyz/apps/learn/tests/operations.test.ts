import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { fixture, reset, person } from "./platform-fixture";
import {
  accountData,
  operationsData,
  operationsCommand,
  applyIdentityEvent,
} from "../src/server/operations.server";
import {
  runRetention,
  securityCheckpoint,
} from "../src/server/recovery.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  createFixtureAuthority,
  readConfig,
  csrfToken,
} from "../src/server/auth.server";
import { resolveAccess } from "../src/server/access.server";
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  f = await fixture();
}, 30000);
afterAll(async () => {
  await f?.pg.close();
});
beforeEach(async () => {
  await reset(f.pg);
  await f.pg.exec(
    "INSERT INTO learn_operations_grants VALUES('manager','2099-01-01',false)",
  );
});
const cmd = (body: unknown, user = "u1") =>
    operationsCommand(f.db, person(user), "account", body),
  close = () =>
    cmd({ action: "close_account", confirm: "DELETE_AFTER_30_DAYS" });
const access = () =>
  f.db.withIdentity(person(), "learner", (c) =>
    resolveAccess(c, {
      kind: "content",
      resourceId: "student",
      action: "read",
      context: { kind: "self_paced", enrollmentId: "e1" },
    }),
  );
it("F0801-OPS operator sees aggregates/hash audit without teacher content or implicit course rights", async () => {
  await expect(operationsData(f.db, person())).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  const data = await operationsData(f.db, person("manager"));
  expect(data.retention).toEqual({
    personalDays: 30,
    logDays: 90,
    backupDays: 30,
  });
  expect(JSON.stringify(data)).not.toMatch(
    /private goal|teacher secret|student body/,
  );
  await f.pg.exec(
    "INSERT INTO learn_accounts VALUES('ops-only',true);INSERT INTO learn_operations_grants VALUES('ops-only','2099-01-01',false)",
  );
  await expect(
    f.db.withIdentity(person("ops-only"), "teacher", (c) =>
      resolveAccess(c, {
        kind: "content",
        resourceId: "handout",
        action: "read",
      }),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0801-SUPPORT owner-scoped failures, explicit seven-day body scope, CAS and independent handling state", async () => {
  await f.pg.query<Record<string, any>>(
    "SELECT learn_record_failure($1,$2,$3,$4)",
    ["1234567890abcdef", "u1", "ACCESS_DENIED", 403],
  );
  const body = {
    action: "create",
    requestId: "1234567890abcdef",
    category: "access",
    description: "private description",
  };
  await expect(cmd(body, "u2")).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await cmd(body);
  const t = (await accountData(f.db, person())).tickets[0];
  expect(
    (await operationsData(f.db, person("manager"))).tickets[0].description,
  ).toBe(null);
  await cmd({ action: "share", id: t.id, revision: 1, readerId: "manager" });
  expect(
    (await operationsData(f.db, person("manager"))).tickets[0].description,
  ).toBe("private description");
  await expect(
    operationsCommand(f.db, person("manager"), "operator", {
      action: "status",
      id: t.id,
      revision: 1,
      state: "resolved",
    }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await operationsCommand(f.db, person("manager"), "operator", {
    action: "status",
    id: t.id,
    revision: 2,
    state: "processing",
  });
  await cmd({ action: "share", id: t.id, revision: 3, readerId: null });
  expect(
    (await operationsData(f.db, person("manager"))).tickets[0].description,
  ).toBe(null);
  expect((await accountData(f.db, person())).tickets[0].state).toBe(
    "processing",
  );
  await cmd({ action: "share", id: t.id, revision: 4, readerId: "manager" });
  await f.pg.exec(
    "UPDATE learn_support_tickets SET reader_until=statement_timestamp()-interval '1 second'",
  );
  expect(
    (await operationsData(f.db, person("manager"))).tickets[0].description,
  ).toBe(null);
});
it("F0801-EXPORT only own L1 records and personal files, excludes other owners and restricted source dependencies", async () => {
  const d = await accountData(f.db, person(), true);
  expect(d.goals.map((g) => g.id)).toEqual(["g1"]);
  expect(d.assets?.map((a) => a.id)).toEqual(["personal-file"]);
  expect(JSON.stringify(d)).not.toMatch(
    /other goal|teacher secret|student body|private.txt/,
  );
  await f.pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-file','content','handout','t1')",
  );
  expect((await accountData(f.db, person(), true)).assets).toEqual([]);
});
it("F0801-DELETE immediate read/export removal, wrong-owner/stale-revision refusal and restoration without old rights", async () => {
  for (const [id, revision] of [
    ["g2", 1],
    ["g1", 99],
  ])
    await expect(
      cmd({
        action: "delete_goal",
        id,
        revision,
        confirm: "DELETE_AFTER_30_DAYS",
      }),
    ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await f.pg.exec(
    "INSERT INTO learn_jobs(id,user_id,surface,kind,idempotency_key,request_digest,input,source_digest,delegate_expires_at) VALUES('goal-job','u1','learner','export','goal-key','1','{\"kind\":\"goal\",\"resourceId\":\"g1\"}','1','2099-01-01')",
  );
  await cmd({
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_jobs WHERE id='goal-job'",
      )
    ).rows[0].state,
  ).toBe("canceled");
  expect((await accountData(f.db, person(), true)).goals).toEqual([]);
  await expect(
    f.db.withIdentity(person(), "learner", (c) =>
      resolveAccess(c, {
        kind: "goal",
        resourceId: "g1",
        action: "read",
        context: { kind: "personal" },
      }),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const d = (await accountData(f.db, person())).deletions[0];
  await f.pg.exec("UPDATE learn_enrollments SET active=false WHERE id='e1'");
  await cmd({ action: "restore", id: d.id });
  expect((await accountData(f.db, person())).goals[0].objective).toBe(
    "private goal",
  );
  await expect(access()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0801-ACCOUNT confirmation stops processing and jobs immediately; pending window only restores explicitly and no old rights return", async () => {
  await f.pg.exec(
    "INSERT INTO learn_jobs(id,user_id,surface,kind,idempotency_key,request_digest,input,source_digest,delegate_expires_at) VALUES('job','u1','learner','export','key','v1','{}','v1','2099-01-01')",
  );
  await expect(cmd({ action: "close_account" })).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await close();
  await expect(access()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const d = await accountData(f.db, person());
  expect(d.active).toBe(false);
  expect(d.goals).toEqual([]);
  await expect(accountData(f.db, person(), true)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT state FROM learn_jobs WHERE id='job'",
      )
    ).rows[0].state,
  ).toBe("canceled");
  await cmd({ action: "restore", id: d.deletions[0].id });
  expect((await accountData(f.db, person())).active).toBe(true);
  await expect(access()).rejects.toMatchObject({ code: "ACCESS_DENIED" });
});
it("F0801-IDENTITY monotonic/idempotent central events stop still-valid sessions and active events grant no rights", async () => {
  const a = createFixtureAuthority(),
    token = a.login("u1"),
    r = createRuntime(readConfig({}), a, fetch, async () => f.db),
    req = () =>
      new Request("http://127.0.0.1:3020/api/workspace", {
        headers: { cookie: "zr_xyz_session=" + token },
      });
  expect((await r.api(req())).status).toBe(200);
  await applyIdentityEvent(f.db, {
    userId: "u1",
    revision: 2,
    status: "disabled",
  });
  expect((await r.api(req())).status).toBe(403);
  await applyIdentityEvent(f.db, {
    userId: "u1",
    revision: 2,
    status: "disabled",
  });
  await expect(
    applyIdentityEvent(f.db, { userId: "u1", revision: 1, status: "active" }),
  ).rejects.toMatchObject({ code: "DATA_CONFLICT" });
  await applyIdentityEvent(f.db, {
    userId: "u1",
    revision: 3,
    status: "active",
  });
  expect((await r.api(req())).status).toBe(403);
});
it("F0801-ERASE exact 30-day deadline, physical deletion, identifiable-record scrubbing, restore/rejoin refusal", async () => {
  await close();
  const d = (await accountData(f.db, person())).deletions[0],
    removed: string[] = [];
  await runRetention(
    f.db,
    async (k) => {
      removed.push(k);
    },
    () => new Date(Date.parse(d.purgeAt) - 1),
  );
  expect(removed).toEqual([]);
  await runRetention(
    f.db,
    async (k) => {
      removed.push(k);
    },
    () => new Date(d.purgeAt),
  );
  expect(removed).toContain("learn/dev/objects/private.txt");
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT * FROM learn_accounts WHERE user_id='u1'",
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT objective FROM learn_goals WHERE id='g1'",
      )
    ).rows[0].objective,
  ).toBe("");
  await expect(
    applyIdentityEvent(f.db, { userId: "u1", revision: 10, status: "active" }),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    f.pg.query("INSERT INTO learn_accounts(user_id) VALUES('u1')"),
  ).rejects.toMatchObject({ code: "42501" });
  await f.pg.query("SELECT learn_record_failure($1,$2,$3,$4)", [
    "bbbbbbbbbbbbbbbb",
    "u1",
    "ACCESS_DENIED",
    403,
  ]);
  expect(
    (
      await f.pg.query<{ user_id: string | null }>(
        "SELECT user_id FROM learn_failure_requests WHERE request_id='bbbbbbbbbbbbbbbb'",
      )
    ).rows[0].user_id,
  ).toBe(null);
  const tables = (
    await f.pg.query<{ name: string }>(
      "SELECT table_name name FROM information_schema.columns WHERE table_schema='public' AND column_name='user_id'",
    )
  ).rows;
  for (const t of tables)
    expect(
      (
        await f.pg.query<Record<string, any>>(
          `SELECT count(*) n FROM public.${t.name} WHERE user_id=$1`,
          ["u1"],
        )
      ).rows[0].n,
    ).toBe(0);
});
it("F0801-RETENTION failed object deletion stays retryable; 90-day logs expire without bodies or secrets", async () => {
  await cmd({
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await f.pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-file','goal','g1','1')",
  );
  await f.pg.exec(
    "INSERT INTO learn_assets(id,user_id,object_key,current_sha256,mime,classification) VALUES('forged-personal','u1','learn/dev/objects/course.txt',repeat('b',64),'text/plain','personal');INSERT INTO learn_artifact_dependencies VALUES('forged-personal','goal','g1','1')",
  );
  const d = (await accountData(f.db, person())).deletions[0];
  await expect(
    runRetention(
      f.db,
      async () => {
        throw Error("disk failure");
      },
      () => new Date(d.purgeAt),
    ),
  ).rejects.toThrow("disk failure");
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT state FROM learn_personal_purge_objects",
      )
    ).rows[0].state,
  ).toBe("pending");
  await runRetention(
    f.db,
    async () => {},
    () => new Date(d.purgeAt),
  );
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT state FROM learn_personal_purge_objects",
      )
    ).rows[0].state,
  ).toBe("deleted");
  await f.pg.exec(
    "INSERT INTO learn_audit_events(actor_user_id,action,target_id,occurred_at) VALUES('u1','old','x',statement_timestamp()-interval '91 days'),('u1','new','x',statement_timestamp());INSERT INTO learn_failure_requests VALUES('aaaaaaaaaaaaaaaa','u1','INVALID_REQUEST',400,statement_timestamp()-interval '90 days')",
  );
  await runRetention(f.db, async () => {});
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT action FROM learn_audit_events WHERE action IN('old','new')",
      )
    ).rows,
  ).toEqual([{ action: "new" }]);
  expect(
    (
      await f.pg.query<Record<string, any>>(
        "SELECT * FROM learn_failure_requests WHERE request_id='aaaaaaaaaaaaaaaa'",
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_storage_objects WHERE object_key='learn/dev/objects/course.txt'",
      )
    ).rows[0].state,
  ).toBe("ready");
  expect(
    (
      await f.pg.query(
        "SELECT * FROM learn_personal_purge_objects WHERE object_key='learn/dev/objects/course.txt'",
      )
    ).rows,
  ).toEqual([]);
  expect(JSON.stringify(await securityCheckpoint(f.db))).not.toMatch(
    /private goal|teacher secret|\"user_id\"/,
  );
});
it("F0801-HTTP durable safe request IDs/owner status, protected export and CSRF refusal with no paths/SQL/stacks", async () => {
  const a = createFixtureAuthority(),
    token = a.login("u1"),
    config = readConfig({}),
    r = createRuntime(config, a, fetch, async () => f.db);
  const req = (path: string, body?: unknown, csrf = true) =>
    new Request(config.origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        cookie: "zr_xyz_session=" + token,
        origin: config.origin,
        ...(csrf ? { "X-CSRF-Token": csrfToken(token, config) } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const denied = await r.api(
    req("/api/account", {
      action: "delete_goal",
      id: "g2",
      revision: 1,
      confirm: "DELETE_AFTER_30_DAYS",
    }),
  );
  expect(denied.status).toBe(409);
  const failure = (await denied.json()) as { requestId: string };
  expect(failure.requestId).toMatch(/^[a-f0-9]{16}$/);
  expect(JSON.stringify(failure)).not.toMatch(/SELECT|stack|\/Users|pg_/);
  expect(
    (
      (await (await r.api(req("/api/account"))).json()) as {
        data: { failures: { requestId: string }[] };
      }
    ).data.failures.some((x: any) => x.requestId === failure.requestId),
  ).toBe(true);
  expect(
    (
      await r.api(
        req(
          "/api/account",
          {
            action: "create",
            category: "access",
            description: "help",
            requestId: failure.requestId,
          },
          false,
        ),
      )
    ).status,
  ).toBe(403);
  expect(
    (await r.api(req("/api/account/export"))).headers.get(
      "content-disposition",
    ),
  ).toContain("personal-data.json");
});
it("F0801-PERMISSIONS Web/ZIP cannot execute identity, purge or restore authority functions or write operational roles", async () => {
  await f.pg.exec(
    "CREATE ROLE learn_web_runtime NOLOGIN;CREATE ROLE learn_worker_runtime NOLOGIN;CREATE ROLE learn_identity_runtime NOLOGIN;CREATE ROLE learn_recovery_runtime NOLOGIN",
  );
  const { readFile } = await import("node:fs/promises");
  await f.pg.exec(await readFile("db/initialization/permissions.sql", "utf8"));
  for (const sql of [
    "SELECT learn_identity_event('u1',9,'disabled')",
    "SELECT learn_recovery_lock()",
    "SELECT learn_recovery_open(repeat('a',64))",
    "SELECT learn_retention_run(statement_timestamp())",
    "SELECT * FROM learn_security_journal",
    "INSERT INTO learn_operations_grants VALUES('u1','2099-01-01',false)",
  ]) {
    await f.pg.exec("SET ROLE learn_web_runtime");
    await expect(f.pg.exec(sql)).rejects.toMatchObject({ code: "42501" });
    await f.pg.exec("RESET ROLE");
  }
  await f.pg.exec("SET ROLE learn_worker_runtime");
  await expect(
    f.pg.exec("SELECT learn_recovery_checkpoint()"),
  ).rejects.toMatchObject({ code: "42501" });
  await f.pg.exec("RESET ROLE");
  await cmd({
    action: "delete_goal",
    id: "g1",
    revision: 1,
    confirm: "DELETE_AFTER_30_DAYS",
  });
  await f.pg.exec(
    "INSERT INTO learn_artifact_dependencies VALUES('personal-file','goal','g1','1')",
  );
  const due = (await accountData(f.db, person())).deletions[0].purgeAt,
    removed: string[] = [];
  await f.pg.exec("SET ROLE learn_recovery_runtime");
  try {
    await runRetention(
      f.db,
      async (key) => {
        removed.push(key);
      },
      () => new Date(due),
    );
  } finally {
    await f.pg.exec("RESET ROLE");
  }
  expect(removed).toEqual(["learn/dev/objects/private.txt"]);
});
it("F0801-ORPHAN seven-day orphan cleanup retains linked personal files and drafts", async () => {
  await f.pg.exec(
    "INSERT INTO learn_storage_objects VALUES('learn/orphan','personal','u1',repeat('c',64),0,'writing'),('learn/recent','personal','u1',repeat('d',64),0,'writing');UPDATE learn_storage_registration SET created_at=statement_timestamp()-interval '7 days' WHERE object_key='learn/orphan'",
  );
  const removed: string[] = [];
  await runRetention(f.db, async (k) => {
    removed.push(k);
  });
  expect(removed).toEqual(["learn/orphan"]);
  expect((await accountData(f.db, person())).goals[0].objective).toBe(
    "private goal",
  );
  expect(
    (
      await f.pg.query<{ state: string }>(
        "SELECT state FROM learn_storage_objects WHERE object_key='learn/recent'",
      )
    ).rows[0].state,
  ).toBe("writing");
});
