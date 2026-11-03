BEGIN;
CREATE OR REPLACE FUNCTION public.learn_practice_report(p_subject text,p_context jsonb,p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  session public.learn_practice_sessions;
  actor text := current_setting('learn.actor_id',true);
  access jsonb;
  actual_count integer;
  last_answer timestamptz;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  access := public.learn_prerequisite_view(p_subject,p_context);
  SELECT * INTO session FROM public.learn_practice_sessions
    WHERE id=p_id AND subject_id=p_subject AND owner_id=actor AND enrollment_id=p_context->>'enrollmentId'
      AND access_generation=public.learn_qa_generation(p_context->>'enrollmentId',p_subject);
  IF NOT FOUND OR access->>'status' IS DISTINCT FROM 'ready' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(session.refs) ref
    LEFT JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=ref->>'id'
      AND q.revision=(ref->>'revision')::bigint
    LEFT JOIN public.learn_question_retirements t USING(subject_id,id,revision)
    WHERE q.body->>'pool' IS DISTINCT FROM 'practice' OR t.id IS NOT NULL
  ) THEN RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505'; END IF;
  SELECT count(*),max(answered_at) INTO actual_count,last_answer FROM public.learn_practice_answers
    WHERE session_id=session.id;
  RETURN jsonb_build_object(
    'mode',session.mode,'answered',actual_count,'total',jsonb_array_length(session.refs),
    'elapsedSeconds',coalesce(greatest(0,floor(extract(epoch FROM last_answer-session.created_at))),0),
    'first',NOT EXISTS (
      SELECT 1 FROM public.learn_practice_sessions s WHERE s.owner_id=actor AND s.subject_id=p_subject
        AND (s.created_at,s.id)<(session.created_at,session.id)
        AND (s.mode,s.target) IS NOT DISTINCT FROM (session.mode,session.target)
    ),
    'lessons',access->'lessons',
    'items',(SELECT coalesce(jsonb_agg(jsonb_build_object(
      'pointId',q.body->>'pointId','answered',a.position IS NOT NULL,
      'correct',CASE WHEN session.mode<>'diagnostic' OR actual_count=jsonb_array_length(session.refs)
        THEN a.correct END,
      'seen',EXISTS (
        SELECT 1 FROM public.learn_practice_sessions s
        WHERE s.owner_id=actor AND s.subject_id=p_subject
          AND (s.created_at,s.id)<(session.created_at,session.id)
          AND EXISTS (SELECT 1 FROM jsonb_array_elements(s.refs) prior WHERE prior->>'id'=q.id)
      )
    ) ORDER BY ref.n),'[]')
    FROM jsonb_array_elements(session.refs) WITH ORDINALITY ref(value,n)
    JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=ref.value->>'id'
      AND q.revision=(ref.value->>'revision')::bigint
    LEFT JOIN public.learn_practice_answers a ON a.session_id=session.id AND a.position=ref.n)
  );
END $$;
REVOKE ALL ON FUNCTION public.learn_practice_report(text,jsonb,uuid) FROM PUBLIC;
COMMIT;
