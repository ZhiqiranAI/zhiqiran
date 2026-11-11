BEGIN READ ONLY;
SET LOCAL statement_timeout='10s';
DO $scope$
BEGIN
 IF current_database() <> 'learn_i0202_nb' OR session_user <> 'learn_i0202_nb_owner'
    OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
    OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database())
       IS DISTINCT FROM 'L1-I02-02/l1-i02-02-independent/n-b'
 THEN RAISE EXCEPTION 'I0202_AUDIT_SCOPE'; END IF;
END
$scope$;
SELECT action,public.learn_private_id(actor_user_id) AS actor_hash,
       public.learn_private_id(target_id) AS target_hash,occurred_at
FROM public.learn_audit_events ORDER BY id;
ROLLBACK;
