import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import { expect, it } from "vitest";
import type { PlatformPgPool, PlatformPgTransaction } from "@zhiqiran/platform/database";
import { platformSqlConnection } from "../../src/server/platform/database.server";
import { context, loadJson } from "./i01-context";

const req = createRequire(import.meta.url);
const postgres = createRequire(req.resolve("@zhiqiran/platform/database"))("postgres");
const owner = "zhiqiranxyz";
const admin = "zhiqiranxyztestnew";
const dev = "zhiqiranxyztest";
const rollback = Symbol("rollback");
type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

function connect(user: string, database = owner, caOverride?: string): PlatformPgPool {
  const { manifest, file } = context();
  const key = user === owner ? "RDS_PREFLIGHT_PASSWORD" :
    user === admin ? "RDS_ROLE_ADMIN_PASSWORD" : "RDS_DEVELOPMENT_PASSWORD";
  const secrets = readFileSync(file(manifest.secrets), "utf8");
  const matching = secrets.split(/\r?\n/).filter((line) => line.startsWith(key + "="));
  if (matching.length !== 1) throw Error("I01_SECRET_FIELD_COUNT");
  const password = matching[0].slice(key.length + 1);
  if (!password) throw Error("I01_EMPTY_SECRET");
  const { host, port } = manifest.database;
  return postgres({ host, port, database, username: user, password, max: 2,
    prepare: false, connect_timeout: 20, connection: {
      application_name: "learn-i01-" + manifest.runId, statement_timeout: 12000,
      lock_timeout: 4000, idle_in_transaction_session_timeout: 20000,
    }, ssl: { ca: caOverride ?? readFileSync(file(manifest.ca), "utf8"), rejectUnauthorized: true,
      checkServerIdentity: (_: string, cert: Parameters<typeof checkServerIdentity>[1]) =>
        checkServerIdentity(host, cert) },
  });
}
function query(tx: PlatformPgTransaction | PlatformPgPool): Query {
  const connection = platformSqlConnection(tx as PlatformPgTransaction);
  return async (text, params) => (await connection.query(text, params)).rows;
}
async function withPool<T>(user: string, work: (pool: PlatformPgPool) => Promise<T>, database?: string, ca?: string) {
  const pool = connect(user, database, ca);
  try { return await work(pool); }
  finally { await pool.end({ timeout: 3 }); }
}
async function rolledBack(pool: PlatformPgPool, work: (tx: PlatformPgTransaction, q: Query) => Promise<void>) {
  try {
    await pool.begin("isolation level repeatable read", async (tx) => {
      await work(tx, query(tx));
      throw rollback;
    });
    throw Error("I01_EXPECTED_ROLLBACK");
  } catch (error) { if (error !== rollback) throw error; }
}
async function denied(tx: PlatformPgTransaction, text: string, params?: unknown[]) {
  await expect(tx.savepoint((save) => query(save)(text, params))).rejects.toMatchObject({ code: "42501" });
}

const catalog = `SELECT current_database() AS db, current_user AS actor, session_user AS login,
  (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls,
  current_setting('server_version_num')::int AS version, pg_backend_pid() AS pid`;

async function inventory(q: Query) {
  return (await q(`SELECT
    (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname LIKE 'learn\\_%') AS tables,
    (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname LIKE 'learn\\_%' AND relrowsecurity) AS rls,
    (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proname LIKE 'learn\\_%') AS routines,
    (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()) AS owner`))[0];
}
type Grant = { role: string; signature: string };
function matrix() {
  const { manifest, file } = context();
  return loadJson(file(manifest.roles)) as { roles: Record<string, number>; grants: Grant[]; candidate: string };
}
function roleName(value: string) {
  if (!/^learn_(web|worker|preview|conversion|collector|document|identity|recovery)_runtime$/.test(value))
    throw Error("I01_ROLE_SCOPE");
  return value;
}

