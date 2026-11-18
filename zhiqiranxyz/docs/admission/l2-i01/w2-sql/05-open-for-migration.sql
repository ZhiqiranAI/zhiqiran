-- Review only. Requires the saved 04 report and a separately provisioned migrator secret.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'postgres' OR current_user <> session_user
     OR (SELECT count(*) FROM pg_database WHERE NOT datallowconn AND (datname, datdba) IN (
       ('zhiqiranxyz_l2_i01_learn', 'w2i01_learn_owner'::regrole),
       ('zhiqiranxyz_l2_i01_tool', 'w2i01_tool_owner'::regrole))) <> 2 THEN
    RAISE EXCEPTION 'W2_EXPECT_TWO_CLOSED_OWNED_TARGETS';
  END IF;
END $$;
SET LOCAL ROLE w2i01_learn_owner;
ALTER DATABASE zhiqiranxyz_l2_i01_learn ALLOW_CONNECTIONS true;
SET LOCAL ROLE w2i01_tool_owner;
ALTER DATABASE zhiqiranxyz_l2_i01_tool ALLOW_CONNECTIONS true;
COMMIT;
