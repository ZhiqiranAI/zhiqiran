-- Review only. After each unit's grants, execute as its owner and save both results.
BEGIN READ ONLY;
DO $checks$
DECLARE role_name text; roles text[];
BEGIN
  IF current_database() = 'zhiqiranxyz_l2_i01_learn' AND current_user = 'w2i01_learn_owner' THEN
    roles := ARRAY['w2i01_learn_web','w2i01_learn_worker','w2i01_learn_preview','w2i01_learn_conversion','w2i01_learn_collector'];
    IF to_regprocedure('public.learn_online_download_binding(text)') IS NULL
       OR NOT has_function_privilege('w2i01_learn_web', 'public.learn_download_resource(text,text,jsonb)', 'EXECUTE')
       OR NOT has_function_privilege('w2i01_learn_web', 'public.learn_decide_file_review(text,jsonb)', 'EXECUTE')
       OR has_function_privilege('w2i01_learn_preview', 'public.learn_download_resource(text,text,jsonb)', 'EXECUTE')
       OR EXISTS (SELECT FROM pg_roles WHERE rolname = 'learn_document_runtime' AND (
         has_function_privilege(oid, 'public.learn_security_archive_state()', 'EXECUTE')
         OR has_function_privilege(oid, 'public.learn_security_archive_version()', 'EXECUTE')))
       OR EXISTS (SELECT FROM public.learn_enrollments WHERE mode = 'offline_cohort' AND active)
       OR EXISTS (SELECT FROM public.learn_package_jobs WHERE state IN ('queued','running','succeeded') OR lease_until IS NOT NULL)
       OR EXISTS (SELECT FROM public.learn_download_targets t
         JOIN public.learn_access_bindings b ON b.id = t.binding_id
         LEFT JOIN public.learn_download_approvals a ON a.target_id = t.id
         WHERE (t.active OR a.approved) AND (b.delivery_mode IS DISTINCT FROM 'self_paced_online' OR b.audience <> 'learner'))
       OR EXISTS (
         SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN (
           'learn_people_command','learn_people_index','learn_invitation','learn_my_classes','learn_classroom_context',
           'learn_classroom_command','learn_session_materials','learn_record_offline_delivery','learn_record_checkpoint',
           'learn_projection_scope','learn_import_course_sources','learn_prepare_document','learn_document_input',
           'learn_finish_document','learn_fail_document','learn_enqueue_package','learn_cancel_package',
           'learn_package_status','learn_package_download','learn_claim_package','learn_package_input',
           'learn_complete_package','learn_fail_package','learn_reserve_package_output'))
      THEN RAISE EXCEPTION 'W2_LEARN_FENCE_OR_ONLINE_ACL_MISMATCH'; END IF;
  ELSIF current_database() = 'zhiqiranxyz_l2_i01_tool' AND current_user = 'w2i01_tool_owner' THEN
    roles := ARRAY['w2i01_tool_web','w2i01_tool_worker'];
    IF to_regclass('public.xyz_ai_usage_ledger') IS NULL
       OR (SELECT count(*) FROM pg_class WHERE relrowsecurity AND oid IN (
         'public.tool_assets'::regclass,'public.tool_storage_objects'::regclass,'public.tool_qa_run_sources'::regclass)) <> 3
       OR (SELECT count(*) FROM pg_policy WHERE polname LIKE 'w2i01\_%' ESCAPE '\') <> 11
       OR NOT has_column_privilege('w2i01_tool_worker','public.tool_storage_objects','body','SELECT')
       OR has_table_privilege('w2i01_tool_worker','public.tool_storage_objects','INSERT,UPDATE,DELETE,TRUNCATE')
       OR NOT has_column_privilege('w2i01_tool_worker','public.tool_qa_run_sources','sha256','SELECT')
       OR has_table_privilege('w2i01_tool_worker','public.tool_qa_run_sources','INSERT')
       OR has_any_column_privilege('w2i01_tool_web','public.xyz_ai_policies','UPDATE')
       OR NOT has_table_privilege('w2i01_tool_web','public.tool_storage_objects','SELECT')
       OR NOT has_table_privilege('w2i01_tool_web','public.tool_storage_objects','INSERT')
       OR NOT has_table_privilege('w2i01_tool_worker','public.xyz_ai_usage_ledger','INSERT')
      THEN RAISE EXCEPTION 'W2_TOOL_ROLE_OR_POLICY_MISMATCH'; END IF;
  ELSE RAISE EXCEPTION 'W2_EXPECT_OWNED_TARGET'; END IF;

  FOREACH role_name IN ARRAY roles LOOP
    IF has_database_privilege(role_name, current_database(), 'CREATE,TEMPORARY')
       OR has_schema_privilege(role_name, 'public', 'CREATE')
       OR EXISTS (SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proowner = role_name::regrole)
       OR EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relowner = role_name::regrole)
       OR (current_database() = 'zhiqiranxyz_l2_i01_learn' AND EXISTS (
         SELECT FROM pg_class c WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p','v','m','f')
         AND (has_table_privilege(role_name,c.oid,'INSERT,SELECT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_any_column_privilege(role_name,c.oid,'INSERT,SELECT,UPDATE,REFERENCES')))) THEN
      RAISE EXCEPTION 'W2_RUNTIME_HAS_EXTRA_PRIVILEGE %', role_name;
    END IF;
  END LOOP;
  IF EXISTS (SELECT FROM pg_proc p, LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
      WHERE p.pronamespace = 'public'::regnamespace AND a.grantee = 0)
     OR EXISTS (SELECT FROM pg_class c, LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
      WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p','v','m','f') AND a.grantee = 0) THEN
    RAISE EXCEPTION 'W2_PUBLIC_PRIVILEGE_ON_BUSINESS_OBJECT';
  END IF;
END $checks$;
SELECT current_database() AS database, current_user AS verified_by,
  count(*) FILTER (WHERE relkind='r') AS tables,
  count(*) FILTER (WHERE relkind='r' AND relrowsecurity) AS rls_tables,
  array_agg(relname ORDER BY relname) FILTER (WHERE relkind='r' AND NOT relrowsecurity) AS tables_without_rls
FROM pg_class WHERE relnamespace = 'public'::regnamespace;
COMMIT;
