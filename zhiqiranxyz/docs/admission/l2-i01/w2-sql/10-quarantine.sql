-- Review only. Individually authorize quarantine before executing. Stop workloads first.
-- Run on postgres. Preserve all data, roles, object ACL, RLS and migration fences.
BEGIN;
DO $quarantine$
DECLARE target record; name text;
BEGIN
  IF current_database() <> 'postgres' OR current_user <> session_user THEN
    RAISE EXCEPTION 'W2_EXPECT_INSTANCE_ADMIN_ON_POSTGRES';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_database WHERE datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool')) THEN
    RAISE EXCEPTION 'W2_NO_QUARANTINE_TARGET';
  END IF;
  FOR target IN
    SELECT d.datname, kind, d.datdba FROM (VALUES
      ('zhiqiranxyz_l2_i01_learn','learn'), ('zhiqiranxyz_l2_i01_tool','tool')) AS targets(db,kind)
    JOIN pg_database d ON d.datname = targets.db
  LOOP
    IF pg_get_userbyid(target.datdba) <> format('w2i01_%s_owner', target.kind)
       OR NOT pg_has_role(current_user, target.datdba, 'SET') THEN
      RAISE EXCEPTION 'W2_QUARANTINE_OWNER_MISMATCH %', target.datname;
    END IF;
  END LOOP;
  FOREACH name IN ARRAY ARRAY[
    'w2i01_learn_migrator', 'w2i01_tool_migrator', 'w2i01_learn_web', 'w2i01_learn_worker',
    'w2i01_learn_preview', 'w2i01_learn_conversion', 'w2i01_learn_collector', 'w2i01_tool_web', 'w2i01_tool_worker'
  ] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = name) THEN
      EXECUTE format('ALTER ROLE %I NOLOGIN', name);
    END IF;
  END LOOP;
END $quarantine$;

-- This invoker block uses the explicit SET edges checked above, including for a non-superuser.
DO $close$
DECLARE target record;
BEGIN
  FOR target IN
    SELECT datname, pg_get_userbyid(datdba) AS owner FROM pg_database
    WHERE datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool')
  LOOP
    EXECUTE format('SET LOCAL ROLE %I', target.owner);
    EXECUTE format('ALTER DATABASE %I ALLOW_CONNECTIONS false', target.datname);
    SET LOCAL ROLE NONE;
  END LOOP;
END $close$;
COMMIT;

SELECT datname, datallowconn FROM pg_database WHERE datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool');
-- Connection flags and NOLOGIN do not evict existing backends.
SELECT datname, usename, pid, state FROM pg_stat_activity
WHERE datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool') ORDER BY datname, pid;
