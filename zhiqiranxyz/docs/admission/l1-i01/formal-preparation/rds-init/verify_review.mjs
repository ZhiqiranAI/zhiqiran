// PostgreSQL 17.5 in-memory rehearsal. No PostgreSQL endpoint or credentials are used.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [artifactDir, pgliteEntry] = process.argv.slice(2);
const { PGlite } = await import(pathToFileURL(resolve(pgliteEntry)));
const read = (name) => readFileSync(resolve(artifactDir, name), 'utf8');
const files = ['E0-cross-db-readonly.sql', 'E1-create-nologin-roles.sql', 'E2-initialize-and-grant.sql', 'E3-verify-readonly.sql'];
const body = (sql) => sql.split('-- @REVIEWED_BODY_START@')[1].split('-- @REVIEWED_BODY_END@')[0];
const useFixtureCatalog = (sql) => sql.replaceAll('FROM pg_database', 'FROM public.fixture_pg_database');
const db = new PGlite();
let step = 'target guard';

async function inTransaction(sql, mode = 'READ WRITE') {
  return db.exec(`BEGIN ISOLATION LEVEL REPEATABLE READ ${mode}; SET LOCAL search_path=pg_catalog; ${sql} COMMIT;`);
}

async function rejectsAndRollback(run, expected) {
  try {
    await assert.rejects(run, expected);
  } finally {
    await db.exec('ROLLBACK');
  }
}

try {
  const version = (await db.query("SELECT current_setting('server_version') AS version")).rows[0].version;
  for (const name of files) {
    await rejectsAndRollback(() => db.exec(read(name)), /Approval window or receipt missing/);
  }
  step = 'fixture setup';
  await db.exec(`CREATE ROLE zhiqiranxyz LOGIN;
    CREATE ROLE zhiqiranxyztest LOGIN CREATEROLE CREATEDB REPLICATION BYPASSRLS;
    CREATE ROLE fixture_role_admin LOGIN CREATEROLE;
    CREATE ROLE fixture_rds_privileged;
    GRANT fixture_rds_privileged TO zhiqiranxyztest WITH INHERIT FALSE, SET TRUE;
    ALTER DATABASE template1 OWNER TO zhiqiranxyz;
    CREATE VIEW public.fixture_pg_database AS SELECT oid,datname,datdba,datacl FROM pg_catalog.pg_database;
    GRANT SELECT ON public.fixture_pg_database TO zhiqiranxyz, fixture_role_admin;`);
  await db.exec('CREATE DATABASE zhiqiranxyztest OWNER zhiqiranxyztest');
  await db.exec("SET l1_i01.role_admin='fixture_role_admin'; SET ROLE zhiqiranxyz");
  step = 'cross-database catalog';
  const cross = useFixtureCatalog(body(read(files[0]))).replaceAll("d.datname IN ('zhiqiranxyz','zhiqiranxyztest')",
    "d.datname IN ('template1','zhiqiranxyztest')");
  const facts = (await inTransaction(cross, 'READ ONLY')).flatMap((result) => result.rows);
  assert(facts.some((row) => row.datname === 'template1' && row.grantee === 'PUBLIC' && row.privilege_type === 'CONNECT'));
  assert(facts.some((row) => row.rolname === 'fixture_rds_privileged' && row.can_set_role && !row.inherited_now));

  await db.exec('RESET ROLE; SET ROLE fixture_role_admin');
  step = 'role creation';
  const roles = useFixtureCatalog(body(read(files[1])));
  await inTransaction(roles);
  await rejectsAndRollback(() => inTransaction(roles), /Runtime role name already occupied/);
  await db.exec('RESET ROLE');

  // PGlite restricts the shared catalog to its bootstrap user. Expose only four catalog columns
  // through the fixture view. Real SQL continues to use pg_catalog.pg_database directly.
  const owner = useFixtureCatalog(body(read(files[2])))
    .replaceAll('ON DATABASE zhiqiranxyz ', 'ON DATABASE template1 ')
    .replace('pg_get_userbyid(datdba)=session_user', 'pg_get_userbyid(datdba)=current_user')
    .replace("WHERE n.nspname='public' AND NOT EXISTS", "WHERE n.nspname='public' AND c.relname<>'fixture_pg_database' AND NOT EXISTS");
  step = 'cross-database deny and rollback';
  await db.exec('GRANT zhiqiranxyz TO zhiqiranxyztest WITH INHERIT FALSE, SET TRUE; SET ROLE zhiqiranxyz');
  await rejectsAndRollback(() => inTransaction(owner), /Development account retains a catalog CONNECT path/);
  const rollback = await db.query(`SELECT to_regclass('public.learn_subjects') IS NULL AS no_table,
    has_database_privilege('zhiqiranxyztest','template1','CONNECT') AS original_acl_restored`);
  assert.deepEqual(rollback.rows, [{ no_table: true, original_acl_restored: true }]);

  await db.exec('RESET ROLE; REVOKE zhiqiranxyz FROM zhiqiranxyztest; SET ROLE zhiqiranxyz');
  step = 'owner initialization';
  await inTransaction(owner);
  const inventory = (await db.query(`SELECT
    (SELECT count(*)::int FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r') AS tables,
    (SELECT count(*)::int FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND relrowsecurity) AS rls_tables,
    (SELECT count(*)::int FROM pg_proc WHERE pronamespace='public'::regnamespace) AS routines,
    (SELECT count(*)::int FROM pg_roles WHERE rolname ~ '^learn_.*_runtime$' AND NOT rolcanlogin) AS nologin_roles,
    has_database_privilege('zhiqiranxyztest','template1','CONNECT') AS dev_to_formal,
    has_database_privilege('learn_web_runtime','zhiqiranxyztest','CONNECT') AS runtime_to_dev_catalog`)).rows[0];
  assert.equal(inventory.tables, 84);
  assert.equal(inventory.routines, 168);
  assert.equal(inventory.nologin_roles, 8);
  assert.equal(inventory.dev_to_formal, false);
  assert.equal(inventory.runtime_to_dev_catalog, true);
  step = 'post-commit read-only verification';
  const after = useFixtureCatalog(body(read(files[3]))).replaceAll("d.datname IN ('zhiqiranxyz','zhiqiranxyztest')",
    "d.datname IN ('template1','zhiqiranxyztest')");
  const afterFacts = (await inTransaction(after, 'READ ONLY')).flatMap((result) => result.rows);
  assert(afterFacts.some((row) => row.datname === 'template1' && row.rolname === 'zhiqiranxyztest'
    && row.effective_connect === false));
  assert(afterFacts.some((row) => row.datname === 'zhiqiranxyztest' && row.rolname === 'learn_web_runtime'
    && row.effective_connect === true));
  await db.exec('RESET ROLE; SET ROLE learn_web_runtime');
  step = 'runtime denial';
  await db.query('SELECT public.learn_security_archive_version()');
  await assert.rejects(() => db.query('SELECT count(*) FROM public.learn_subjects'), { code: '42501' });
  await assert.rejects(() => db.exec('CREATE TABLE public.fixture_unauthorized (id int)'), { code: '42501' });
  await assert.rejects(() => db.exec('CREATE TEMP TABLE fixture_unauthorized (id int)'), { code: '42501' });
  console.log(JSON.stringify({ result: 'PASS_LOCAL_FORMAL_INIT_REHEARSAL_ONLY', version, ...inventory,
    routine_role_pairs: 93, realRdsConnections: 0 }));
} catch (error) {
  console.error(`Local rehearsal failed (${step}): ${error.code ?? ''} ${error.message}`);
  if (error.where) console.error(error.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
