import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { tmpdir } from "node:os";
import { checkServerIdentity } from "node:tls";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { PlatformPgPool, PlatformPgTransaction } from "@zhiqiran/platform/database";
import { readI0202, checkI0202Window, scopeI0202, type Role } from "../../scripts/i0202-admission.mjs";
import { createFileSecurityArchive } from "../../scripts/security-archive.mjs";
import { createDatabase, DataError, platformSqlConnection, type SqlConnection } from "../../src/server/platform/database.server";
import { createPrivateObjectAdapter } from "../../src/server/platform/objects.server";
import type { DeliveryObjects } from "../../src/server/delivery-objects.server";
import { fixtureInputs, scopedObjects, sha256, type Admin, type Ports } from "../i0202/ports";
import { cases } from "../i0202/registry";

const require = createRequire(import.meta.url);
const postgres = require(createRequire(require.resolve("@zhiqiran/platform/database")).resolve("postgres"));
const { verifyFrozen } = await import(/* @vite-ignore */ new URL("../../scripts/l1-closure.mjs", import.meta.url).href);
const admission = process.env.LEARN_I0202_ADMISSION;
const ledger = process.env.LEARN_I0202_LEDGER;
const previewDiagnostics = process.env.LEARN_I0202_PREVIEW_DIAGNOSTICS;
if (!admission || !ledger || !previewDiagnostics || process.env.LEARN_VERIFICATION_STAGE !== "I") throw Error("I0202_ADMISSION_REQUIRED");
const reviewDiagnostics = path.join(path.dirname(previewDiagnostics), "file-review-diagnostics.jsonl");
const reviewHttp = path.join(path.dirname(previewDiagnostics), "file-review-http.jsonl");
const sha = execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
if(execFileSync("git",["status","--porcelain"],{encoding:"utf8"}).trim())throw Error("I0202_DIRTY");
const approved=readI0202({admission,sha,env:process.env,verifyFrozen,
  isAncestor:(base,head)=>spawnSync("git",["merge-base","--is-ancestor",base,head]).status===0});
const {batch}=approved;
const inWindow=()=>checkI0202Window(approved.manifest);
const pools = new Map<Role | "peer", PlatformPgPool>();
const adapters = new Map<Role, DeliveryObjects>();
const sql=(c:PlatformPgPool | PlatformPgTransaction)=>platformSqlConnection(c as PlatformPgTransaction);
const pool=(r: Role|"peer")=>{const value=pools.get(r);if(!value)throw Error("I0202_ROLE_MISSING");return value;};
const adapter=(r:Role)=>{const value=adapters.get(r);if(!value)throw Error("I0202_OSS_ROLE_MISSING");return value;};
let directory: string | undefined;
let ports: Ports;
let preflight=false;
let failed=false;

