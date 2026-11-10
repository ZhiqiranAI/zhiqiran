-- DEV-RDS-ROLLBACK. Baseline and post-check both use 01-read-only.sql.
BEGIN ISOLATION LEVEL REPEATABLE READ READ WRITE;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '3s';
SET LOCAL search_path = pg_catalog, public;
SET LOCAL learn.runtime_mode = 'real';

DO $probe$
DECLARE
  baseline bigint := public.learn_security_archive_version();
  summary jsonb;
BEGIN
  IF session_user <> 'zhiqiranxyztest' OR current_user <> session_user
    OR NOT pg_has_role('pg_database_owner', 'USAGE')
    OR EXISTS (SELECT 1 FROM public.learn_accounts
      WHERE user_id IN ('l1-i01-dev-probe-a', 'l1-i01-dev-probe-b'))
    OR EXISTS (SELECT 1 FROM public.learn_goals WHERE id = 'l1-i01-dev-probe-goal')
  THEN
    RAISE EXCEPTION 'DEV_RDS_ROLLBACK_WRONG_SESSION_OR_PROBE_ID_OCCUPIED';
  END IF;

  INSERT INTO public.learn_accounts(user_id)
  VALUES ('l1-i01-dev-probe-a'), ('l1-i01-dev-probe-b');
  INSERT INTO public.learn_goals(id, user_id, objective)
  VALUES ('l1-i01-dev-probe-goal', 'l1-i01-dev-probe-a', 'Synthetic development rollback probe');

  PERFORM set_config('learn.surface', 'learner', true);
  PERFORM set_config('learn.actor_id', 'l1-i01-dev-probe-a', true);
  SELECT public.learn_workspace_summary() INTO summary;
  IF summary IS DISTINCT FROM '{"selfPaced":0,"cohort":0,"personalGoals":1}'::jsonb THEN
    RAISE EXCEPTION 'DEV_RDS_ROLLBACK_OWN_GOAL_MISSING';
  END IF;

  PERFORM set_config('learn.actor_id', 'l1-i01-dev-probe-b', true);
  SELECT public.learn_workspace_summary() INTO summary;
  IF summary IS DISTINCT FROM '{"selfPaced":0,"cohort":0,"personalGoals":0}'::jsonb THEN
    RAISE EXCEPTION 'DEV_RDS_ROLLBACK_FOREIGN_GOAL_VISIBLE';
  END IF;

  IF public.learn_security_archive_version() IS DISTINCT FROM baseline + 3 THEN
    RAISE EXCEPTION 'DEV_RDS_ROLLBACK_SECURITY_JOURNAL_MISMATCH';
  END IF;
END
$probe$;

ROLLBACK;
