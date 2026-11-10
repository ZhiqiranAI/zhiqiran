-- Console target: pgm-uf6hs61s4ln82yw1 in cn-shanghai.
-- Connect to /zhiqiranxyz as zhiqiranxyz with verify-full and the recorded CA.
-- Use psql -X -v ON_ERROR_STOP=1. Run after the connection and scope are approved.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '15s';

DO $check$
BEGIN
  IF current_database() <> 'zhiqiranxyz'
     OR session_user <> 'zhiqiranxyz'
     OR current_user <> session_user
     OR current_setting('server_version_num')::integer / 10000 <> 18
     OR current_setting('transaction_read_only') <> 'on'
     OR pg_is_in_recovery()
     OR NOT EXISTS (SELECT 1 FROM pg_stat_ssl WHERE pid = pg_backend_pid() AND ssl)
  THEN
    RAISE EXCEPTION 'Unexpected formal database, identity, version, or session mode';
  END IF;
END
$check$;

SELECT current_database() AS database_name, session_user AS login,
       current_setting('server_version') AS server_version,
       ssl.version AS tls_version, ssl.cipher
FROM pg_stat_ssl ssl
WHERE ssl.pid = pg_backend_pid();

SELECT pg_get_userbyid(datdba) AS database_owner, datacl,
       has_database_privilege(current_user, oid, 'CONNECT') AS can_connect,
       has_database_privilege(current_user, oid, 'CREATE') AS can_create
FROM pg_database
WHERE datname = current_database();

SELECT nspname, pg_get_userbyid(nspowner) AS schema_owner, nspacl,
       has_schema_privilege(current_user, oid, 'USAGE') AS can_use,
       has_schema_privilege(current_user, oid, 'CREATE') AS can_create
FROM pg_namespace
WHERE nspname = 'public';

SELECT n.nspname AS schema_name, c.relkind, count(*) AS relation_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE left(n.nspname, 3) <> 'pg_' AND n.nspname <> 'information_schema'
  AND c.relkind IN ('r', 'p', 'f', 'v', 'm', 'S')
  AND NOT EXISTS (
    SELECT 1 FROM pg_depend d
    WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e'
  )
GROUP BY n.nspname, c.relkind
ORDER BY n.nspname, c.relkind;

SELECT n.nspname AS schema_name, count(*) AS routine_count
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE left(n.nspname, 3) <> 'pg_' AND n.nspname <> 'information_schema'
  AND NOT EXISTS (
    SELECT 1 FROM pg_depend d
    WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e'
  )
GROUP BY n.nspname
ORDER BY n.nspname;

SELECT rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole,
       rolreplication, rolbypassrls
FROM pg_roles
WHERE rolname IN ('zhiqiranxyz', 'zhiqiranxyztest')
   OR rolname ~ '^learn_.*_runtime$'
ORDER BY rolname;

SELECT member.rolname AS member, role.rolname AS granted_role,
       m.admin_option, m.inherit_option, m.set_option
FROM pg_auth_members m
JOIN pg_roles member ON member.oid = m.member
JOIN pg_roles role ON role.oid = m.roleid
WHERE member.rolname IN ('zhiqiranxyz', 'zhiqiranxyztest')
   OR member.rolname ~ '^learn_.*_runtime$'
   OR role.rolname ~ '^learn_.*_runtime$'
ORDER BY member.rolname, role.rolname;

ROLLBACK;
