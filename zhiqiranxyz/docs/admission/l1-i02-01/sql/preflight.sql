BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
DO $scope$
BEGIN
 IF current_database() <> 'postgres'
    OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
    OR EXISTS (SELECT FROM pg_database WHERE datname='learn_i0201_01')
    OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('learn_i0201_owner','learn_i0201_web','learn_i0201_worker'))
    OR (SELECT count(*) FROM pg_database WHERE datname IN ('zhiqiranxyz','zhiqiranxyztest')) <> 2
    OR (SELECT count(*) FROM pg_roles
        WHERE rolname IN ('learn_web_runtime','learn_worker_runtime','learn_preview_runtime','learn_conversion_runtime',
          'learn_collector_runtime','learn_document_runtime','learn_identity_runtime','learn_recovery_runtime')
          AND NOT rolcanlogin AND NOT rolinherit AND NOT rolsuper AND NOT rolbypassrls
          AND has_database_privilege(oid,'zhiqiranxyz','CONNECT')
          AND NOT has_database_privilege(oid,'zhiqiranxyztest','CONNECT')) <> 8
    OR has_database_privilege('zhiqiranxyztest','zhiqiranxyz','CONNECT')
    OR has_database_privilege('zhiqiranxyz','zhiqiranxyztest','CONNECT')
 THEN RAISE EXCEPTION 'I0201_PREFLIGHT_SCOPE_CONFLICT'; END IF;
END
$scope$;
SELECT current_database(), current_setting('server_version_num')::int, 'I0201_SCOPE_CLEAR' AS result;
SELECT rolcreatedb, rolcreaterole, rolsuper FROM pg_roles WHERE rolname=current_user;
SELECT r.rolname, m.admin_option
FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid
WHERE m.member=(SELECT oid FROM pg_roles WHERE rolname=current_user)
  AND r.rolname IN ('learn_web_runtime','learn_worker_runtime')
ORDER BY r.rolname;
ROLLBACK;
