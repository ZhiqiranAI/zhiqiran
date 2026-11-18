-- Review only. Run in each fenced and verified target as its owner.
-- Grants CONNECT only. Provision and enable exact approved logins separately.
BEGIN;
DO $$ BEGIN
  IF current_database() = 'zhiqiranxyz_l2_i01_learn' AND current_user = 'w2i01_learn_owner'
     AND to_regprocedure('public.learn_online_download_binding(text)') IS NOT NULL
     AND to_regprocedure('public.learn_download_resource(text,text,jsonb)') IS NOT NULL
     AND to_regprocedure('public.learn_classroom_context(text)') IS NULL
     AND has_function_privilege('w2i01_learn_web', 'public.learn_download_resource(text,text,jsonb)', 'EXECUTE') THEN
    GRANT CONNECT ON DATABASE zhiqiranxyz_l2_i01_learn TO
      w2i01_learn_web, w2i01_learn_worker, w2i01_learn_preview, w2i01_learn_conversion, w2i01_learn_collector;
  ELSIF current_database() = 'zhiqiranxyz_l2_i01_tool' AND current_user = 'w2i01_tool_owner'
     AND to_regclass('public.xyz_ai_usage_ledger') IS NOT NULL
     AND (SELECT count(*) FROM pg_policy WHERE polname IN ('w2i01_storage_read','w2i01_asset_read','w2i01_sources_read')
       AND polrelid IN ('public.tool_storage_objects'::regclass, 'public.tool_assets'::regclass, 'public.tool_qa_run_sources'::regclass)) = 3 THEN
    GRANT CONNECT ON DATABASE zhiqiranxyz_l2_i01_tool TO w2i01_tool_web, w2i01_tool_worker;
  ELSE RAISE EXCEPTION 'W2_EXPECT_VERIFIED_TARGET';
  END IF;
END $$;
COMMIT;
