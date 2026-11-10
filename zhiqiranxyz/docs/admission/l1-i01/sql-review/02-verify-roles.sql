-- L1-I01 最小权限核对。只读执行，使用 psql 18 -X -f。
-- expected_db / expected_host 必填。管理员先核对全部角色仍为 NOLOGIN。
-- 启用后，用每个服务自己的连接重新运行，传入 expected_role。
\set ON_ERROR_STOP on
\if :{?expected_role}
\else
\set expected_role ''
\endif

BEGIN READ ONLY;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '15s';

SELECT current_database() = :'expected_db'
  AND :'HOST' = :'expected_host'
  AND :'HOST' LIKE 'pgm-uf6hs61s4ln82yw1%.rds.aliyuncs.com'
  AND current_user = session_user
  AND (:'expected_role' = '' OR session_user = :'expected_role')
  AND current_setting('transaction_read_only') = 'on'
  AND EXISTS (SELECT 1 FROM pg_stat_ssl WHERE pid = pg_backend_pid() AND ssl)
  AS session_ok
\gset
\if :session_ok
\else
DO $$ BEGIN RAISE EXCEPTION '目标、TLS 或登录身份与复核条件不符'; END $$;
\endif

-- 允许调用的函数签名取自 039cd733 的 permissions.sql，包含共享归档函数。
WITH expected(role_name, signature) AS (
  VALUES
    ('learn_web_runtime', 'public.learn_account_data(boolean)'),
    ('learn_web_runtime', 'public.learn_assert_actor()'),
    ('learn_web_runtime', 'public.learn_cancel_job(text)'),
    ('learn_web_runtime', 'public.learn_cancel_package(text)'),
    ('learn_web_runtime', 'public.learn_classroom_command(text,jsonb,text)'),
    ('learn_web_runtime', 'public.learn_classroom_context(text)'),
    ('learn_web_runtime', 'public.learn_course_management_index()'),
    ('learn_web_runtime', 'public.learn_current_course_snapshot(text,jsonb)'),
    ('learn_web_runtime', 'public.learn_decide_file_review(text,jsonb)'),
    ('learn_web_runtime', 'public.learn_download_index(text,jsonb)'),
    ('learn_web_runtime', 'public.learn_download_resource(text,text,jsonb)'),
    ('learn_web_runtime', 'public.learn_enqueue_job(text,text,text,jsonb,integer,timestamptz)'),
    ('learn_web_runtime', 'public.learn_enqueue_package(text,text,jsonb,jsonb,integer,timestamptz)'),
    ('learn_web_runtime', 'public.learn_file_review_index(text)'),
    ('learn_web_runtime', 'public.learn_file_review_metadata(text,text)'),
    ('learn_web_runtime', 'public.learn_import_course(jsonb,text,text)'),
    ('learn_web_runtime', 'public.learn_import_course_sources(jsonb,text,text,jsonb,text,text)'),
    ('learn_web_runtime', 'public.learn_invitation(text,boolean)'),
    ('learn_web_runtime', 'public.learn_my_classes()'),
    ('learn_web_runtime', 'public.learn_operations_index()'),
    ('learn_web_runtime', 'public.learn_package_download(text)'),
    ('learn_web_runtime', 'public.learn_package_status(text)'),
    ('learn_web_runtime', 'public.learn_people_command(jsonb,text,text)'),
    ('learn_web_runtime', 'public.learn_people_index()'),
    ('learn_web_runtime', 'public.learn_personal_resource(text)'),
    ('learn_web_runtime', 'public.learn_prepare_file_review(text,jsonb,text,text)'),
    ('learn_web_runtime', 'public.learn_prepare_publish(text,text,text,jsonb,text,text)'),
    ('learn_web_runtime', 'public.learn_preview_publish_candidate(text,text,text)'),
    ('learn_web_runtime', 'public.learn_privacy_command(jsonb)'),
    ('learn_web_runtime', 'public.learn_projection_scope(text,text)'),
    ('learn_web_runtime', 'public.learn_publication_context(text)'),
    ('learn_web_runtime', 'public.learn_publish_subject(text,text,text,text,text,bigint)'),
    ('learn_web_runtime', 'public.learn_read_course_block(text,jsonb)'),
    ('learn_web_runtime', 'public.learn_read_course_draft(text)'),
    ('learn_web_runtime', 'public.learn_read_current_course(text,jsonb)'),
    ('learn_web_runtime', 'public.learn_read_file_review_page(text,text,integer)'),
    ('learn_web_runtime', 'public.learn_record_checkpoint(text,jsonb,text)'),
    ('learn_web_runtime', 'public.learn_record_failure(text,text,text,integer)'),
    ('learn_web_runtime', 'public.learn_record_offline_delivery(text,jsonb,text)'),
    ('learn_web_runtime', 'public.learn_resolve_access(text,text,text,jsonb)'),
    ('learn_web_runtime', 'public.learn_review_publish(text,text,text,text,text,boolean,text)'),
    ('learn_web_runtime', 'public.learn_security_archive_state()'),
    ('learn_web_runtime', 'public.learn_security_archive_version()'),
    ('learn_web_runtime', 'public.learn_session_materials(jsonb)'),
    ('learn_web_runtime', 'public.learn_support_command(jsonb,text)'),
    ('learn_web_runtime', 'public.learn_workspace_summary()'),
    ('learn_worker_runtime', 'public.learn_claim_job(text,integer)'),
    ('learn_worker_runtime', 'public.learn_claim_package(text,integer)'),
    ('learn_worker_runtime', 'public.learn_complete_job(text,text,bigint,text)'),
    ('learn_worker_runtime', 'public.learn_complete_package(text,text,bigint,text,text,bigint)'),
    ('learn_worker_runtime', 'public.learn_fail_package(text,text,bigint)'),
    ('learn_worker_runtime', 'public.learn_package_input(text,text,bigint)'),
    ('learn_worker_runtime', 'public.learn_read_job_input(text,text,bigint)'),
    ('learn_worker_runtime', 'public.learn_reserve_package_output(text,text,bigint)'),
    ('learn_worker_runtime', 'public.learn_security_archive_state()'),
    ('learn_worker_runtime', 'public.learn_security_archive_version()'),
    ('learn_preview_runtime', 'public.learn_fail_file_review(text)'),
    ('learn_preview_runtime', 'public.learn_file_review_input(text)'),
    ('learn_preview_runtime', 'public.learn_register_file_review(text,text,jsonb,text)'),
    ('learn_preview_runtime', 'public.learn_security_archive_state()'),
    ('learn_preview_runtime', 'public.learn_security_archive_version()'),
    ('learn_conversion_runtime', 'public.learn_claim_file_conversion(text,integer)'),
    ('learn_conversion_runtime', 'public.learn_fail_file_conversion(text,text,bigint)'),
    ('learn_conversion_runtime', 'public.learn_finish_file_conversion(text,text,bigint,text,jsonb,text)'),
    ('learn_conversion_runtime', 'public.learn_read_file_conversion(text,text,bigint)'),
    ('learn_conversion_runtime', 'public.learn_security_archive_state()'),
    ('learn_conversion_runtime', 'public.learn_security_archive_version()'),
    ('learn_collector_runtime', 'public.learn_finish_object_collection(text,text)'),
    ('learn_collector_runtime', 'public.learn_next_collection()'),
    ('learn_collector_runtime', 'public.learn_prepare_object_collection(text,text)'),
    ('learn_collector_runtime', 'public.learn_security_archive_state()'),
    ('learn_collector_runtime', 'public.learn_security_archive_version()'),
    ('learn_document_runtime', 'public.learn_document_input(text)'),
    ('learn_document_runtime', 'public.learn_fail_document(text)'),
    ('learn_document_runtime', 'public.learn_finish_document(text,text,bigint,text)'),
    ('learn_document_runtime', 'public.learn_prepare_document(jsonb,text)'),
    ('learn_document_runtime', 'public.learn_security_archive_state()'),
    ('learn_document_runtime', 'public.learn_security_archive_version()'),
    ('learn_identity_runtime', 'public.learn_identity_event(text,bigint,text)'),
    ('learn_identity_runtime', 'public.learn_recovery_confirm_actor(text)'),
    ('learn_identity_runtime', 'public.learn_security_archive_state()'),
    ('learn_identity_runtime', 'public.learn_security_archive_version()'),
    ('learn_recovery_runtime', 'public.learn_claim_maintenance(text,timestamptz)'),
    ('learn_recovery_runtime', 'public.learn_finish_maintenance(jsonb,text,boolean,timestamptz)'),
    ('learn_recovery_runtime', 'public.learn_personal_purge_finish(text)'),
    ('learn_recovery_runtime', 'public.learn_personal_purge_pending()'),
    ('learn_recovery_runtime', 'public.learn_recovery_checkpoint()'),
    ('learn_recovery_runtime', 'public.learn_recovery_lock()'),
    ('learn_recovery_runtime', 'public.learn_recovery_open(text)'),
    ('learn_recovery_runtime', 'public.learn_recovery_replay(jsonb)'),
    ('learn_recovery_runtime', 'public.learn_retention_run(timestamptz)'),
    ('learn_recovery_runtime', 'public.learn_security_archive_state()'),
    ('learn_recovery_runtime', 'public.learn_security_archive_version()')
), checked_roles AS (
  SELECT DISTINCT e.role_name, r.oid, r.rolcanlogin, r.rolsuper, r.rolcreatedb,
         r.rolcreaterole, r.rolreplication, r.rolbypassrls, r.rolinherit
  FROM expected e LEFT JOIN pg_roles r ON r.rolname = e.role_name
  WHERE :'expected_role' = '' OR e.role_name = :'expected_role'
), learn_routines AS (
  SELECT p.oid, p.proowner, p.proacl
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND left(p.proname, 6) = 'learn_'
), learn_relations AS (
  SELECT c.oid, c.relowner, c.relkind
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND left(c.relname, 6) = 'learn_'
    AND c.relkind IN ('r','p','f','v','m','S')
), expected_oids AS (
  SELECT role_name, signature, to_regprocedure(signature)::oid AS oid FROM expected
), checks AS (
  SELECT r.role_name, r.oid IS NOT NULL AS role_exists, r.rolcanlogin AS login_enabled,
    NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication
      OR r.rolbypassrls OR r.rolinherit) AS role_attributes_ok,
    NOT EXISTS (SELECT 1 FROM pg_roles m WHERE m.oid <> r.oid
      AND pg_has_role(r.oid, m.oid, 'MEMBER')) AS no_role_memberships,
    NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datname = current_database()
      AND d.datdba = r.oid)
      AND NOT EXISTS (SELECT 1 FROM pg_namespace n WHERE n.nspowner = r.oid)
      AND NOT EXISTS (SELECT 1 FROM learn_relations t WHERE t.relowner = r.oid)
      AND NOT EXISTS (SELECT 1 FROM learn_routines f WHERE f.proowner = r.oid)
      AS no_ownership,
    has_database_privilege(r.oid, current_database(), 'CONNECT')
      AND NOT has_database_privilege(r.oid, current_database(),
        'CREATE,TEMPORARY,CONNECT WITH GRANT OPTION')
      AND has_schema_privilege(r.oid, 'public', 'USAGE')
      AND NOT has_schema_privilege(r.oid, 'public', 'USAGE WITH GRANT OPTION')
      AND NOT EXISTS (SELECT 1 FROM pg_namespace n
        WHERE left(n.nspname, 3) <> 'pg_' AND n.nspname <> 'information_schema'
          AND has_schema_privilege(r.oid, n.oid, 'CREATE')) AS database_schema_ok,
    ARRAY(SELECT t.oid::regclass::text FROM learn_relations t
      WHERE CASE WHEN t.relkind = 'S'
        THEN has_sequence_privilege(r.oid,t.oid,'SELECT,UPDATE,USAGE')
        ELSE has_table_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
          OR has_any_column_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES')
      END ORDER BY 1) AS direct_data_grants,
    ARRAY(SELECT x.signature FROM expected_oids x WHERE x.role_name = r.role_name
      AND (x.oid IS NULL OR NOT has_function_privilege(r.oid,x.oid,'EXECUTE'))
      ORDER BY 1) AS missing_exec,
    ARRAY(SELECT f.oid::regprocedure::text FROM learn_routines f
      WHERE has_function_privilege(r.oid,f.oid,'EXECUTE')
        AND NOT EXISTS (SELECT 1 FROM expected_oids x WHERE x.role_name = r.role_name AND x.oid = f.oid)
      ORDER BY 1) AS unexpected_exec,
    ARRAY(SELECT f.oid::regprocedure::text FROM learn_routines f
      WHERE has_function_privilege(r.oid,f.oid,'EXECUTE WITH GRANT OPTION')
      ORDER BY 1) AS executable_grant_options,
    ARRAY(SELECT f.oid::regprocedure::text FROM learn_routines f
      WHERE EXISTS (SELECT 1 FROM aclexplode(coalesce(f.proacl,acldefault('f',f.proowner))) a
        WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE')
      ORDER BY 1) AS public_exec
  FROM checked_roles r
), results AS (
  SELECT *, coalesce(role_exists AND role_attributes_ok AND no_role_memberships
    AND no_ownership AND database_schema_ok
    AND login_enabled = (:'expected_role' <> '')
    AND cardinality(direct_data_grants) = 0
    AND cardinality(missing_exec) = 0 AND cardinality(unexpected_exec) = 0
    AND cardinality(executable_grant_options) = 0 AND cardinality(public_exec) = 0, false) AS pass
  FROM checks
)
SELECT (count(*) = CASE WHEN :'expected_role' = '' THEN 8 ELSE 1 END
    AND coalesce(bool_and(pass),false)) AS all_roles_ok,
  coalesce(jsonb_agg(to_jsonb(results) ORDER BY role_name),'[]'::jsonb) AS role_results
FROM results
\gset
\echo :role_results
\if :all_roles_ok
\else
DO $$ BEGIN RAISE EXCEPTION '运行角色或实际权限与批准范围不符'; END $$;
\endif
ROLLBACK;
