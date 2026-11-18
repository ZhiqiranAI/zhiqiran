-- Review only. Run separately in each new DB after SET ROLE to its owner.
BEGIN;
DO $$ BEGIN
  IF (current_database(), current_user::text) NOT IN (
       ('zhiqiranxyz_l2_i01_learn', 'w2i01_learn_owner'), ('zhiqiranxyz_l2_i01_tool', 'w2i01_tool_owner'))
     OR NOT EXISTS (SELECT FROM pg_database WHERE datname = current_database() AND datdba = current_user::regrole)
     OR EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace)
     OR EXISTS (SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace)
     OR EXISTS (SELECT FROM pg_extension WHERE extname <> 'plpgsql')
     OR EXISTS (SELECT FROM pg_namespace WHERE nspname NOT IN ('pg_catalog','information_schema','public','pg_toast') AND nspname NOT LIKE 'pg_temp_%' AND nspname NOT LIKE 'pg_toast_temp_%') THEN
    RAISE EXCEPTION 'W2_EXPECT_OWNED_EMPTY_TARGET';
  END IF;
END $$;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE USAGE ON TYPES FROM PUBLIC;
COMMIT;
