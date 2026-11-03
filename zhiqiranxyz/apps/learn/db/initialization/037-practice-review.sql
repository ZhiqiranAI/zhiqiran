BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_practice_marks (
  owner_id text NOT NULL,
  enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id) ON DELETE CASCADE,
  generation text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('question','lesson','self')),
  target text NOT NULL,
  source_id uuid,
  position integer,
  PRIMARY KEY (owner_id,enrollment_id,generation,kind,target)
);
ALTER TABLE public.learn_practice_marks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_practice_marks FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_practice_review(
  p_subject text,p_context jsonb,p_command jsonb,p_points jsonb,p_spec text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := current_setting('learn.actor_id',true);
  enrollment text := p_context->>'enrollmentId';
  action text := p_command->>'action';
  mark_kind text := p_command->>'kind';
  v_target text := p_command->>'target';
  scope_generation text;
  access jsonb;
  point text;
  result jsonb;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF action IS NOT NULL THEN
    PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR SHARE;
    PERFORM 1 FROM public.learn_accounts WHERE user_id=actor FOR UPDATE;
    PERFORM 1 FROM public.learn_enrollments WHERE id=enrollment AND user_id=actor FOR UPDATE;
  END IF;
  access := public.learn_prerequisite_view(p_subject,p_context);
  scope_generation := public.learn_qa_generation(enrollment,p_subject);
  IF access->>'status' IS DISTINCT FROM 'ready' OR scope_generation IS NULL THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;

  IF action IN ('drill','mark') AND (action='drill' OR mark_kind='question') THEN
    SELECT q.body->>'pointId',q.id INTO point,v_target
    FROM public.learn_practice_sessions s JOIN public.learn_practice_answers a ON a.session_id=s.id
    JOIN public.learn_question_revisions q ON q.subject_id=s.subject_id
      AND q.id=s.refs->(a.position-1)->>'id'
      AND q.revision=(s.refs->(a.position-1)->>'revision')::bigint
    WHERE s.id=(p_command->>'sourceId')::uuid AND a.position=(p_command->>'position')::integer
      AND s.owner_id=actor AND s.enrollment_id=enrollment AND s.subject_id=p_subject
      AND s.access_generation=scope_generation AND q.body->>'pool'='practice'
      AND (action<>'drill' OR NOT a.correct)
      AND (s.mode<>'diagnostic' OR jsonb_array_length(s.refs)=
        (SELECT count(*) FROM public.learn_practice_answers x WHERE x.session_id=s.id))
      AND NOT EXISTS (SELECT 1 FROM public.learn_question_retirements t
        WHERE (t.subject_id,t.id,t.revision)=(q.subject_id,q.id,q.revision));
    IF NOT FOUND OR NOT (p_points ? point) THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
  END IF;

  IF action='drill' THEN
    -- Keep the original attempt. The existing session writer owns deduplication and grading.
    result := public.learn_practice_session(p_subject,p_context,(p_command->>'sessionId')::uuid,
      jsonb_build_object('action','start','mode','focused','target',point),jsonb_build_array(point),p_spec);
    RETURN result;
  ELSIF action='mark' THEN
    IF mark_kind='lesson' AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(access->'lessons') l
      WHERE l->>'lessonId'=v_target AND l->>'allowed'='true')
      OR mark_kind='self' AND NOT (p_points ? v_target) THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
    IF p_command->>'enabled'='true' THEN
      INSERT INTO public.learn_practice_marks VALUES(actor,enrollment,scope_generation,mark_kind,v_target,
        (p_command->>'sourceId')::uuid,(p_command->>'position')::integer)
      ON CONFLICT DO NOTHING;
    ELSE
      DELETE FROM public.learn_practice_marks m WHERE (m.owner_id,m.enrollment_id,m.generation,m.kind,m.target)
        =(actor,enrollment,scope_generation,mark_kind,v_target);
    END IF;
    RETURN jsonb_build_object('saved',true);
  END IF;

  RETURN jsonb_build_object(
    'errors',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x."answeredAt" DESC,x."sourceId",x.position),'[]')
      FROM (SELECT s.id "sourceId",a.position,q.id "questionId",q.body->>'pointId' "pointId",
          a.answered_at "answeredAt",
          NOT EXISTS (SELECT 1 FROM jsonb_array_elements(s.refs) ref
            JOIN public.learn_question_retirements t ON t.subject_id=s.subject_id
              AND t.id=ref->>'id' AND t.revision=(ref->>'revision')::bigint) AS available
        FROM public.learn_practice_sessions s JOIN public.learn_practice_answers a ON a.session_id=s.id
        JOIN public.learn_question_revisions q ON q.subject_id=s.subject_id AND q.id=s.refs->(a.position-1)->>'id'
          AND q.revision=(s.refs->(a.position-1)->>'revision')::bigint
        WHERE s.owner_id=actor AND s.enrollment_id=enrollment AND s.subject_id=p_subject
          AND s.access_generation=scope_generation AND NOT a.correct AND q.body->>'pool'='practice'
          AND (v_target IS NULL OR v_target=q.body->>'pointId')
          AND (s.mode<>'diagnostic' OR jsonb_array_length(s.refs)=
            (SELECT count(*) FROM public.learn_practice_answers y WHERE y.session_id=s.id))
        ORDER BY a.answered_at DESC,s.id,a.position LIMIT 100) x),
    'marks',(SELECT coalesce(jsonb_agg(jsonb_build_object('kind',m.kind,'target',m.target,'sourceId',m.source_id,'position',m.position)
        ORDER BY m.kind,m.target),'[]')
      FROM public.learn_practice_marks m WHERE (m.owner_id,m.enrollment_id,m.generation)=(actor,enrollment,scope_generation)),
    'lessonIds',(SELECT coalesce(jsonb_agg(l->>'lessonId'),'[]')
      FROM jsonb_array_elements(access->'lessons') l WHERE l->>'allowed'='true')
  );
END $$;
REVOKE ALL ON FUNCTION public.learn_practice_review(text,jsonb,jsonb,jsonb,text) FROM PUBLIC;
COMMIT;
