-- Catalog facts only. The approved login is the formal owner or the development account.
SELECT current_database() AS database_name, session_user AS login,
       current_setting('transaction_read_only') AS transaction_read_only,
       s.version AS tls_version, s.cipher
FROM pg_stat_ssl s WHERE s.pid = pg_backend_pid();

WITH roles AS (
  SELECT * FROM pg_roles WHERE rolname IN ('zhiqiranxyz','zhiqiranxyztest','pg_rds_superuser')
    OR rolname = current_setting('l1_i01.role_admin',true)
    OR rolname ~ '^learn_.*_runtime$'
)
SELECT d.datname, pg_get_userbyid(d.datdba) AS owner, d.datacl IS NULL AS uses_default_acl,
       r.rolname, r.rolcanlogin, has_database_privilege(r.oid,d.oid,'CONNECT') AS effective_connect,
       has_database_privilege(r.oid,d.oid,'CREATE') AS effective_create,
       has_database_privilege(r.oid,d.oid,'TEMPORARY') AS effective_temp
FROM pg_database d CROSS JOIN roles r
WHERE d.datname IN ('zhiqiranxyz','zhiqiranxyztest')
ORDER BY d.datname,r.rolname;

SELECT d.datname, coalesce(r.rolname,'PUBLIC') AS grantee, a.privilege_type, a.is_grantable
FROM pg_database d
CROSS JOIN LATERAL aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) a
LEFT JOIN pg_roles r ON r.oid=a.grantee
WHERE d.datname IN ('zhiqiranxyz','zhiqiranxyztest')
ORDER BY d.datname,grantee,a.privilege_type;

WITH dev AS (SELECT oid FROM pg_roles WHERE rolname='zhiqiranxyztest')
SELECT r.rolname, r.rolsuper, r.rolcreaterole, r.rolreplication, r.rolbypassrls,
       pg_has_role(dev.oid,r.oid,'USAGE') AS inherited_now,
       pg_has_role(dev.oid,r.oid,'SET') AS can_set_role,
       has_database_privilege(r.oid,current_database(),'CONNECT') AS formal_connect_as_role,
       has_schema_privilege(r.oid,'public','CREATE') AS formal_public_create_as_role
FROM pg_roles r CROSS JOIN dev
WHERE r.oid=dev.oid OR pg_has_role(dev.oid,r.oid,'MEMBER')
ORDER BY r.rolname;

SELECT count(*) FILTER (WHERE usename='zhiqiranxyztest') AS development_sessions_on_formal,
       count(*) AS other_client_sessions_on_formal
FROM pg_stat_activity
WHERE datname=current_database() AND pid<>pg_backend_pid() AND backend_type='client backend';
