-- Review only. Close the temporary migration entrances after the database evidence is saved.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'postgres' OR current_user <> session_user
     OR (SELECT count(*) FROM pg_database WHERE (datname, datdba) IN (
       ('zhiqiranxyz_l2_i01_learn', 'w2i01_learn_owner'::regrole),
       ('zhiqiranxyz_l2_i01_tool', 'w2i01_tool_owner'::regrole))) <> 2 THEN
    RAISE EXCEPTION 'W2_EXPECT_TWO_OWNED_TARGETS';
  END IF;
END $$;
ALTER ROLE w2i01_learn_migrator NOLOGIN;
ALTER ROLE w2i01_tool_migrator NOLOGIN;
SET LOCAL ROLE w2i01_learn_owner;
REVOKE CONNECT ON DATABASE zhiqiranxyz_l2_i01_learn FROM w2i01_learn_migrator;
SET LOCAL ROLE w2i01_tool_owner;
REVOKE CONNECT ON DATABASE zhiqiranxyz_l2_i01_tool FROM w2i01_tool_migrator;
COMMIT;

SELECT datname, usename, pid, state FROM pg_stat_activity
WHERE datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool')
  AND usename IN ('w2i01_learn_migrator','w2i01_tool_migrator') ORDER BY datname, pid;
