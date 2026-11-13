import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { constants } from "node:fs";
import { mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkServerIdentity } from "node:tls";
import type { PlatformPgPool, PlatformPgTransaction } from "@zhiqiran/platform/database";
import type { RV04Actor, RV04FormalAdmission } from "../../scripts/i0202-rv04-admission.mjs";
import { createFileSecurityArchive } from "../../scripts/security-archive.mjs";
import { readConfig } from "../../src/server/auth.server";
import { createDatabase, platformSqlConnection, type TransactionDriver } from "../../src/server/platform/database.server";
import { createPrivateObjectAdapter } from "../../src/server/platform/objects.server";
import { actorSlots, historicalPage, sha, type Ports } from "./scenario";

type Login = "owner" | "web" | "zipWorker";
type Store = "intake" | "web" | "zipWorker";
type Sts = { identity: string; accessKeyId: string; accessKeySecret: string; securityToken: string; expiresAt: string };
type Secrets = {
  passwords: Record<Login, string>;
  oss: Record<Store, Sts>;
  cookies: Record<RV04Actor, string>;
  csrfSecret: string;
};
const roles = { owner: null, web: "learn_web_runtime", zipWorker: "learn_worker_runtime" } as const;
const loginSlots = ["owner", "web", "zipWorker"] as const;
const storeSlots = ["intake", "web", "zipWorker"] as const;
const zipLimit = 32 * 1024 * 1024;

async function secretsAt(file: string) {
  assert(path.isAbsolute(file), "RV04_SECRET_PATH");
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await handle.stat();
    assert(stat.isFile() && (stat.mode & 0o077) === 0 && stat.uid === process.getuid?.() &&
      stat.size > 0 && stat.size <= 65536, "RV04_SECRET_FILE");
    return JSON.parse(await handle.readFile("utf8")) as Secrets;
  } finally {
    await handle.close();
  }
}

