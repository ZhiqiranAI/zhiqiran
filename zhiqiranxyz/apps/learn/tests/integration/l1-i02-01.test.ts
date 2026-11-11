import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkServerIdentity } from "node:tls";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { PlatformPgPool, PlatformPgTransaction } from "@zhiqiran/platform/database";
import { checkI02Window, i02Scope, readI02 } from "../../scripts/i02-admission.mjs";
import { createFileSecurityArchive } from "../../scripts/security-archive.mjs";
import { createDatabase, platformSqlConnection } from "../../src/server/platform/database.server";
import { createPrivateObjectAdapter } from "../../src/server/platform/objects.server";
import type { DeliveryObjects } from "../../src/server/delivery-objects.server";
import { createPackageWorker } from "../../src/server/package-worker.server";
import { accountsSql, original, runJourney, setupSql, snapshotSql } from "../i02-journey";

const require = createRequire(import.meta.url);
const postgres = require(createRequire(require.resolve("@zhiqiran/platform/database")).resolve("postgres"));
const { verifyFrozen } = await import(
  /* @vite-ignore */ new URL("../../scripts/l1-closure.mjs", import.meta.url).href
);
let approved: ReturnType<typeof readI02>;
let owner: PlatformPgPool, web: PlatformPgPool, worker: PlatformPgPool;
let objects: DeliveryObjects, directory: string;
let preflightPassed = false;
let outputKey: string | undefined;
let failArchive = false;
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const query = (tx: PlatformPgPool | PlatformPgTransaction) => platformSqlConnection(tx as PlatformPgTransaction);
const inWindow = () => checkI02Window(approved.manifest);
const check = (name: string) => console.log(JSON.stringify({task:"L1-I02-01",check:name,result:"PASS"}));

function connect(user: string, password: string): PlatformPgPool {
  return postgres({
    host:i02Scope.host, port:5432, database:i02Scope.database, username:user, password,
    max:1, prepare:false, connect_timeout:20,
    connection:{application_name:"learn-i0201", statement_timeout:10000, lock_timeout:3000,
      idle_in_transaction_session_timeout:12000},
    ssl:{ca:approved.ca.toString(), rejectUnauthorized:true,
      checkServerIdentity: (_: string, cert: Parameters<typeof checkServerIdentity>[1]) =>
        checkServerIdentity(i02Scope.host, cert)},
  });
}

beforeAll(async () => {
  const admission = process.env.LEARN_I02_ADMISSION;
  if (!admission || process.env.LEARN_VERIFICATION_STAGE !== "I") throw Error("I0201_ADMISSION_REQUIRED");
  const sha = execFileSync("git", ["rev-parse","HEAD"], {encoding:"utf8"}).trim();
  if (execFileSync("git", ["status","--porcelain"], {encoding:"utf8"}).trim()) throw Error("I0201_DIRTY");
  approved = readI02({admission,sha,env:process.env,verifyFrozen});
  const secrets = JSON.parse(await readFile(approved.secrets,"utf8"));
  for (const value of [secrets.ownerPassword,secrets.webPassword,secrets.workerPassword,
    secrets.accessKeyId,secrets.accessKeySecret,secrets.securityToken])
    if (typeof value !== "string" || !value) throw Error("I0201_SECRET_FIELDS");
  if (Date.parse(secrets.expiresAt) < Date.now()+600_000 || !Number.isFinite(Date.parse(secrets.expiresAt)))
    throw Error("I0201_TEMPORARY_CREDENTIAL_EXPIRY");
  owner=connect(i02Scope.owner,secrets.ownerPassword);
  web=connect(i02Scope.web,secrets.webPassword);
  worker=connect(i02Scope.worker,secrets.workerPassword);
  directory=await mkdtemp(path.join(tmpdir(),"learn-i0201-real-"));
  const storage=await createPrivateObjectAdapter({
    bucket:i02Scope.bucket,region:i02Scope.region,endpoint:i02Scope.endpoint,provider:"aliyun_oss",
    rootPrefix:"learn/i02/l1-i02-01-01/",
  },{id:"i0201-scoped-sts",getCredential:async () => {
    inWindow();
    if (Date.parse(secrets.expiresAt) <= Date.now()) throw Error("I0201_STS_EXPIRED");
    return {accessKeyId:secrets.accessKeyId,accessKeySecret:secrets.accessKeySecret,securityToken:secrets.securityToken};
  }});
  const resolveRead = (key: string) => {
    inWindow();
    if (key === i02Scope.originalKey) return key;
    if (key === outputKey) return i02Scope.zipKey;
    throw Error("I0201_OBJECT_SCOPE");
  };
  objects = {
    async headObject(key) {
      const metadata = await storage.headObject(resolveRead(key));
      if (metadata.size === null) throw Error("I0201_OBJECT_LENGTH");
      return {size:metadata.size, contentType:metadata.contentType};
    },
    async getObjectStream(key,opts) {
      const response = await storage.getObjectStream(resolveRead(key),opts);
      return {...response,size:response.size ?? undefined};
    },
    async putObject(key,input,opts) {
      inWindow();
      if (outputKey || !/^learn\/packages\/[0-9a-f-]{36}\/1\.zip$/.test(key)) throw Error("I0201_OUTPUT_SCOPE");
      outputKey=key;
      return storage.putObject(i02Scope.zipKey,input,{...opts,maxBytes:Math.min(65_536,opts.maxBytes)});
    },
  };
  // Retain direct absence check for the physical output before any write.
  verifyAbsent = async () => {
    await expect(storage.headObject(i02Scope.zipKey)).rejects.toMatchObject({code:"OSS_NOT_FOUND"});
  };
}, 30_000);

