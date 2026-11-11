\set ON_ERROR_STOP on
-- Run on postgres after client shutdown and export of sanitized audit evidence.
DO $scope$
BEGIN
 IF current_database() <> 'postgres'
    OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)
    OR EXISTS (SELECT FROM pg_database WHERE datname='learn_i0202_b'
               AND (pg_get_userbyid(datdba) <> 'learn_i0202_b_owner'
                    OR shobj_description(oid,'pg_database') IS DISTINCT FROM 'L1-I02-02/l1-i02-02-01/b'))
    OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('learn_i0202_b_owner','learn_i0202_b_web','learn_i0202_b_worker','learn_i0202_b_document','learn_i0202_b_conversion')
               AND shobj_description(oid,'pg_authid') IS DISTINCT FROM 'L1-I02-02/l1-i02-02-01/b')
    OR EXISTS (SELECT FROM pg_stat_activity WHERE datname='learn_i0202_b')
 THEN RAISE EXCEPTION 'I0202_CLEANUP_SCOPE_UNCONFIRMED'; END IF;
END
$scope$;
SELECT EXISTS (SELECT FROM pg_database WHERE datname='learn_i0202_b') AS scratch_exists \gset
\if :scratch_exists
SET ROLE learn_i0202_b_owner;
DROP DATABASE learn_i0202_b;
RESET ROLE;
\endif
DROP ROLE IF EXISTS learn_i0202_b_web,learn_i0202_b_worker,learn_i0202_b_document,learn_i0202_b_conversion,learn_i0202_b_owner;
