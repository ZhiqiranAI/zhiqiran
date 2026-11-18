-- Review only. Execute separately with ON_ERROR_STOP, never --single-transaction.
DO $$ BEGIN
  IF current_database() <> 'postgres' OR current_user <> session_user
     OR NOT pg_has_role(current_user, 'w2i01_tool_owner', 'SET') THEN
    RAISE EXCEPTION 'W2_EXPECT_INSTANCE_ADMIN_ON_POSTGRES';
  END IF;
END $$;
CREATE DATABASE zhiqiranxyz_l2_i01_tool OWNER w2i01_tool_owner TEMPLATE template0 ALLOW_CONNECTIONS false;
BEGIN;
SET LOCAL ROLE w2i01_tool_owner;
REVOKE ALL ON DATABASE zhiqiranxyz_l2_i01_tool FROM PUBLIC;
GRANT CONNECT ON DATABASE zhiqiranxyz_l2_i01_tool TO w2i01_tool_migrator;
COMMIT;
