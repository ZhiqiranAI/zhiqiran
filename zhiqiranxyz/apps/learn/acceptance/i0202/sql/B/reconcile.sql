BEGIN READ ONLY;
DO $scope$
BEGIN
 IF current_database() <> 'postgres'
    OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
    OR EXISTS (SELECT FROM pg_database WHERE datname='learn_i0202_b')
    OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('learn_i0202_b_owner','learn_i0202_b_web','learn_i0202_b_worker','learn_i0202_b_document','learn_i0202_b_conversion'))
    OR (SELECT count(*) FROM pg_roles
        WHERE rolname IN ('learn_web_runtime','learn_worker_runtime','learn_preview_runtime','learn_conversion_runtime',
          'learn_collector_runtime','learn_document_runtime','learn_identity_runtime','learn_recovery_runtime')
          AND NOT rolcanlogin AND NOT rolinherit AND NOT rolsuper AND NOT rolbypassrls
          AND has_database_privilege(oid,'zhiqiranxyz','CONNECT')
          AND NOT has_database_privilege(oid,'zhiqiranxyztest','CONNECT')) <> 8
    OR has_database_privilege('zhiqiranxyztest','zhiqiranxyz','CONNECT')
    OR has_database_privilege('zhiqiranxyz','zhiqiranxyztest','CONNECT')
 THEN RAISE EXCEPTION 'I0202_RECONCILIATION_FAILED'; END IF;
END
$scope$;
SELECT 'I0202_SCRATCH_ABSENT_AND_BIDIRECTIONAL_ISOLATION_INTACT' AS result;
ROLLBACK;
