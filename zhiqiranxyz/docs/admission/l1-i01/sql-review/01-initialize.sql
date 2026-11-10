-- L1 开发用单账号初始化入口。使用 render-owner-init.py 生成完整 SQL。
-- 执行器以 verify-full 连接已登记的目标，并注入获批回执、时窗和连接目标。
BEGIN ISOLATION LEVEL REPEATABLE READ READ WRITE;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

DO $preflight$
BEGIN
  IF nullif(btrim(current_setting('l1_i01.approval_ref', true)), '') IS NULL
    OR (clock_timestamp() >= nullif(current_setting('l1_i01.approved_from', true), '')::timestamptz
    AND clock_timestamp() < nullif(current_setting('l1_i01.approved_until', true), '')::timestamptz) IS NOT TRUE
  THEN
    RAISE EXCEPTION '缺少批准回执或未处于批准时窗';
  END IF;

  IF session_user <> 'zhiqiranxyztest' OR current_user <> session_user
    OR NOT EXISTS (
      SELECT 1 FROM pg_database WHERE datname = current_database()
        AND pg_get_userbyid(datdba) = session_user
    )
    OR encode(sha256(convert_to(concat_ws(E'\n',
      current_setting('l1_i01.target_host', true),
      current_setting('l1_i01.target_port', true),
      current_database()), 'UTF8')), 'hex')
      <> 'd456188d38bd209ed7ba2bb1fd1f55ce38ea98f4006d0a58e969540d0058a8f4'
    OR current_setting('server_version_num')::int / 10000 <> 18
    OR pg_is_in_recovery()
    OR NOT EXISTS (SELECT 1 FROM pg_stat_ssl WHERE pid = pg_backend_pid() AND ssl)
    OR NOT has_schema_privilege(current_user, 'public', 'USAGE')
    OR NOT has_schema_privilege(current_user, 'public', 'CREATE')
  THEN
    RAISE EXCEPTION '目标库、登录身份、版本、TLS 或 schema 权限与复核条件不符';
  END IF;

  IF NOT pg_try_advisory_xact_lock(10901, 1) THEN
    RAISE EXCEPTION '该库已有初始化事务，请核对状态';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE left(n.nspname, 3) <> 'pg_' AND n.nspname <> 'information_schema'
      AND c.relkind IN ('r','p','f','v','m','S')
      AND NOT EXISTS (SELECT 1 FROM pg_depend x
        WHERE x.classid = 'pg_catalog.pg_class'::regclass AND x.objid = c.oid AND x.deptype = 'e')
  ) OR EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE left(n.nspname, 3) <> 'pg_' AND n.nspname <> 'information_schema'
      AND NOT EXISTS (SELECT 1 FROM pg_depend x
        WHERE x.classid = 'pg_catalog.pg_proc'::regclass AND x.objid = p.oid AND x.deptype = 'e')
  ) OR EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname IN (
      'learn_web_runtime','learn_worker_runtime','learn_preview_runtime','learn_conversion_runtime',
      'learn_collector_runtime','learn_document_runtime','learn_identity_runtime','learn_recovery_runtime'
    )
  ) THEN
    RAISE EXCEPTION '目标库非空或运行角色名已占用，请复核实际状态';
  END IF;
END
$preflight$;

-- @PINNED_LEARN_DDL@

DO $review$
DECLARE
  routine record;
BEGIN
  IF to_regclass('public.learn_subjects') IS NULL
    OR to_regclass('public.learn_security_cursor') IS NULL
    OR to_regprocedure('public.learn_security_archive_version()') IS NULL
  THEN
    RAISE EXCEPTION 'Learn 初始化对象缺失，请检查完整 SQL';
  END IF;

  FOR routine IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND left(p.proname, 6) = 'learn_'
      AND p.proowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
      AND NOT EXISTS (SELECT 1 FROM pg_depend x
        WHERE x.classid = 'pg_catalog.pg_proc'::regclass AND x.objid = p.oid AND x.deptype = 'e')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', routine.signature);
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(c.relacl) a
    WHERE n.nspname = 'public' AND left(c.relname, 6) = 'learn_'
      AND a.grantee <> c.relowner
  ) OR EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public' AND left(p.proname, 6) = 'learn_'
      AND a.grantee <> p.proowner
  ) THEN
    RAISE EXCEPTION '新建 Learn 对象存在额外授权，请复核默认权限';
  END IF;

  IF clock_timestamp() >= current_setting('l1_i01.approved_until')::timestamptz THEN
    RAISE EXCEPTION '执行已超出批准时窗';
  END IF;
END
$review$;

COMMIT;
