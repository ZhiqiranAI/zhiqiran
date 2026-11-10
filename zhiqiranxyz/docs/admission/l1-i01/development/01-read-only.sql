-- DEV-RDS-READ. Execute with verify-full on the receipt-bound test database.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL search_path = pg_catalog, public;

DO $probe$
BEGIN
  IF session_user <> 'zhiqiranxyztest' OR current_user <> session_user
    OR NOT pg_has_role('pg_database_owner', 'USAGE')
    OR current_setting('transaction_read_only') <> 'on'
  THEN
    RAISE EXCEPTION 'DEV_RDS_READ_WRONG_SESSION';
  END IF;
  IF to_regprocedure('public.learn_workspace_summary()') IS NULL
    OR to_regprocedure('public.learn_security_archive_version()') IS NULL
    OR (SELECT allow_local_controlled FROM public.learn_runtime_boundary WHERE id) IS DISTINCT FROM false
  THEN
    RAISE EXCEPTION 'DEV_RDS_READ_WRONG_LEARN_SCHEMA';
  END IF;
END
$probe$;

SELECT current_setting('server_version') AS postgres_version,
  current_setting('transaction_read_only') = 'on' AS read_only,
  current_setting('transaction_isolation') AS isolation,
  EXISTS (SELECT 1 FROM pg_stat_ssl WHERE pid = pg_backend_pid() AND ssl) AS tls,
  (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND left(c.relname, 6) = 'learn_' AND c.relkind IN ('r', 'p')) AS learn_tables,
  (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND left(p.proname, 6) = 'learn_') AS learn_routines,
  public.learn_security_archive_version() AS security_cursor,
  (SELECT count(*)::int FROM public.learn_accounts
    WHERE user_id IN ('l1-i01-dev-probe-a', 'l1-i01-dev-probe-b')) AS probe_accounts,
  (SELECT count(*)::int FROM public.learn_goals WHERE id = 'l1-i01-dev-probe-goal') AS probe_goals;
ROLLBACK;
