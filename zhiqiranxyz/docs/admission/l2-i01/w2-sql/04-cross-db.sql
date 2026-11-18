-- Review only. Read-only preflight after CREATE and repeat before any runtime LOGIN.
BEGIN READ ONLY;
DO $isolation$
DECLARE conflict record;
BEGIN
  IF current_database() <> 'postgres' OR current_user <> session_user
     OR (SELECT count(*) FROM pg_database WHERE (datname, datdba) IN (
       ('zhiqiranxyz_l2_i01_learn', 'w2i01_learn_owner'::regrole),
       ('zhiqiranxyz_l2_i01_tool', 'w2i01_tool_owner'::regrole))) <> 2 THEN
    RAISE EXCEPTION 'W2_EXPECT_TWO_OWNED_TARGETS';
  END IF;

  IF EXISTS (
    SELECT FROM pg_roles r
    WHERE r.rolname LIKE 'w2i01\_%' ESCAPE '\'
      AND (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls
           OR EXISTS (SELECT FROM pg_roles ext WHERE ext.rolname NOT LIKE 'w2i01\_%' ESCAPE '\'
                      AND pg_has_role(r.oid, ext.oid, 'MEMBER')))
  ) THEN RAISE EXCEPTION 'W2_UNEXPECTED_ROLE_ATTRIBUTES_OR_MEMBERSHIP'; END IF;

  IF EXISTS (
    SELECT FROM pg_auth_members a JOIN pg_roles member ON a.member = member.oid JOIN pg_roles parent ON a.roleid = parent.oid
    WHERE member.rolname LIKE 'w2i01\_%' ESCAPE '\'
      AND NOT (
        NOT a.admin_option AND ((a.set_option AND NOT a.inherit_option AND (member.rolname, parent.rolname) IN (
          ('w2i01_learn_migrator','w2i01_learn_owner'), ('w2i01_tool_migrator','w2i01_tool_owner')))
        OR (a.inherit_option AND NOT a.set_option AND parent.rolname = member.rolname || '_runtime'
          AND member.rolname IN ('w2i01_learn_web','w2i01_learn_worker','w2i01_learn_preview','w2i01_learn_conversion','w2i01_learn_collector'))))
  ) THEN RAISE EXCEPTION 'W2_UNEXPECTED_SCOPED_ROLE_EDGE'; END IF;

  -- Includes the maintenance DB, excludes PostgreSQL templates. Never repairs existing ACL.
  FOR conflict IN
    SELECT r.rolname, d.datname FROM pg_roles r CROSS JOIN pg_database d
    WHERE r.rolname LIKE 'w2i01\_%' ESCAPE '\' AND NOT d.datistemplate
      AND (d.datallowconn OR d.datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool'))
      AND NOT (r.rolname LIKE 'w2i01\_learn\_%' ESCAPE '\' AND d.datname = 'zhiqiranxyz_l2_i01_learn')
      AND NOT (r.rolname LIKE 'w2i01\_tool\_%' ESCAPE '\' AND d.datname = 'zhiqiranxyz_l2_i01_tool')
      AND has_database_privilege(r.oid, d.oid, 'CONNECT')
  LOOP
    RAISE EXCEPTION 'W2_CROSS_DB_CONNECT % -> %', conflict.rolname, conflict.datname;
  END LOOP;

  IF EXISTS (
    SELECT FROM pg_database d, LATERAL aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
    WHERE d.datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool') AND a.grantee = 0
  ) OR EXISTS (
    SELECT FROM pg_roles r CROSS JOIN pg_database d
    WHERE d.datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool')
      AND r.rolcanlogin AND NOT r.rolsuper AND r.rolname <> session_user
      AND r.rolname NOT LIKE 'w2i01\_%' ESCAPE '\'
      AND (has_database_privilege(r.oid, d.oid, 'CONNECT')
        OR EXISTS (SELECT FROM pg_roles target_role WHERE target_role.rolname LIKE 'w2i01\_%' ESCAPE '\'
                   AND pg_has_role(r.oid, target_role.oid, 'MEMBER')))
  ) THEN RAISE EXCEPTION 'W2_EXISTING_IDENTITY_CAN_REACH_NEW_TARGET'; END IF;
END $isolation$;
SELECT datname, datallowconn, pg_get_userbyid(datdba) AS owner FROM pg_database
WHERE datname IN ('zhiqiranxyz_l2_i01_learn','zhiqiranxyz_l2_i01_tool') ORDER BY datname;
COMMIT;