it("L1I01-PRE-02 independently attests the initialized schema and read-only Web bootstrap", async () => {
  const { manifest, file } = context();
  const state = loadJson(file(manifest.state));
  expect(state.database).toBe(owner);
  expect(state.result).toBe("EXISTING_REVIEWED_001_016");
  expect(state.initializationSource).toBe(matrix().candidate);
  expect(createHash("sha256").update(readFileSync(file(state.initializationReceipt))).digest("hex"))
    .toBe(state.initializationReceiptDigest);
  expect(execFileSync("git", ["diff", "--name-only", state.initializationSource,
    manifest.candidateSha, "--", "db/initialization"], { encoding: "utf8" }).trim()).toBe("");
  await withPool(admin, async (pool) => {
    const q = query(pool);
    expect((await q(catalog))[0]).toMatchObject({ db: owner, login: admin, tls: true });
    const before = await inventory(q);
    expect(before).toEqual({ owner, tables: 84, rls: 84, routines: 168 });
    await pool.begin("read only", async (tx) => {
      const read = query(tx);
      await read("SET LOCAL ROLE learn_web_runtime");
      const rows = await read("SELECT public.learn_security_archive_version()::text AS version");
      expect(rows[0].version).toMatch(/^\d+$/);
      expect(await inventory(read)).toEqual(before);
    });
    expect(await inventory(q)).toEqual(before);
  });
}, 120000);

it("L1I01-RDS-01 verifies native TLS, isolated owners and runtime data and DDL denials", async () => {
  const { manifest, file } = context();
  await withPool(owner, async (pool) => {
    const q = query(pool);
    expect((await q(catalog))[0]).toMatchObject({ db: owner, login: owner, tls: true });
    const rows = await q(`SELECT rolname, rolcanlogin, rolsuper, rolbypassrls,
      has_database_privilege(oid,$2,'CONNECT') AS formal,
      has_database_privilege(oid,$3,'CONNECT') AS dev
      FROM pg_roles WHERE rolname=ANY($1::text[]) ORDER BY rolname`, [Object.keys(matrix().roles), owner, dev]);
    expect(rows).toHaveLength(8);
    for (const row of rows)
      expect(row).toMatchObject({ rolcanlogin: false, rolsuper: false, rolbypassrls: false, formal: true, dev: false });
  });
  // Open a new socket with an unrelated trust anchor; a parse error is not a TLS rejection.
  const wrongCa = readFileSync(file(manifest.wrongCa), "utf8");
  await expect(withPool(owner, (p) => query(p)(catalog), owner, wrongCa))
    .rejects.toMatchObject({ code: expect.stringMatching(/CERT|VERIFY_LEAF_SIGNATURE/) });
  for (const [user, database] of [[owner, dev], [dev, owner]])
    await expect(withPool(user, (p) => query(p)(catalog), database)).rejects.toMatchObject({ code: "42501" });
  await withPool(admin, (pool) => rolledBack(pool, async (tx, q) => {
    const session = (await q(catalog))[0];
    expect(session).toMatchObject({ login: admin, tls: true });
    await q("SET LOCAL ROLE learn_web_runtime");
    expect((await q(catalog))[0]).toMatchObject({ login: admin, actor: "learn_web_runtime", pid: session.pid });
    await denied(tx, "SELECT * FROM public.learn_accounts LIMIT 1");
    await denied(tx, "CREATE TABLE public.i01_runtime_denial (id int)");
    await denied(tx, "CREATE TEMP TABLE i01_runtime_denial (id int)");
  }));
}, 180000);

it("L1I01-RDS-02 repeatable-read sessions isolate actor settings and roll back synthetic rows", async () => {
  const id = "i01-" + context().manifest.runId;
  await withPool(admin, async (pool) => {
    // Establish both sockets before inserting rows so connection setup cannot
    // leave a test write transaction idle while the second socket handshakes.
    const first = await pool.reserve();
    try {
      const second = await pool.reserve();
      try {
        await Promise.all([first.unsafe("SELECT 1"), second.unsafe("SELECT 1")]);
      } finally { second.release(); }
    } finally { first.release(); }
    let firstPid: unknown;
    await rolledBack(pool, async (_tx, q) => {
      expect((await q("SHOW transaction_isolation"))[0].transaction_isolation).toBe("repeatable read");
      firstPid = (await q(catalog))[0].pid;
      await q("SET LOCAL ROLE zhiqiranxyz");
      await q("INSERT INTO public.learn_accounts(user_id) VALUES($1)", [id]);
      await q("SET LOCAL ROLE learn_web_runtime");
      await q("SELECT set_config('learn.actor_id',$1,true),set_config('learn.surface','learner',true)", [id]);
      expect((await q("SELECT current_setting('learn.actor_id',true) actor"))[0].actor).toBe(id);
      await pool.begin("isolation level repeatable read", async (other) => {
        const read = query(other);
        expect((await read(catalog))[0].pid).not.toBe(firstPid);
        expect((await read("SELECT nullif(current_setting('learn.actor_id',true),'') actor"))[0].actor).toBeNull();
        await read("SELECT set_config('learn.actor_id',$1,true),set_config('learn.surface','teacher',true)", [id + "-other"]);
        expect((await read("SELECT current_setting('learn.actor_id',true) actor"))[0].actor).toBe(id + "-other");
      });
      expect((await q("SELECT current_setting('learn.surface',true) surface"))[0].surface).toBe("learner");
    });
    const reservations = [await pool.reserve(), await pool.reserve()];
    try {
      const reused = await Promise.all(reservations.map((p) => query(p as unknown as PlatformPgPool)(
        "SELECT pg_backend_pid() pid, nullif(current_setting('learn.actor_id',true),'') actor, nullif(current_setting('learn.surface',true),'') surface",
      )));
      expect(reused.flat().some((row) => row.pid === firstPid)).toBe(true);
      for (const row of reused.flat()) expect(row).toMatchObject({ actor: null, surface: null });
    } finally { reservations.forEach((p) => p.release()); }
  });
  await withPool(owner, async (pool) => {
    expect(await query(pool)("SELECT user_id FROM public.learn_accounts WHERE user_id=$1", [id])).toEqual([]);
  });
}, 180000);