let verifyAbsent: () => Promise<void>;

afterAll(async () => {
  try { await Promise.all([owner,web,worker].filter(Boolean).map((pool) => pool.end({timeout:3}))); }
  finally { if (directory) await rm(directory,{recursive:true,force:true}); }
});

it("L1I0201-PRE verifies native TLS, isolated roles, an empty scratch database and scoped fixture bytes", async () => {
  const catalog = `SELECT current_database() AS db, session_user AS login, current_user AS role, pg_backend_pid() AS pid,
    (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls,
    has_database_privilege(session_user,'zhiqiranxyz','CONNECT') AS formal,
    has_database_privilege(session_user,'zhiqiranxyztest','CONNECT') AS dev`;
  for (const [pool,login,role] of [[owner,i02Scope.owner,i02Scope.owner],
    [web,i02Scope.web,"learn_web_runtime"],[worker,i02Scope.worker,"learn_worker_runtime"]] as const) {
    inWindow();
    await pool.begin("read only",async (tx) => {
      const [session] = (await query(tx).query(catalog)).rows;
      expect(session).toEqual({
        db: i02Scope.database, login, role: login, pid: expect.any(Number),
        tls: true, formal: false, dev: false,
      });
      if (login !== role) {
        // PostgreSQL exposes TLS statistics to the login identity. Check that
        // SET LOCAL ROLE changes authority on the same verified connection.
        await query(tx).query("SET LOCAL ROLE " + role);
        expect((await query(tx).query("SELECT current_user AS role, pg_backend_pid() AS pid")).rows)
          .toEqual([{ role, pid: session.pid }]);
        await expect(tx.savepoint((sub) => query(sub).query("SELECT * FROM public.learn_accounts LIMIT 1")))
          .rejects.toMatchObject({code:"42501"});
      }
    });
  }
  const state = await query(owner).query(`SELECT
    (SELECT count(*)::int FROM public.learn_accounts) AS accounts,
    (SELECT count(*)::int FROM public.learn_subjects) AS subjects,
    (SELECT count(*)::int FROM public.learn_package_jobs) AS jobs,
    (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname LIKE 'learn\\_%' AND c.relrowsecurity) AS rls`);
  expect(state.rows).toEqual([{accounts:0,subjects:0,jobs:0,rls:84}]);
  const bytes = await readFile(original);
  expect((await objects.headObject(i02Scope.originalKey)).size).toBe(bytes.length);
  const chunks = [];
  for await (const chunk of (await objects.getObjectStream(i02Scope.originalKey)).stream) chunks.push(Buffer.from(chunk));
  expect(sha(Buffer.concat(chunks))).toBe(sha(bytes));
  await verifyAbsent();
  preflightPassed=true;
  check("native-tls-role-and-exact-oss-preflight");
}, 120_000);

// Remote calls took nearly four minutes through the second cohort's session creation.
it("L1I0201-JOURNEY executes the two-cohort business chain, original, ZIP, rollback and revocation", async () => {
  if (!preflightPassed) throw Error("I0201_PREFLIGHT_REQUIRED");
  inWindow();
  const archive=createFileSecurityArchive(path.join(directory,"checkpoint"));
  const securityArchive={...archive,async stage(checkpoint: unknown) {
    if (failArchive) throw Error("I0201_INJECTED_BEFORE_COMMIT");
    return archive.stage(checkpoint);
  }};
  const runtimeDb = (pool: PlatformPgPool,role: "learn_web_runtime" | "learn_worker_runtime") =>
    createDatabase({
      securityArchive,
      async transaction(work) {
        inWindow();
        return pool.begin(async (tx) => {
          await query(tx).query("SET LOCAL ROLE " + role);
          return work(query(tx));
        }) as ReturnType<typeof work>;
      },
    },"real");
  const database=runtimeDb(web,"learn_web_runtime");
  const workerDatabase=runtimeDb(worker,"learn_worker_runtime");
  const workerService=createPackageWorker(async () => workerDatabase,async () => objects);
  await owner.unsafe(await readFile(accountsSql,"utf8"));
  await runJourney({
    database,objects,directory,key:i02Scope.originalKey,
    seed:async (key,digest,size) => {
      inWindow();
      await owner.begin(async (tx) => {
        await tx.unsafe(await readFile(setupSql,"utf8"));
        await query(tx).query(await readFile(new URL("../i02-asset.sql",import.meta.url),"utf8"),[key,digest,size]);
      });
    },
    tick:async () => { expect(await workerService.tick("learn-i0201-worker")).toEqual({state:"succeeded"}); },
    snapshot:async () => { inWindow(); return (await query(owner).query(snapshotSql)).rows; },
    failLatePublish:async (write) => {
      failArchive=true;
      try { await write(); } finally { failArchive=false; }
    },
    onCheck:check,
  });
}, 17 * 60_000);
