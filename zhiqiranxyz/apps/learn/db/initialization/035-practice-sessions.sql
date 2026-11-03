BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_practice_sessions (
  id uuid PRIMARY KEY,
  subject_id text NOT NULL,
  enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  access_generation text NOT NULL,
  blueprint_revision bigint NOT NULL,
  mode text NOT NULL CHECK (mode IN ('diagnostic','random','chapter','focused')),
  target text,
  refs jsonb NOT NULL,
  rules jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  FOREIGN KEY (subject_id,blueprint_revision) REFERENCES public.learn_question_blueprints(subject_id,revision)
);
CREATE INDEX IF NOT EXISTS learn_practice_sessions_owner ON public.learn_practice_sessions(owner_id,enrollment_id,created_at DESC);
CREATE TABLE IF NOT EXISTS public.learn_practice_answers (
  session_id uuid NOT NULL REFERENCES public.learn_practice_sessions(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 20),
  request_id uuid NOT NULL,
  selected jsonb NOT NULL,
  correct boolean NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (session_id,position),
  UNIQUE (session_id,request_id)
);
ALTER TABLE public.learn_practice_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_practice_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_practice_sessions,public.learn_practice_answers FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_practice_session(
  p_subject text,p_context jsonb,p_id uuid,p_command jsonb,p_points jsonb,p_spec text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := current_setting('learn.actor_id',true);
  enrollment text := p_context->>'enrollmentId';
  action text := p_command->>'action';
  access jsonb;
  generation text;
  session public.learn_practice_sessions;
  blueprint public.learn_question_blueprints;
  selected_refs jsonb;
  selected jsonb;
  saved public.learn_practice_answers;
  item jsonb;
  position integer;
  answered integer;
  total integer;
  reveal boolean;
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
  generation := public.learn_qa_generation(enrollment,p_subject);
  IF access->>'status' IS DISTINCT FROM 'ready' OR generation IS NULL THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF p_id IS NULL THEN
    RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'mode',s.mode,'createdAt',s.created_at)
      ORDER BY s.created_at DESC,s.id),'[]') FROM (
      SELECT * FROM public.learn_practice_sessions
      WHERE subject_id=p_subject AND owner_id=actor AND enrollment_id=enrollment
        AND access_generation=generation
      ORDER BY created_at DESC,id LIMIT 50
    ) s);
  END IF;

  IF action IS NOT NULL THEN
    SELECT * INTO session FROM public.learn_practice_sessions WHERE id=p_id FOR UPDATE;
  ELSE
    SELECT * INTO session FROM public.learn_practice_sessions WHERE id=p_id;
  END IF;
  IF session.id IS NOT NULL AND (session.owner_id,session.subject_id,session.enrollment_id,session.access_generation)
      IS DISTINCT FROM (actor,p_subject,enrollment,generation) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;

  IF action='start' THEN
    IF session.id IS NOT NULL THEN
      IF (session.mode,session.target) IS DISTINCT FROM (p_command->>'mode',p_command->>'target') THEN
        RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
      END IF;
    ELSE
      SELECT * INTO blueprint FROM public.learn_question_blueprints
      WHERE subject_id=p_subject ORDER BY revision DESC LIMIT 1;
      IF NOT FOUND OR blueprint.spec_digest IS DISTINCT FROM p_spec
         OR blueprint.source_digest IS DISTINCT FROM public.learn_prerequisite_source(p_subject)->>'digest'
         OR EXISTS (
           SELECT 1 FROM jsonb_array_elements((blueprint.manifest->'practice')||(blueprint.manifest->'m1')||(blueprint.manifest->'m2')) x
           JOIN public.learn_question_retirements t ON t.subject_id=p_subject AND t.id=x->>'id'
             AND t.revision=(x->>'revision')::bigint
         ) THEN RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505'; END IF;
      IF p_command->>'mode'='chapter' AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(access->'lessons') l
        WHERE l->>'lessonId'=p_command->>'target' AND l->>'allowed'='true'
      ) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
      IF p_command->>'mode'='diagnostic' THEN
        selected_refs := blueprint.manifest->'diagnostic';
        total := 20;
      ELSE
        SELECT jsonb_agg(x.ref ORDER BY x.rank) INTO selected_refs FROM (
          SELECT ref.value ref,random() rank FROM jsonb_array_elements(blueprint.manifest->'practice') ref
          JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=ref.value->>'id'
            AND q.revision=(ref.value->>'revision')::bigint
          WHERE q.body->>'pool'='practice' AND (p_command->>'mode'='random' OR p_points ? (q.body->>'pointId'))
          ORDER BY rank LIMIT 5
        ) x;
        total := 5;
      END IF;
      IF jsonb_array_length(selected_refs) IS DISTINCT FROM total THEN
        RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
      END IF;
      INSERT INTO public.learn_practice_sessions VALUES(
        p_id,p_subject,enrollment,actor,generation,blueprint.revision,p_command->>'mode',
        p_command->>'target',selected_refs,'{"version":1,"pointsPerCorrect":1,"multipleChoice":"all-or-nothing"}',
        statement_timestamp()
      ) RETURNING * INTO session;
    END IF;
  END IF;

  IF session.id IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(session.refs) x
    LEFT JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=x->>'id'
      AND q.revision=(x->>'revision')::bigint
    LEFT JOIN public.learn_question_retirements t USING(subject_id,id,revision)
    WHERE q.body->>'pool' IS DISTINCT FROM 'practice' OR t.id IS NOT NULL
  ) THEN RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505'; END IF;
  total := jsonb_array_length(session.refs);
  SELECT count(*) INTO answered FROM public.learn_practice_answers a WHERE a.session_id=session.id;
  IF session.rules->>'version' IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
  END IF;
  IF action='answer' THEN
    position := (p_command->>'position')::integer;
    SELECT jsonb_agg(v ORDER BY v) INTO selected FROM jsonb_array_elements_text(p_command->'selected') v;
    SELECT * INTO saved FROM public.learn_practice_answers a
      WHERE a.session_id=session.id AND a.request_id=(p_command->>'requestId')::uuid;
    IF FOUND THEN
      IF (saved.position,saved.selected) IS DISTINCT FROM (position,selected) THEN
        RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
      END IF;
    ELSE
      IF position<>answered+1 OR position>total THEN
        RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
      END IF;
      item := session.refs->(position-1);
      SELECT body INTO STRICT item FROM public.learn_question_revisions
        WHERE subject_id=p_subject AND id=item->>'id' AND revision=(item->>'revision')::bigint;
      IF jsonb_array_length(selected)<1
         OR (item->>'type'='single' AND jsonb_array_length(selected)<>1)
         OR (SELECT count(DISTINCT v) FROM jsonb_array_elements_text(selected) v)<>jsonb_array_length(selected)
         OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(selected) v
           WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(item->'options') o WHERE o->>'id'=v))
      THEN RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505'; END IF;
      INSERT INTO public.learn_practice_answers(session_id,position,request_id,selected,correct)
        VALUES(session.id,position,(p_command->>'requestId')::uuid,selected,
          selected=(SELECT jsonb_agg(v ORDER BY v) FROM jsonb_array_elements_text(item->'answer') v));
      answered := answered+1;
    END IF;
  END IF;
  reveal := session.mode<>'diagnostic' OR answered=total;
  RETURN jsonb_build_object('id',session.id,'mode',session.mode,'answered',answered,'total',total,
    'complete',answered=total,'rules',session.rules,'score',CASE WHEN reveal THEN
      (session.rules->>'pointsPerCorrect')::integer *
      (SELECT count(*) FROM public.learn_practice_answers a WHERE a.session_id=session.id AND a.correct) END,
    'questions',(SELECT jsonb_agg(jsonb_build_object(
      'position',x.n,'stem',q.body->>'stem','type',q.body->>'type','options',q.body->'options'
    ) || CASE WHEN a.position IS NOT NULL AND reveal THEN jsonb_build_object('response',jsonb_build_object(
      'selected',a.selected,'correct',a.correct,'answer',q.body->'answer','explanation',q.body->>'explanation'
    )) ELSE '{}'::jsonb END ORDER BY x.n)
    FROM jsonb_array_elements(session.refs) WITH ORDINALITY x(ref,n)
    JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=x.ref->>'id'
      AND q.revision=(x.ref->>'revision')::bigint
    LEFT JOIN public.learn_practice_answers a ON a.session_id=session.id AND a.position=x.n));
END $$;

REVOKE ALL ON FUNCTION public.learn_practice_session(text,jsonb,uuid,jsonb,jsonb,text) FROM PUBLIC;
COMMIT;
