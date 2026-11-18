import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const base = "ce623fce59da81e77258177a8eb7c86d59b92095";
const candidate = process.argv[2];
const app = path.join(root, "zhiqiranxyz/apps/learn");
const { PGlite } = createRequire(path.join(app, "package.json"))("@electric-sql/pglite");
const db = new PGlite();
const suffix = "zhiqiranxyz/apps/learn/db/initialization/";
const gitFile = (sha, file) => execFileSync("git", ["show", sha + ":" + suffix + file], {
  cwd: root, encoding: "utf8",
});
const local = (file) => candidate ? gitFile(candidate, file)
  : readFile(path.join(root, suffix, file), "utf8");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const query = async (text) => (await db.query(text)).rows[0];

async function replay(script) {
  try {
    await db.exec(script);
    return "OK";
  } catch (error) {
    await db.exec("ROLLBACK;");
    assert.equal(error.code, "42883");
    return error.code;
  }
}

try {
  const files = (await readdir(path.join(root, suffix)))
    .filter((name) => /^[0-9]{3}-.*\.sql$/.test(name)).sort();
  assert.equal(files.length, 49);
  const historical = files.slice(0, 48);
  for (const file of historical) assert.equal(await local(file), gitFile(base, file));
  for (const file of files.slice(0, 47)) await db.exec(await local(file));
  const parentGrants = gitFile(base + "^", "permissions.sql");
  const cutoverGrants = gitFile(base, "permissions.sql");
  await db.exec(`
    CREATE ROLE learn_web_runtime NOLOGIN;
    CREATE ROLE learn_worker_runtime NOLOGIN;
    CREATE ROLE learn_document_runtime NOLOGIN;
    CREATE ROLE learn_preview_runtime NOLOGIN;
    CREATE ROLE learn_conversion_runtime NOLOGIN;
  `);
  const docs = () => query(`SELECT
    has_function_privilege('learn_document_runtime','public.learn_security_archive_state()','EXECUTE') AS document_archive,
    EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.learn_prepare_document(jsonb,text)')
      AND has_function_privilege('learn_document_runtime', oid,'EXECUTE')) AS document_prepare`);
  assert.equal(await replay(parentGrants), "OK");
  const before = await docs();
  assert.deepEqual(before, { document_archive: true, document_prepare: true });
  await db.exec(await local(files[47]));
  assert.equal(await replay(cutoverGrants), "OK");
  assert.deepEqual(await docs(), before);
  await db.exec(await local(files[48]));
  const currentGrants = await local("permissions.sql");
  assert.equal(await replay(currentGrants), "OK");

  const parentRollback = await replay(parentGrants);
  const cutoverRollback = await replay(cutoverGrants);
  assert.equal(parentRollback, "42883");
  assert.equal(cutoverRollback, "42883");
  const after = await docs();
  assert.deepEqual(after, { document_archive: false, document_prepare: false });
  const retiredBlock = (await local(files[47])).split("AND proname = ANY(ARRAY[")[1].split("])")[0];
  const retiredNames = Array.from(retiredBlock.matchAll(/'(learn_[a-z_]+)'/g), ([, name]) => name);
  assert.equal(retiredNames.length, 24);
  const remaining = await db.query(`
    SELECT proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname = ANY($1::name[])`,
    [retiredNames]);
  assert.deepEqual(remaining.rows, []);
  const online = await query(`SELECT
    has_function_privilege('learn_web_runtime','public.learn_download_resource(text,text,jsonb)','EXECUTE') AS download,
    has_function_privilege('learn_preview_runtime','public.learn_file_review_input(text)','EXECUTE') AS preview,
    has_function_privilege('learn_conversion_runtime','public.learn_claim_file_conversion(text,integer)','EXECUTE') AS conversion`);
  assert.deepEqual(online, { download: true, preview: true, conversion: true });
  console.log(JSON.stringify({
    result: "PASS_LOCAL_FULL_LEGACY_ACL_REPLAY",
    candidate: candidate ?? "worktree",
    unchangedHistoricalMigrations: historical.length,
    parentPermissionsSha256: digest(parentGrants),
    ce623fcPermissionsSha256: digest(cutoverGrants),
    currentPermissionsSha256: digest(currentGrants),
    parentRollback,
    cutoverRollback,
    retiredRpcsAbsent: retiredNames.length,
    before,
    after,
    online,
    adapter: "PGlite",
    realCloudCalls: 0,
  }, null, 2));
} finally {
  await db.close();
}
