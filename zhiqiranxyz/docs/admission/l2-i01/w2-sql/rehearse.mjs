import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const repo = new URL("../../../../../", import.meta.url);
const local = (path) => new URL(path, import.meta.url);
const file = (path) => readFile(new URL(path, repo));
const sha = "00ae01c427b250fb1481cb51d19f34f50384760e";
const git = (...args) => execFileSync("git", args, { cwd: repo });
const fromCommit = (path, commit = sha) => git("show", commit + ":" + path).toString();
const hash = (input) => createHash("sha256").update(input).digest("hex");
async function run(name) {
  const sql = await readFile(local(name), "utf8");
  // psql -f submits CREATE DATABASE separately. PGlite sends one message per exec().
  for (const statement of sql.split(/^(CREATE DATABASE [^\n]+;)$/m)) {
    if (statement.trim()) await pg.exec(statement);
  }
}
const rows = async (sql, args) => (await pg.query(sql, args)).rows;
const database = (unit) => "zhiqiranxyz_l2_i01_" + unit;
const qualified = (unit, role) => "w2i01_" + unit + "_" + role;
const learnBase = "zhiqiranxyz/apps/learn/db/initialization/";
const toolBase = "zhiqiranxyz/apps/tool/";
const steps = [];
const pass = (name, data = {}) => steps.push({ name, ...data });
const gate = JSON.parse(await file("zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-05/gate.json"));
const w1 = JSON.parse(await readFile(local("../w1-inventory.json")));
assert.equal(gate.sha, sha);
assert.equal(w1.candidateSha, sha);
assert.equal(hash(await file("zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-05/gate.json")), w1.gateEvidenceSha256);
assert.equal(gate.result, "PASS");
const manifest = (await readFile(local("../w2-candidate-sql.sha256"), "utf8"))
  .split("\n").filter((line) => line.match(/^[0-9a-f]{64}  /))
  .map((line) => {
    const [digest, path] = line.split("  ");
    const sql = fromCommit(path);
    assert.equal(hash(sql), digest, path);
    return { path, sql };
  });
assert.equal(manifest.length, 59);
assert.deepEqual(manifest.slice(0, 49).map(({ path }) => Number(path.slice(learnBase.length, learnBase.length + 3))),
  Array.from({ length: 49 }, (_, index) => index + 1));
assert.equal(manifest[49].path, learnBase + "permissions.sql");
assert.equal(manifest[50].path, "zhiqiranxyz/packages/ai-execution/db/001-execution.sql");
assert.deepEqual(manifest.slice(51).map(({ path }) => Number(path.match(/\/forward\/(\d{3})-/)[1])),
  [1, 2, 3, 4, 5, 6, 7, 8]);
const projected = manifest[49].sql
  .replace(/\blearn_[a-z]+_runtime\b/g, "w2i01_$&")
  .replaceAll("'learn_'||k||'_runtime'", "'w2i01_learn_'||k||'_runtime'");
assert.equal((await readFile(local("07-learn-runtime.sql"), "utf8")).split("\n\n").slice(1).join("\n\n"), projected);

const frozen = await readFile(new URL(gate.candidateFile, new URL(
  "zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-05/gate.json", repo)));
assert.equal(hash(frozen), gate.candidateSha256);
const candidate = JSON.parse(frozen);
const worker = "worker/index.mjs";
assert.equal(candidate.sha, sha);
const toolBuild = candidate.builds.tool;
for (const { file: path, sha256 } of toolBuild) {
  assert.equal(hash(await file(toolBase + ".output/" + path)), sha256, path);
}
const { createToolPersistence, documentQaExecution } = await import(new URL(toolBase + ".output/" + worker, repo));
const { PGlite } = await import(new URL(
  "zhiqiranxyz/apps/learn/node_modules/@electric-sql/pglite/dist/index.js", repo));
pass("same SHA Gate and W1; ordered candidate SQL; Learn role-only projection; frozen Tool output",
  { candidateSqlFiles: manifest.length, toolBuildFiles: toolBuild.length });

