BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '10s';
DO $target$
BEGIN
  IF current_database() <> 'zhiqiranxyz' OR session_user <> 'zhiqiranxyz'
     OR current_user <> session_user OR current_setting('transaction_read_only') <> 'on'
     OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid = pg_backend_pid()
                    AND ssl AND version IN ('TLSv1.2', 'TLSv1.3'))
  THEN RAISE EXCEPTION 'Unexpected formal catalog session'; END IF;
END
$target$;

SELECT current_database() AS db, session_user AS login, version AS tls,
       current_setting('transaction_read_only') AS read_only,
       current_setting('server_version') AS server_version
FROM pg_stat_ssl WHERE pid = pg_backend_pid();

SELECT d.datname, pg_get_userbyid(d.datdba) AS owner, d.datacl IS NULL AS default_acl,
       pg_get_userbyid(a.grantor) AS grantor,
       CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
       a.privilege_type, a.is_grantable
FROM pg_database d
CROSS JOIN LATERAL aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
WHERE d.datname IN ('zhiqiranxyz', 'zhiqiranxyztest')
ORDER BY d.datname, grantee, a.privilege_type;

WITH RECURSIVE memberships AS (
  SELECT 'zhiqiranxyztest'::regrole::oid AS role_oid
  UNION
  SELECT m.roleid FROM pg_auth_members m JOIN memberships p ON p.role_oid = m.member
)
SELECT pg_get_userbyid(m.member) AS member, pg_get_userbyid(m.roleid) AS granted_role,
       pg_get_userbyid(m.grantor) AS grantor, m.admin_option, m.inherit_option, m.set_option
FROM pg_auth_members m JOIN memberships p ON p.role_oid = m.member
ORDER BY member, granted_role, grantor;

WITH dev AS (SELECT 'zhiqiranxyztest'::regrole::oid AS oid),
     target AS (SELECT * FROM pg_database WHERE datname = current_database())
SELECT r.rolname, r.rolsuper, r.rolcreaterole, r.rolreplication, r.rolbypassrls,
       pg_has_role(dev.oid, r.oid, 'MEMBER') AS dev_member,
       pg_has_role(dev.oid, r.oid, 'USAGE') AS dev_inherits,
       pg_has_role(dev.oid, r.oid, 'SET') AS dev_can_set,
       has_database_privilege(r.oid, target.oid, 'CONNECT') AS effective_connect,
       has_database_privilege(r.oid, target.oid, 'CREATE') AS effective_create,
       ARRAY(SELECT pg_get_userbyid(a.grantee)
             FROM aclexplode(coalesce(target.datacl, acldefault('d', target.datdba))) a
             WHERE a.privilege_type = 'CONNECT' AND CASE WHEN a.grantee <> 0
                   THEN pg_has_role(r.oid, a.grantee, 'USAGE') ELSE false END)
             AS nonpublic_connect_acl_sources
FROM pg_roles r CROSS JOIN dev CROSS JOIN target
WHERE r.oid IN (dev.oid, target.datdba) OR r.rolname = 'pg_rds_superuser'
   OR pg_has_role(dev.oid, r.oid, 'MEMBER') OR pg_has_role(dev.oid, r.oid, 'SET')
ORDER BY r.rolname;

SELECT r.rolname, r.rolcanlogin, r.rolinherit,
       has_database_privilege(r.oid, 'zhiqiranxyz', 'CONNECT') AS formal_connect,
       has_database_privilege(r.oid, 'zhiqiranxyztest', 'CONNECT') AS development_connect
FROM pg_roles r
WHERE r.rolname IN ('learn_collector_runtime', 'learn_conversion_runtime', 'learn_document_runtime',
    'learn_identity_runtime', 'learn_preview_runtime', 'learn_recovery_runtime',
    'learn_web_runtime', 'learn_worker_runtime')
ORDER BY r.rolname;

SELECT count(*) FILTER (WHERE c.relkind IN ('r', 'p')) AS public_learn_tables,
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
        AND starts_with(p.proname, 'learn_')) AS public_learn_routines
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND starts_with(c.relname, 'learn_');
ROLLBACK;
