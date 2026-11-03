-- Owner-only export projection. No object key or course snapshot leaves SQL.
BEGIN;
CREATE OR REPLACE FUNCTION public.learn_owner_evidence_export(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  f public.learn_attempt_files;
  resource jsonb;
  files jsonb:='[]';
  omitted integer:=0;
  excluded boolean;
  provenance text;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'account' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  a:=public.learn_attempt_owner(p_id);
  IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=a.user_id AND active) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  provenance:=coalesce(a.submission#>>'{assistance,sourceKind}',a.assistance->>'sourceKind','');
  excluded:=provenance NOT IN ('own_work','independent_retest');
  FOR f IN SELECT * FROM public.learn_attempt_files WHERE attempt_id=a.id AND state='ready' ORDER BY id LOOP
    resource:=NULL;
    IF NOT excluded THEN
      BEGIN
        resource:=public.learn_personal_resource(f.id);
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
    END IF;
    IF resource IS NOT NULL AND resource->>'objectKey'=f.object_key
       AND resource->>'sha256'=f.sha256 AND (resource->>'size')::bigint=f.size
       AND (a.state='draft' OR EXISTS(
         SELECT 1 FROM jsonb_array_elements(a.submission->'files') AS frozen
          WHERE frozen->>'id'=f.id AND frozen->>'sha256'=f.sha256 AND (frozen->>'size')::bigint=f.size
       )) THEN
      files:=files||jsonb_build_array(jsonb_build_object(
        'id',f.id,'name',f.name,'size',f.size,'sha256',f.sha256
      ));
    ELSE
      omitted:=omitted+1;
    END IF;
  END LOOP;
  RETURN jsonb_build_object(
    'revision',a.revision,'files',files,'omittedFiles',omitted,'restrictedWork',excluded,
    'allowToolReferences',provenance IN ('own_work','independent_retest','tool_output'),
    'hasCourse',a.enrollment_id IS NOT NULL,
    'record',jsonb_build_object(
      'attemptId',a.id,'state',a.state,'createdAt',a.created_at,'submittedAt',a.submitted_at,
      'sourceKind',provenance,'sourceScope',CASE WHEN a.enrollment_id IS NULL THEN 'personal' ELSE 'course_practice' END,
      'text',CASE WHEN NOT excluded THEN coalesce(a.submission->>'text',a.text_body) END,
      'links',CASE WHEN NOT excluded THEN coalesce(a.submission->'links',a.links) ELSE '[]'::jsonb END,
      'assistance',CASE WHEN NOT excluded THEN coalesce(a.submission->'assistance',a.assistance) END,
      'feedback',(SELECT coalesce(jsonb_agg(jsonb_build_object(
          'method',r.method,'result',r.result,'feedback',r.public_feedback,'createdAt',r.created_at
        ) ORDER BY r.review_seq),'[]')
        FROM public.learn_reviews r WHERE r.attempt_id=a.id)
    )
  );
END $$;
REVOKE ALL ON FUNCTION public.learn_owner_evidence_export(text) FROM PUBLIC;
COMMIT;
