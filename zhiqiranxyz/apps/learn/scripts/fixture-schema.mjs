// Local fixture compatibility guard. Never clears or upgrades a populated store.
export async function assertClassroomFixtureSchema(pg) {
  const result = await pg.query(`SELECT
   EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='learn_access_bindings' AND column_name='stage_key')
   AND EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=CASE WHEN to_regprocedure('public.learn_resolve_access_pre_graph(text,text,text,jsonb)')IS NOT NULL THEN 'learn_resolve_access_pre_graph' ELSE 'learn_resolve_access_base' END AND p.prosrc LIKE '%learn_delivery_binding_allowed%' AND p.prosrc LIKE '%learn_file_approval_current%' AND p.prosrc LIKE '%learn_course_object_owned%' AND p.prosrc LIKE '%projection%')
   AND (to_regprocedure('public.learn_resolve_access_pre_graph(text,text,text,jsonb)')IS NULL OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'AND p.proname=CASE WHEN to_regprocedure('public.learn_first_batch_context(text,jsonb)') IS NULL
      THEN 'learn_resolve_access_base' ELSE 'learn_resolve_access_base_pre_batch' END
      AND p.prosrc LIKE '%learn_prerequisite_allowed%'AND p.prosrc LIKE '%learn_resolve_access_pre_graph%'))
   AND (to_regprocedure('public.learn_first_batch_context(text,jsonb)') IS NULL OR EXISTS(
      SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.learn_resolve_access_base(text,text,text,jsonb)')
      AND prosrc LIKE '%learn_first_batch_context%' AND prosrc LIKE '%learn_resolve_access_base_pre_batch%'))
   AND to_regprocedure('public.learn_make_publish_binding(text,text,text,text,boolean,text,text,text,text,text)') IS NOT NULL
   AND to_regprocedure('public.learn_make_publish_binding(text,text,text,text,boolean,text,text,text,text)') IS NULL AS ready`);
  if (result.rows[0]?.ready !== true)
    throw new Error(
      "FIXTURE_SCHEMA_OUTDATED: preserve this directory; select a new LEARN_FIXTURE_DIRECTORY for the current empty-L1 schema",
    );
}
