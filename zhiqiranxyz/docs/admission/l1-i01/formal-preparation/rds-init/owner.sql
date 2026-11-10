DO $empty$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_database WHERE datname=current_database()
      AND pg_get_userbyid(datdba)=session_user AND datacl IS NULL)
     OR NOT has_schema_privilege(current_user,'public','USAGE')
     OR NOT has_schema_privilege(current_user,'public','CREATE')
     OR EXISTS (SELECT FROM pg_stat_activity WHERE datname=current_database()
       AND pid<>pg_backend_pid() AND backend_type='client backend')
  THEN RAISE EXCEPTION 'Formal owner, database ACL, schema, or exclusive-session condition changed'; END IF;

  IF EXISTS (SELECT FROM pg_namespace WHERE nspname NOT IN ('public','information_schema')
      AND left(nspname,3)<>'pg_')
     OR EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND NOT EXISTS (SELECT FROM pg_depend d
          WHERE d.classid='pg_class'::regclass AND d.objid=c.oid AND d.deptype='e'))
     OR EXISTS (SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        WHERE n.nspname='public' AND NOT EXISTS (SELECT FROM pg_depend d
          WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e'))
     OR EXISTS (SELECT FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
        WHERE n.nspname='public' AND t.typrelid=0 AND t.typtype IN ('b','d','e','r','m')
          AND t.typelem=0 AND NOT EXISTS (SELECT FROM pg_depend d
            WHERE d.classid='pg_type'::regclass AND d.objid=t.oid AND d.deptype='e'))
  THEN RAISE EXCEPTION 'Non-extension objects or additional schemas exist; review before initializing'; END IF;
END
$empty$;

-- @CHECK_ROLE_ATTRIBUTES_AND_MEMBERSHIPS@

REVOKE CONNECT, TEMPORARY ON DATABASE zhiqiranxyz FROM PUBLIC;
DO $cross_database$
DECLARE dev oid := 'zhiqiranxyztest'::regrole;
BEGIN
  IF EXISTS (SELECT FROM pg_roles r WHERE (r.oid=dev OR pg_has_role(dev,r.oid,'SET'))
      AND has_database_privilege(r.oid,current_database(),'CONNECT'))
  THEN RAISE EXCEPTION 'Development account retains a catalog CONNECT path to the formal database'; END IF;
END
$cross_database$;

SET LOCAL search_path = pg_catalog, public;
-- @PINNED_DDL@
SET LOCAL search_path = pg_catalog;

DO $revoke_public$
DECLARE routine regprocedure;
BEGIN
  FOR routine IN SELECT p.oid::regprocedure FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND left(p.proname,6)='learn_'
      AND p.proowner=(SELECT oid FROM pg_roles WHERE rolname=current_user)
      AND NOT EXISTS (SELECT FROM pg_depend d
        WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC',routine);
  END LOOP;
END
$revoke_public$;

-- @PINNED_GRANTS@
-- @VERIFY_ACL@
