-- Review only. Run through the approved instance administrator on postgres.
BEGIN;
DO $roles$
DECLARE name text; pair text[];
BEGIN
  IF current_database() <> 'postgres' OR current_user <> session_user THEN
    RAISE EXCEPTION 'W2_EXPECT_INSTANCE_ADMIN_ON_POSTGRES';
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname LIKE 'w2i01\_%' ESCAPE '\')
     OR EXISTS (SELECT FROM pg_database WHERE datname IN ('zhiqiranxyz_l2_i01_learn', 'zhiqiranxyz_l2_i01_tool')) THEN
    RAISE EXCEPTION 'W2_TARGET_NAME_ALREADY_EXISTS';
  END IF;
  FOREACH name IN ARRAY ARRAY[
    'w2i01_learn_owner', 'w2i01_tool_owner', 'w2i01_learn_migrator', 'w2i01_tool_migrator',
    'w2i01_learn_web_runtime', 'w2i01_learn_worker_runtime', 'w2i01_learn_preview_runtime',
    'w2i01_learn_conversion_runtime', 'w2i01_learn_collector_runtime',
    'w2i01_learn_web', 'w2i01_learn_worker', 'w2i01_learn_preview',
    'w2i01_learn_conversion', 'w2i01_learn_collector', 'w2i01_tool_web', 'w2i01_tool_worker'
  ] LOOP
    EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', name);
  END LOOP;
  FOREACH pair SLICE 1 IN ARRAY ARRAY[
    ['w2i01_learn_owner','w2i01_learn_migrator'], ['w2i01_tool_owner','w2i01_tool_migrator']
  ] LOOP
    EXECUTE format('GRANT %I TO %I WITH INHERIT FALSE, SET TRUE', pair[1], pair[2]);
    IF NOT pg_has_role(current_user, pair[1], 'SET') THEN
      -- CREATE DATABASE requires SET on the requested owner. Review this temporary edge.
      EXECUTE format('GRANT %I TO %I WITH INHERIT FALSE, SET TRUE', pair[1], current_user);
    END IF;
  END LOOP;
  FOREACH name IN ARRAY ARRAY['web','worker','preview','conversion','collector'] LOOP
    EXECUTE format('GRANT %I TO %I WITH INHERIT TRUE, SET FALSE', 'w2i01_learn_' || name || '_runtime', 'w2i01_learn_' || name);
  END LOOP;
END $roles$;
COMMIT;
