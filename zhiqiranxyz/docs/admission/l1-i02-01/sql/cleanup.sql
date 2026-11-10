-- Run on postgres after client shutdown and export of sanitized audit evidence.
DO $scope$
BEGIN
 IF current_database() <> 'postgres'
    OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
    OR EXISTS (SELECT FROM pg_database WHERE datname='learn_i0201_01'
               AND (pg_get_userbyid(datdba) <> 'learn_i0201_owner'
                    OR shobj_description(oid,'pg_database') IS DISTINCT FROM 'L1-I02-01/l1-i02-01-01'))
    OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('learn_i0201_owner','learn_i0201_web','learn_i0201_worker')
               AND shobj_description(oid,'pg_authid') IS DISTINCT FROM 'L1-I02-01/l1-i02-01-01')
    OR EXISTS (SELECT FROM pg_stat_activity WHERE datname='learn_i0201_01')
 THEN RAISE EXCEPTION 'I0201_CLEANUP_SCOPE_UNCONFIRMED'; END IF;
END
$scope$;
DROP DATABASE IF EXISTS learn_i0201_01;
DROP ROLE IF EXISTS learn_i0201_web,learn_i0201_worker,learn_i0201_owner;