export async function realRV04(
  packet: RV04FormalAdmission,
  file: string,
  record: Ports["record"],
) {
  assert(process.env.LEARN_ADAPTER_MODE === "real" && !process.env.LEARN_LOCAL_FIXTURE &&
    process.env.LEARN_VERIFICATION_STAGE === "I" && packet.profile === "FORMAL", "RV04_REAL_MODE");
  const start = Date.parse(packet.startsAt), stop = Date.parse(packet.runnerStopsAt),
    end = Date.parse(packet.cleanupEndsAt);
  const inWindow = () => {
    assert(Date.now() >= start && Date.now() < stop, "RV04_STOP_WRITES");
  };
  inWindow();
  assert.equal(sha(historicalPage), packet.config.historicalPageSha256, "RV04_HISTORY_SEED");
  const secrets = await secretsAt(file);
  assert(loginSlots.every(k => typeof secrets.passwords?.[k] === "string" &&
    secrets.passwords[k].length > 0) && new Set(Object.values(secrets.passwords)).size === 3, "RV04_PASSWORDS");
  assert(actorSlots.every(k => typeof secrets.cookies?.[k] === "string" && secrets.cookies[k].length > 0 &&
    !/[\r\n]/.test(secrets.cookies[k])) && new Set(Object.values(secrets.cookies)).size === 7, "RV04_SESSIONS");
  assert(storeSlots.every(role => {
    const s = secrets.oss?.[role];
    return s?.identity === packet.ossIdentities[role] &&
      [s.accessKeyId, s.accessKeySecret, s.securityToken].every(v => typeof v === "string" && v.length > 0) &&
      Date.parse(s.expiresAt) >= stop && Date.parse(s.expiresAt) <= end;
  }) && new Set(storeSlots.map(k => secrets.oss[k].accessKeyId)).size === 3, "RV04_STS");
  const auth = readConfig({
    LEARN_ADAPTER_MODE: "real", LEARN_ORIGIN: packet.config.origin,
    LEARN_AUTH_ORIGIN: packet.config.authOrigin, LEARN_CSRF_SECRET: secrets.csrfSecret,
    LEARN_FILE_PREVIEW_DISABLED: String(packet.config.previewDisabled),
  });
  const require = createRequire(import.meta.url);
  const postgres = require(createRequire(require.resolve("@zhiqiran/platform/database")).resolve("postgres"));
  const r = packet.resources;
  const pdfKeys = [...r.pdfKeys, packet.teacher.key], zipKeys = r.packageJobs.map(j => j.key);
  const access: Record<Store, Record<"get" | "put", string[]>> = {
    intake: { get: pdfKeys, put: pdfKeys },
    web: { get: packet.allKeys, put: [] },
    zipWorker: { get: r.pdfKeys, put: zipKeys },
  };
  const scratch = await mkdtemp(path.join(tmpdir(), "learn-rv04-real-"));
  const pools = new Map<Login, PlatformPgPool>();
  const close = async () => {
    const results = await Promise.allSettled([...pools.values()].map(p => p.end({ timeout: 3 })));
    if (results.some(r => r.status === "rejected")) throw Error("RV04_POOL_CLOSE");
    await rm(scratch, { recursive: true, force: true });
  };
  try {
    const archive = createFileSecurityArchive(path.join(scratch, "checkpoint"));
    for (const role of loginSlots) pools.set(role, postgres({
      host: r.rdsHost, port: 5432, database: r.database, username: r.dbLogins[role],
      password: secrets.passwords[role], max: 1, prepare: false, connect_timeout: 12,
      ssl: { ca: packet.ca, rejectUnauthorized: true,
        checkServerIdentity: (_host: string, cert: Parameters<typeof checkServerIdentity>[1]) =>
          checkServerIdentity(r.rdsHost, cert) },
      connection: { application_name: "learn-rv04", idle_in_transaction_session_timeout: 12000 },
    }));
    const driver = (role: Login, readOnly = false, switchRole = true): TransactionDriver => ({
      ...(role === "owner" ? {} : { securityArchive: archive }),
      transaction(work) {
        inWindow();
        return pools.get(role)!.begin(async tx => {
          inWindow();
          const sql = platformSqlConnection(tx as PlatformPgTransaction);
          if (readOnly) await sql.query("SET TRANSACTION READ ONLY");
          const statementTimeout = Math.max(1, Math.min(10000, stop - Date.now()));
          await sql.query("SET LOCAL statement_timeout = " + statementTimeout);
          await sql.query("SET LOCAL lock_timeout = 4000");
          const effective = roles[role];
          if (effective && switchRole) await sql.query("SET LOCAL ROLE " + effective);
          try {
            const result = await work(sql);
            inWindow();
            return result;
          } catch (error) {
            const code = (error as { code?: string })?.code;
            record("rds-operation-failure", { slot: role,
              code: typeof code === "string" && /^[A-Z0-9_]{2,64}$/.test(code) ? code : "UNCLASSIFIED" });
            throw error;
          }
        }) as ReturnType<typeof work>;
      },
    });

    const objects = {} as Ports["objects"];
    for (const role of storeSlots) {
      const creds = secrets.oss[role];
      const store = await createPrivateObjectAdapter({
        provider: "aliyun_oss", bucket: r.bucket, region: packet.config.ossRegion,
        endpoint: packet.config.ossEndpoint, rootPrefix: "learn/",
      }, {
        id: creds.identity,
        async getCredential() {
          inWindow();
          assert(Date.parse(creds.expiresAt) > Date.now(), "RV04_STS_EXPIRED");
          return { accessKeyId: creds.accessKeyId, accessKeySecret: creds.accessKeySecret, securityToken: creds.securityToken };
        },
      });
      function authorize(operation: "get" | "put", key: string) {
        inWindow();
        assert(access[role][operation].includes(key), "RV04_OBJECT_SCOPE");
      }
      objects[role] = {
        async headObject(key) {
          authorize("get", key);
          const head = await store.headObject(key);
          assert(head.size !== null, "RV04_OBJECT_LENGTH");
          return { size: head.size, contentType: head.contentType };
        },
        async getObjectStream(key, options) {
          authorize("get", key);
          const result = await store.getObjectStream(key, options);
          return { ...result, size: result.size ?? undefined };
        },
        async putObject(key, input, options) {
          authorize("put", key);
          const slot = zipKeys.includes(key) ? "zip-" + zipKeys.indexOf(key) : "pdf-" + pdfKeys.indexOf(key);
          record("object-write", { role, slot, action: "intent" });
          const result = await store.putObject(key, input, { ...options, maxBytes: Math.min(options.maxBytes, zipLimit),
            signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(Math.max(1, stop - Date.now()))])
              : AbortSignal.timeout(Math.max(1, stop - Date.now())) });
          record("object-write", { role, slot, action: "confirmed", ...result });
          return { size: result.size, sha256: result.sha256 };
        },
      };
    }

    const ports: Ports = {
      owner: driver("owner"), web: createDatabase(driver("web"), "real"),
      worker: createDatabase(driver("zipWorker"), "real"), objects, auth,
      actors: packet.config.actors, cookies: secrets.cookies, inWindow, record,
      approvalDigest: packet.approvalSha256,
      transport: (url, init) => {
        inWindow();
        const parsed = new URL(url);
        assert(parsed.origin === auth.authOrigin && parsed.pathname === "/api/auth/session" &&
          init.method === "GET" && !parsed.search, "RV04_AUTH_SCOPE");
        return fetch(url, init);
      },
      async absent(role, key) {
        await assert.rejects(() => objects[role].headObject(key), { code: "OSS_NOT_FOUND" });
      },
      async anonymousReadDenied(key) {
        inWindow();
        assert(packet.allKeys.includes(key), "RV04_OBJECT_SCOPE");
        const target = new URL(packet.config.ossEndpoint);
        target.hostname = r.bucket + "." + target.hostname;
        target.pathname = "/" + key;
        const response = await fetch(target, { method: "GET", redirect: "error", signal: AbortSignal.timeout(8000) });
        await response.body?.cancel();
        assert.equal(response.status, 403, "RV04_PUBLIC_OBJECT");
        record("oss-anonymous", { slot: pdfKeys.includes(key) ? "pdf-" + pdfKeys.indexOf(key) : "zip-" + zipKeys.indexOf(key), status: response.status });
      },
    };
    async function preflight() {
      inWindow();
      const { accessKeyId, accessKeySecret, securityToken } = secrets.oss.intake;
      const OssClient = createRequire(require.resolve("@zhiqiran/platform/node-entry"))("ali-oss");
      const inspector = new OssClient({ bucket: r.bucket, region: packet.config.ossRegion,
        endpoint: packet.config.ossEndpoint, secure: true, timeout: 8000,
        accessKeyId, accessKeySecret, stsToken: securityToken }) as {
        getBucketACL(bucket: string): Promise<{ acl: string }>;
        getBucketVersioning(bucket: string): Promise<{ status: number; versionStatus?: string }>;
      };
      assert.equal((await inspector.getBucketACL(r.bucket)).acl, "private", "RV04_BUCKET_ACL");
      inWindow();
      const versioning = await inspector.getBucketVersioning(r.bucket);
      assert(versioning.status === 200 && versioning.versionStatus == null, "RV04_BUCKET_VERSIONING");
      for (const login of loginSlots) {
        await driver(login, true, false).transaction(async sql => {
          const row = (await sql.query(`SELECT current_database() db,session_user login,current_user role,
            coalesce((SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()),false) tls,
            shobj_description(oid,'pg_database') marker
            FROM pg_database WHERE datname=current_database()`)).rows[0];
          assert.deepEqual(row, { db: r.database, login: r.dbLogins[login], role: r.dbLogins[login],
            tls: true, marker: packet.config.resourceMarker });
          const effective = roles[login];
          if (effective) {
            await sql.query("SET LOCAL ROLE " + effective);
            const [actual] = (await sql.query("SELECT current_user AS role")).rows;
            assert.equal(actual.role, effective, "RV04_EFFECTIVE_ROLE");
          }
          const [priv] = (await sql.query(`SELECT
            EXISTS(SELECT 1 FROM pg_database WHERE datname IN ('zhiqiranxyz','zhiqiranxyztest')
              AND has_database_privilege(session_user,oid,'CONNECT')) shared,
            EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN (current_user,session_user) AND rolsuper) super,
            has_table_privilege(current_user,'public.learn_accounts','SELECT,INSERT,UPDATE,DELETE') base`)).rows;
          assert.equal(priv.shared, false, "RV04_SHARED_DATABASE");
          assert.equal(priv.super, false, "RV04_SUPERUSER");
          if (login !== "owner") {
            assert.equal(priv.base, false, "RV04_BASE_TABLE_PRIVILEGE");
            const other = roles[login === "web" ? "zipWorker" : "web"];
            const [split] = (await sql.query("SELECT pg_has_role(session_user,$1,'MEMBER') shared",
              [other])).rows;
            assert.equal(split.shared, false, "RV04_DB_ROLE_NOT_ISOLATED");
          }
          record("rds-preflight", { slot: login, tls: true, scratchMarkerMatched: true,
            sharedDatabase: false, runtimeBaseAccess: login === "owner" ? "OWNER_ONLY" : false });
        });
      }
      record("oss-preflight", { keyCount: packet.allKeys.length,
        acl: "private", versioning: "DISABLED", approvedScopeReadback: true });
    }
    return { ports, preflight, close };
  } catch (error) {
    await close();
    throw error;
  }
}