const data = await mkdtemp(join(tmpdir(), "zhiqiran-l2-i01-w2-"));
let pg;
async function open(name, identity) {
  await pg?.close();
  pg = await PGlite.create(data, { database: name });
  assert.equal((await rows("SELECT current_database() AS name"))[0].name, name);
  if (identity) await pg.exec("SET SESSION AUTHORIZATION " + identity);
}
async function migrate(unit, pending) {
  await open(database(unit), qualified(unit, "migrator"));
  await pg.exec("SET ROLE " + qualified(unit, "owner"));
  await run("06-empty-baseline.sql");
  for (const { sql } of pending) await pg.exec(sql);
}
async function rejectedSql(sql, code) {
  await assert.rejects(pg.exec(sql), { code });
  await pg.exec("ROLLBACK");
}
async function asRestricted(role, sql, code) {
  const use = () => pg.transaction(async (tx) => {
    await tx.exec("SET LOCAL SESSION AUTHORIZATION " + role);
    return tx.query(sql);
  });
  if (code) return assert.rejects(use(), { code });
  return (await use()).rows;
}
const control = "w2_lab_admin";
const watchSql = `SELECT datname, datallowconn, datdba::text, datacl::text FROM pg_database
  WHERE datname IN ('postgres','zhiqiranxyz','zhiqiranxyztest') ORDER BY datname`;

