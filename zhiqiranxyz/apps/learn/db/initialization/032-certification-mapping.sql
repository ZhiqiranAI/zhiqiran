BEGIN;
CREATE OR REPLACE FUNCTION public.learn_certification_inventory(p_subject text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  inventory jsonb;
BEGIN
  inventory := public.learn_prerequisite_admin(p_subject);
  RETURN inventory || jsonb_build_object(
    'offerings', (SELECT coalesce(jsonb_agg(
      CASE WHEN g.state='validated' AND g.source_digest IS DISTINCT FROM inventory->>'sourceDigest'
        THEN o || '{"state":"stale"}'::jsonb ELSE o END ORDER BY o->>'id'),'[]')
      FROM jsonb_array_elements(inventory->'offerings') o
      LEFT JOIN public.learn_prerequisite_graphs g ON g.subject_id=p_subject AND g.offering_id=o->>'id'),
    'steps', (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'lessonId',m.lesson_id,'stepId',s->>'id','blockId',s->>'blockId'
    ) ORDER BY m.lesson_id,s->>'id'),'[]')
    FROM public.learn_study_maps m CROSS JOIN LATERAL jsonb_array_elements(m.manifest->'steps') s
    WHERE m.subject_id=p_subject AND m.state='validated'
      AND m.source_digest=public.learn_study_source(p_subject,m.lesson_id,m.manifest)->>'sourceDigest')
  );
END $$;
REVOKE ALL ON FUNCTION public.learn_certification_inventory(text) FROM PUBLIC;
COMMIT;