type Secret = { passwords: Record<Role,string>; oss: Record<Role,{accessKeyId:string;accessKeySecret:string;securityToken:string;expiresAt:string}> };
beforeAll(async()=>{
  const secret:Secret=JSON.parse(await readFile(approved.secrets,"utf8"));
  const stop=inWindow();
  const roles=Object.keys(batch.loginRoles) as Role[];
  const text=(v:unknown)=>typeof v==="string"&&v.length>0;
  for(const role of roles) {
    if(!text(secret.passwords[role]))throw Error("I0202_LOGIN_SECRET");
    if(role==="owner")continue;
    const s=secret.oss[role];
    if(!s || ![s.accessKeyId,s.accessKeySecret,s.securityToken].every(text) || !(Date.parse(s.expiresAt)>stop && Date.parse(s.expiresAt)<=Date.parse(approved.manifest.endsAt)))throw Error("I0202_STS_EXPIRY");
  }
  const connect = (role:Role):PlatformPgPool => postgres({host:scopeI0202.host,port:5432,database:batch.database,
    username:batch.loginRoles[role]!.login,password:secret.passwords[role],max:1,prepare:false,connect_timeout:20,
    connection:{application_name:"learn-i0202",statement_timeout:10_000,lock_timeout:4_000,idle_in_transaction_session_timeout:12_000},
    ssl:{ca:approved.ca.toString(),rejectUnauthorized:true,checkServerIdentity:(_:string,cert:Parameters<typeof checkServerIdentity>[1])=>checkServerIdentity(scopeI0202.host,cert)}});
  for(const role of roles) {
    pools.set(role,connect(role));
    if(role==="owner")continue;
    const s=secret.oss[role];
    const storage=await createPrivateObjectAdapter({bucket:scopeI0202.bucket,region:scopeI0202.ossRegion,endpoint:scopeI0202.ossEndpoint,
      provider:"aliyun_oss",rootPrefix:`learn/i02/l1-i02-02-independent/${batch.slice.toLowerCase()}/`},
      {id:`i0202-${batch.batch}-${role}`,getCredential:async()=>{
        inWindow();if(Date.parse(s.expiresAt)<=Date.now())throw Error("I0202_STS_EXPIRED");
        return {accessKeyId:s.accessKeyId,accessKeySecret:s.accessKeySecret,securityToken:s.securityToken};
      }});
    adapters.set(role,{
      async headObject(key){const r=await storage.headObject(key);if(r.size===null)throw Error("I0202_LENGTH");return {size:r.size,contentType:r.contentType};},
      async getObjectStream(key,opts){const r=await storage.getObjectStream(key,opts);return {...r,size:r.size??undefined};},
      putObject:(key,input,opts)=>storage.putObject(key,input,opts),
      deleteObject:(key)=>storage.deleteObject(key),
    });
  }
  pools.set("peer",connect("owner"));
  const admin=(role:"owner"|"peer"):Admin=>({
    query: (query,params)=>{inWindow();return sql(pool(role)).query(query,params);},
    exec:async query=>{inWindow();return pool(role).unsafe(query);},
  });
  directory=await mkdtemp(path.join(tmpdir(),"learn-i0202-real-"));
  const archive=createFileSecurityArchive(path.join(directory,"checkpoint"));
  let injection=false;
  const services=new Map<Role,ReturnType<typeof createDatabase>>(roles.filter(r=>r!=="owner").map(role=>[role,createDatabase({
    securityArchive:{...archive,stage(data){if(injection)throw Error("I0202_INJECTED_PRECOMMIT");return archive.stage(data);}},
    transaction(work){inWindow();return pool(role).begin(async tx=>{
      await sql(tx).query("SET LOCAL ROLE "+batch.loginRoles[role]!.role);return work(sql(tx));
    }) as ReturnType<typeof work>;},
  },"real")]));
  ports={batch,admin:admin("owner"),peer:admin("peer"),db(role){const svc=services.get(role);if(!svc)throw Error("I0202_RUNTIME_ROLE");return svc;},
    ...scopedObjects(batch,adapter,inWindow,event=>{
      appendFileSync(ledger,JSON.stringify({at:new Date().toISOString(),...event})+"\n",{mode:0o600});
    }),
    reportPreviewFailure(failure) {
      appendFileSync(previewDiagnostics, JSON.stringify({ at: new Date().toISOString(), ...failure }) + "\n", { mode: 0o600 });
    },
    reportReviewDatabaseFailure(failure) {
      appendFileSync(reviewDiagnostics, JSON.stringify({ at: new Date().toISOString(), ...failure }) + "\n", { mode: 0o600 });
    },
    reportReviewHttp(event) {
      appendFileSync(reviewHttp, JSON.stringify({ at: new Date().toISOString(), ...event }) + "\n", { mode: 0o600 });
    },
    async restartWorker(){await pool("worker").end({timeout:3});inWindow();pools.set("worker",connect("worker"));},
    async referenceFirst<T>(mutate:(tx:SqlConnection)=>Promise<unknown>,collect:()=>Promise<T>):Promise<T> {
      const {pid}=(await sql(pool("collector")).query<{pid:number}>("SELECT pg_backend_pid() pid")).rows[0];
      let outcome: Promise<{ok:true;value:T}|{ok:false;error:unknown}>|undefined;
      let blocked=false;
      await pool("peer").begin(async tx=>{
        inWindow();await mutate(sql(tx));
        outcome=collect().then(value=>({ok:true,value}),error=>({ok:false,error}));
        const deadline=Date.now()+2500;
        do {
          const res=await admin("owner").query<{waiting:boolean}>("SELECT cardinality(pg_blocking_pids($1))>0 waiting",[pid]);
          blocked=res.rows[0].waiting;
          if(!blocked)await new Promise(resolve=>setTimeout(resolve,40));
        } while(!blocked && Date.now()<deadline);
      });
      const result=await outcome!;
      expect(blocked).toBe(true);
      if(!result.ok){
        // The collector uses REPEATABLE READ and may abort after the reference commits.
        if (result.error instanceof DataError && result.error.retryable) return collect();
        throw result.error;
      }
      return result.value;
    },
    async failArchive(work){injection=true;try{return await work();}finally{injection=false;}},
  };
},60_000);
afterAll(async()=>{
  try {await Promise.allSettled([...pools.values()].map(p=>p.end({timeout:3})));}
  finally {if(directory)await rm(directory,{recursive:true,force:true});}
});
it("L1I0202-PRE verifies native TLS, scratch roles, bounded input hashes and output absence",async()=>{
  for(const [role,row] of Object.entries(batch.loginRoles)) {
    inWindow();
    await pool(role as Role).begin("read only",async tx=>{
      const q=sql(tx);
      const [s]=(await q.query(`SELECT current_database() db, session_user AS login,
        pg_backend_pid() pid, (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) tls,
        has_database_privilege(session_user,'zhiqiranxyz','CONNECT') formal,
        has_database_privilege(session_user,'zhiqiranxyztest','CONNECT') development`)).rows;
      expect(s).toEqual({db:batch.database,login:row.login,pid:expect.any(Number),tls:true,formal:false,development:false});
      if(row.role){
        await q.query("SET LOCAL ROLE "+row.role);
        expect((await q.query("SELECT current_user AS role,pg_backend_pid() pid")).rows).toEqual([{role:row.role,pid:s.pid}]);
        await expect(tx.savepoint(t=>sql(t).query("SELECT * FROM public.learn_accounts LIMIT 1"))).rejects.toMatchObject({code:"42501"});
      }
    });
  }
  const state=await ports.admin.query(`SELECT (SELECT count(*)::int FROM learn_accounts) accounts,
    (SELECT count(*)::int FROM learn_subjects) subjects,(SELECT count(*)::int FROM learn_package_jobs) jobs,
    (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) marker`);
  expect(state.rows).toEqual([{accounts:0,subjects:0,jobs:0,marker:batch.resourceMarker}]);
  const inputs=await fixtureInputs(batch);
  for(const f of inputs){
    const name=f.key.split("/").at(-1)!;
    const role="web";
    const bytes=await ports.physical(role,name);
    expect(bytes.length).toBe(f.bytes);expect(sha256(bytes)).toBe(f.sha256);
  }
  for(const key of batch.keys.filter(k=>!inputs.some(f=>f.key===k))){
    await expect(ports.objects("web").headObject(key)).rejects.toMatchObject({code:"OSS_NOT_FOUND"});
  }
  preflight=true;
}, 180_000);
for(const [id,run] of Object.entries(cases[batch.batch]))it(id+" runs the approved batch slice on native RDS and OSS",async()=>{
  if(!preflight || failed)throw Error("I0202_PREVIOUS_ASSERTION_REQUIRED");
  try {inWindow();await run(ports);inWindow();}catch(error){failed=true;throw error;}
}, 24 * 60_000);