try {
  pg = await PGlite.create(data);
  const version = (await rows("SELECT current_setting('server_version') AS version"))[0].version;
  await pg.exec(`
    CREATE ROLE ${control} LOGIN CREATEDB CREATEROLE;
    CREATE ROLE lab_formal LOGIN;
    CREATE ROLE lab_dev LOGIN;
    CREATE ROLE lab_ungranted NOLOGIN;
    CREATE ROLE learn_web_runtime NOLOGIN;
    CREATE ROLE learn_worker_runtime NOLOGIN;
    CREATE ROLE learn_preview_runtime NOLOGIN;
    CREATE ROLE learn_conversion_runtime NOLOGIN;
    CREATE ROLE learn_collector_runtime NOLOGIN;
    CREATE ROLE learn_document_runtime NOLOGIN;
    CREATE ROLE learn_identity_runtime NOLOGIN;
    CREATE ROLE learn_recovery_runtime NOLOGIN;
  `);
  await pg.exec("CREATE DATABASE zhiqiranxyz OWNER lab_formal");
  await pg.exec("CREATE DATABASE zhiqiranxyztest OWNER lab_dev");
  await open("postgres");
  await pg.exec("REVOKE ALL ON DATABASE postgres,zhiqiranxyz FROM PUBLIC; GRANT CONNECT ON DATABASE postgres TO w2_lab_admin");
  await pg.exec("SET SESSION AUTHORIZATION " + control);
  await run("01-roles.sql");
  await run("02-create-learn.sql");
  await run("03-create-tool.sql");
  await assert.rejects(run("04-cross-db.sql"), /W2_CROSS_DB_CONNECT.*zhiqiranxyztest/);
  await pg.exec("ROLLBACK");
  await pg.exec("SET SESSION AUTHORIZATION postgres");
  await pg.exec("REVOKE ALL ON DATABASE zhiqiranxyztest FROM PUBLIC");
  const existingBefore = await rows(watchSql);
  assert.equal((await rows("SELECT has_database_privilege('w2i01_learn_collector','zhiqiranxyztest','CONNECT') AS access"))[0].access, false);
  await pg.exec("SET SESSION AUTHORIZATION " + control);
  await run("04-cross-db.sql");
  assert.equal((await rows("SELECT count(*)::int n FROM pg_database WHERE datname LIKE 'zhiqiranxyz_l2_i01_%' AND NOT datallowconn"))[0].n, 2);
  await run("05-open-for-migration.sql");
  pass("closed CREATE targets; inherited PUBLIC CONNECT stops preflight; isolated fixtures pass",
    { actor: "non-superuser cluster operator" });

  await migrate("learn", manifest.slice(0, 49));
  await run("07-learn-runtime.sql");
  await run("verify-runtime.sql");
  await run("09-runtime-connect.sql");
  const retired = manifest[48].sql.split("DROP FUNCTION IF EXISTS")[1].split(";")[0].match(/public\.learn_\w+\([^)]*\)/g);
  assert.equal(retired.length, 24);
  for (const signature of retired) {
    assert.equal((await rows("SELECT to_regprocedure($1)::text AS signature", [signature]))[0].signature, null);
  }
  const [learnCounts] = await rows(`SELECT count(*)::int AS tables,
    array_agg(relname ORDER BY relname) FILTER (WHERE NOT relrowsecurity) AS without_rls FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'`);
  assert(learnCounts.tables > 0);
  assert.deepEqual(learnCounts.without_rls, ["learn_tool_evidence_links"]);
  assert.equal((await rows("SELECT count(*)::int AS n FROM public.learn_accounts"))[0].n, 0);
  for (const [role, signature] of [
    ["web", "learn_download_resource(text,text,jsonb)"],
    ["web", "learn_decide_file_review(text,jsonb)"],
    ["worker", "learn_claim_job(text,integer)"],
    ["preview", "learn_file_review_input(text)"],
    ["conversion", "learn_claim_file_conversion(text,integer)"],
    ["collector", "learn_next_collection()"],
  ]) {
    assert.equal((await rows("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",
      [qualified("learn", role), "public." + signature]))[0].allowed, true, signature);
  }
  await pg.exec("RESET ROLE; SET SESSION AUTHORIZATION postgres");
  await asRestricted("w2i01_learn_preview", "SELECT public.learn_download_resource(NULL,NULL,NULL)", "42501");
  await asRestricted("w2i01_learn_web", "SELECT * FROM public.learn_accounts", "42501");
  await asRestricted("w2i01_learn_web", "CREATE TABLE public.w2_forbidden(id int)", "42501");
  await asRestricted("w2i01_learn_web", "SET ROLE w2i01_learn_owner", "42501");
  await pg.exec("SET ROLE w2i01_learn_owner");
  for (const revision of ["ce623fc^", "ce623fc"]) {
    await rejectedSql(fromCommit(learnBase + "permissions.sql", revision), "42883");
  }
  assert.deepEqual(await rows(`SELECT
    has_function_privilege('learn_web_runtime','public.learn_download_resource(text,text,jsonb)','EXECUTE') AS old_download,
    has_function_privilege('learn_document_runtime','public.learn_security_archive_state()','EXECUTE') AS old_archive,
    has_function_privilege('w2i01_learn_web','public.learn_download_resource(text,text,jsonb)','EXECUTE') AS new_download`),
  [{ old_download: false, old_archive: false, new_download: true }]);
  pass("Learn blank baseline, numbered migrations, approved RPC boundaries and legacy ACL replay",
    { ...learnCounts, retiredRpcsAbsent: retired.length, oldPermissionFilesRejected: 2, sqlstate: "42883" });

  await migrate("tool", manifest.slice(50));
  await run("08-tool-runtime.sql");
  await run("verify-runtime.sql");
  await run("09-runtime-connect.sql");
  assert.deepEqual(await rows(`SELECT count(*)::int AS n FROM public.xyz_ai_policies
    UNION ALL SELECT count(*)::int FROM public.tool_principals UNION ALL SELECT count(*)::int FROM public.tool_runs`),
  [{ n: 0 }, { n: 0 }, { n: 0 }]);
  for (const fixture of ["fixture-seed.sql", "fixture-seed-03.sql", "fixture-seed-qa.sql"]) {
    await pg.exec(fromCommit(toolBase + "scripts/" + fixture));
  }
  await pg.exec("RESET ROLE; SET SESSION AUTHORIZATION postgres");
  const driver = (role) => ({ transaction: (work) => pg.transaction(async (tx) => {
    await tx.exec("SET LOCAL ROLE " + role);
    return work({ query: (sql, args = []) => tx.query(sql, args) });
  }) });
  const web = createToolPersistence(driver("w2i01_tool_web"), Date.now, { requireDocumentQa: true });
  const workerStore = createToolPersistence(driver("w2i01_tool_worker"), Date.now, { requireDocumentQa: true, documentQaWorker: true });
  const asset = await web.documentQa.upload("u1", "w2-local.txt", "synthetic W2 text");
  const unrelated = await web.documentQa.upload("u1", "w2-unrelated.txt", "unrelated W2 text");
  assert.equal((await web.documentQa.download("u1", asset.id)).text, "synthetic W2 text");
  await assert.rejects(web.documentQa.download("u2", asset.id), { code: "NOT_FOUND" });
  const runInput = { question: "What is the sample?", sources: [{ kind: "asset", id: asset.id }] };
  const createRun = () => web.runs.create("u1", "document-qa", {
    operation: "qa", idempotencyKey: randomUUID(), input: runInput,
  });
  const job = await createRun();
  assert.equal((await web.runs.read("u1", "document-qa", job.id)).state, "queued");
  await assert.rejects(web.runs.read("u2", "document-qa", job.id), { code: "NOT_FOUND" });
  assert.deepEqual(await asRestricted("w2i01_tool_worker", "SELECT body FROM public.tool_storage_objects"), []);
  assert.deepEqual(await asRestricted("w2i01_tool_worker", "SELECT run_id FROM public.tool_qa_run_sources"), []);
  await asRestricted("w2i01_tool_worker", "UPDATE public.tool_storage_objects SET body = ''", "42501");
  await asRestricted("w2i01_tool_worker", "INSERT INTO public.tool_qa_run_sources VALUES('forbidden',1,'text',1,repeat('0',64))", "42501");
  await asRestricted("w2i01_tool_web", "INSERT INTO public.tool_qa_run_sources VALUES('sample-prompt-run',1,'text',1,repeat('0',64))", "42501");
  await asRestricted("w2i01_tool_web", "UPDATE public.xyz_ai_policies SET daily_budget = 1", "42501");
  await asRestricted("w2i01_tool_web", "UPDATE public.xyz_ai_dispatches SET cost_actual = 0", "42501");
  await asRestricted("w2i01_tool_web", "CREATE TABLE public.w2_forbidden(id int)", "42501");
  await asRestricted("lab_ungranted", "SELECT 1 FROM public.tool_assets", "42501");
  await assert.rejects(workerStore.execution.claim(job.id, "worker-w2", "qa-intake-fixture", "document-qa-intake-v1"),
    { code: "DOCUMENT_QA_WORKER_PENDING" });
  assert.equal((await web.runs.cancel("u1", "document-qa", job.id)).state, "canceled");
  // Only the local seed is changed. Claim/reject exercises SQL, with no engine or transport.
  await pg.query("UPDATE public.tool_definitions SET configuration=configuration || $1::jsonb WHERE id='document-qa'",
    [JSON.stringify({ engineBuild: "qa-extract-v1", adapterVersion: documentQaExecution })]);
  const executable = await createRun();
  const lease = await workerStore.execution.claim(executable.id, "worker-w2", "qa-extract-v1", documentQaExecution);
  assert.equal(lease.requestId, executable.id);
  assert.deepEqual(await asRestricted("w2i01_tool_worker", "SELECT run_id FROM public.tool_qa_run_sources"), [{ run_id: executable.id }]);
  assert.equal((await workerStore.documentQa.download("u1", asset.id)).text, "synthetic W2 text");
  await assert.rejects(workerStore.documentQa.download("u1", unrelated.id), { code: "NOT_FOUND" });
  await workerStore.execution.reject(lease, "LOCAL_REHEARSAL");
  assert.equal((await web.runs.read("u1", "document-qa", executable.id)).state, "failed");
  await assert.rejects(workerStore.documentQa.download("u1", asset.id), { code: "NOT_FOUND" });
  const sendIntentRun = await createRun();
  const sendIntentLease = await workerStore.execution.claim(sendIntentRun.id, "worker-w2", "qa-extract-v1", documentQaExecution);
  const intent = await workerStore.execution.prepare(sendIntentLease, { step: "main", mode: "normal" });
  await workerStore.execution.notSent(sendIntentLease, intent.attemptId);
  assert.equal((await web.runs.read("u1", "document-qa", sendIntentRun.id)).state, "canceled");
  const canceled = await createRun();
  assert.equal((await web.runs.cancel("u1", "document-qa", canceled.id)).state, "canceled");
  assert.deepEqual(await web.documentQa.remove("u1", asset.id, 1), { id: asset.id, reclaimed: true });
  await assert.rejects(web.documentQa.download("u1", asset.id), { code: "NOT_FOUND" });
  assert.deepEqual(await rows("SELECT outcome, sent_confirmed, seat_held FROM public.xyz_ai_dispatch_attempts"),
    [{ outcome: "not_sent", sent_confirmed: false, seat_held: false }]);
  assert((await rows("SELECT count(*)::int n FROM public.xyz_ai_usage_ledger"))[0].n > 0);
  pass("Tool blank baseline, QA app ownership, Worker lease-scoped RLS and ledger without model dispatch",
    { qaRlsTables: 3, qaPolicies: 11, transportInvoked: false });

  await open("postgres");
  await pg.exec("SET SESSION AUTHORIZATION " + control);
  await run("close-migrators.sql");
  assert.equal((await rows(`SELECT has_database_privilege('w2i01_learn_migrator','zhiqiranxyz_l2_i01_learn','CONNECT')
    OR has_database_privilege('w2i01_tool_migrator','zhiqiranxyz_l2_i01_tool','CONNECT') AS access`))[0].access, false);
  await run("04-cross-db.sql");
  assert.deepEqual(await rows(`SELECT
    has_database_privilege('w2i01_learn_web','zhiqiranxyz_l2_i01_learn','CONNECT') AS learn_own,
    has_database_privilege('w2i01_tool_web','zhiqiranxyz_l2_i01_tool','CONNECT') AS tool_own,
    has_database_privilege('w2i01_learn_web','zhiqiranxyz_l2_i01_tool','CONNECT') AS learn_to_tool,
    has_database_privilege('w2i01_tool_web','zhiqiranxyz_l2_i01_learn','CONNECT') AS tool_to_learn,
    has_database_privilege('lab_formal','zhiqiranxyz_l2_i01_learn','CONNECT') AS formal_to_learn,
    has_database_privilege('lab_dev','zhiqiranxyz_l2_i01_tool','CONNECT') AS dev_to_tool`),
  [{ learn_own: true, tool_own: true, learn_to_tool: false, tool_to_learn: false, formal_to_learn: false, dev_to_tool: false }]);
  await pg.exec("ALTER ROLE w2i01_learn_web LOGIN; ALTER ROLE w2i01_tool_web LOGIN");
  await run("10-quarantine.sql");
  assert.equal((await rows("SELECT count(*)::int n FROM pg_database WHERE datname LIKE 'zhiqiranxyz_l2_i01_%' AND NOT datallowconn"))[0].n, 2);
  assert.equal((await rows("SELECT count(*)::int n FROM pg_roles WHERE rolname LIKE 'w2i01_%' AND rolcanlogin"))[0].n, 0);
  assert.deepEqual(await rows(watchSql), existingBefore);
  pass("bidirectional database ACL and quarantined targets; three existing DB ACLs untouched");
  console.log(JSON.stringify({ result: "PASS_LOCAL_PGLITE", candidateSha: sha, postgres: version,
    network: "NONE", realI01: "NOT_RUN", nativeRds: "NOT_RUN", checks: steps }, null, 2));
} catch (error) {
  console.error("Last completed step:", steps.at(-1)?.name);
  throw error;
} finally {
  await pg?.close();
  await rm(data, { recursive: true, force: true });
}