it("L1I01-RDS-03 enforces the complete RPC grant matrix, stale leases and revoked sources", async () => {
  const expected = matrix(), actor = "i01-" + context().manifest.runId, goal = actor + "-goal", job = actor + "-job";
  await withPool(admin, (pool) => rolledBack(pool, async (tx, q) => {
    const roles = Object.keys(expected.roles);
    const live = await q(`SELECT r.rolname AS role, p.oid::regprocedure::text AS signature
      FROM pg_roles r CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE r.rolname=ANY($1::text[]) AND n.nspname='public'
        AND left(p.proname,6)='learn_' AND has_function_privilege(r.oid,p.oid,'EXECUTE')`, [roles]);
    const key = (entry: Grant) => entry.role + ":" + entry.signature.replace(/^public\./, "").replace(/,\s+/g, ",").replaceAll("timestamp with time zone","timestamptz");
    expect(expected.grants).toHaveLength(93);
    expect((live as Grant[]).map(key).sort()).toEqual(expected.grants.map(key).sort());
    for (const role of roles) {
      await q("SET LOCAL ROLE " + roleName(role));
      expect((await q("SELECT public.learn_security_archive_version()::text AS v"))[0].v).toMatch(/^\d+$/);
      await denied(tx, "SELECT * FROM public.learn_goals LIMIT 1");
    }
    await q("SET LOCAL ROLE zhiqiranxyz");
    await q("INSERT INTO public.learn_accounts(user_id) VALUES($1)", [actor]);
    await q("INSERT INTO public.learn_goals(id,user_id,objective) VALUES($1,$2,'I01 synthetic')", [goal,actor]);
    await q(`INSERT INTO public.learn_jobs(id,user_id,surface,kind,idempotency_key,request_digest,input,source_digest,
        delegate_expires_at,state,attempts,generation,worker,lease_until)
      VALUES($1,$2,'learner','export',$1,'i01',$3::jsonb,'1',now()+interval '5 minutes','running',1,2,'i01',now()+interval '5 minutes')`,
      [job, actor, JSON.stringify({kind:"goal",resourceId:goal,action:"export",context:{kind:"personal"}})]);
    await q("SET LOCAL ROLE learn_worker_runtime");
    expect((await q("SELECT public.learn_read_job_input($1,'i01',2) AS data", [job]))[0].data).toMatchObject({ id: goal });
    await denied(tx, "SELECT public.learn_read_job_input($1,'i01',1)", [job]);
    await q("SET LOCAL ROLE zhiqiranxyz");
    await q("UPDATE public.learn_goals SET deleted=true WHERE id=$1", [goal]);
    await q("SET LOCAL ROLE learn_worker_runtime");
    await denied(tx, "SELECT public.learn_read_job_input($1,'i01',2)", [job]);
  }));
  await withPool(owner, async (pool) => {
    const q = query(pool);
    expect(await q("SELECT user_id FROM public.learn_accounts WHERE user_id=$1", [actor])).toEqual([]);
    expect(await q("SELECT id FROM public.learn_jobs WHERE id=$1", [job])).toEqual([]);
  });
}, 240000);
