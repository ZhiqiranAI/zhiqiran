BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
DO $scope$
BEGIN
 IF current_database() <> 'learn_i0202_b' OR session_user <> 'learn_i0202_b_owner'
    OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
    OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database())
       IS DISTINCT FROM 'L1-I02-02/l1-i02-02-01/b'
    OR (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname LIKE 'learn\_%'
        AND c.relrowsecurity) <> 84
    OR EXISTS (SELECT FROM public.learn_accounts)
    OR EXISTS (SELECT FROM public.learn_subjects)
    OR EXISTS (SELECT FROM public.learn_package_jobs)
    OR (SELECT count(*) FROM pg_roles WHERE rolname IN ('learn_i0202_b_owner','learn_i0202_b_web','learn_i0202_b_worker','learn_i0202_b_document','learn_i0202_b_conversion')
          AND rolcanlogin AND NOT rolinherit AND NOT rolsuper AND NOT rolbypassrls
          AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication
          AND has_database_privilege(oid,'learn_i0202_b','CONNECT')
          AND NOT has_database_privilege(oid,'zhiqiranxyz','CONNECT')
          AND NOT has_database_privilege(oid,'zhiqiranxyztest','CONNECT')) <> 5
    OR has_database_privilege('zhiqiranxyz','learn_i0202_b','CONNECT')
    OR has_database_privilege('zhiqiranxyztest','learn_i0202_b','CONNECT')
 THEN RAISE EXCEPTION 'I0202_SCRATCH_NOT_READY'; END IF;
END
$scope$;
SELECT 'I0202_TLS_SCHEMA_ROLES_EMPTY' AS result;
ROLLBACK;
