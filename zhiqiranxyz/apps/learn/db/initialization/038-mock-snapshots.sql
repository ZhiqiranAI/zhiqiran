BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_mock_attempts (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  subject_id text NOT NULL,
  enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id) ON DELETE CASCADE,
  generation text NOT NULL,
  paper text NOT NULL CHECK(paper IN ('m1','m2')),
  blueprint_revision bigint NOT NULL,
  refs jsonb NOT NULL CHECK(jsonb_array_length(refs)=60),
  rules jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  deadline timestamptz NOT NULL,
  seen integer NOT NULL CHECK(seen BETWEEN 0 AND 60),
  FOREIGN KEY(subject_id,blueprint_revision) REFERENCES public.learn_question_blueprints(subject_id,revision)
);
CREATE INDEX IF NOT EXISTS learn_mock_attempts_owner ON public.learn_mock_attempts(owner_id,subject_id);
ALTER TABLE public.learn_mock_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_mock_attempts FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_mock_snapshot(
  p_subject text,p_context jsonb,p_id uuid,p_paper text,p_rules jsonb,p_spec text,p_expected bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := current_setting('learn.actor_id',true);
  enrollment text := p_context->>'enrollmentId';
  e public.learn_enrollments;
  b public.learn_question_blueprints;
  a public.learn_mock_attempts;
  generation text;
  refs jsonb;
  rules jsonb;
  paper text;
  now_at timestamptz;
  seen_count integer;
  blueprint_revision bigint;
  catalog jsonb;
  questions jsonb;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF p_id IS NOT NULL AND p_paper IS NOT NULL THEN
    PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR SHARE;
    PERFORM 1 FROM public.learn_accounts WHERE user_id=actor FOR UPDATE;
    SELECT * INTO e FROM public.learn_enrollments WHERE id=enrollment AND user_id=actor FOR UPDATE;
  ELSE
    SELECT * INTO e FROM public.learn_enrollments WHERE id=enrollment AND user_id=actor;
  END IF;
  IF public.learn_prerequisite_view(p_subject,p_context)->>'status' IS DISTINCT FROM 'ready' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  generation := public.learn_qa_generation(enrollment,p_subject);
  now_at := CASE WHEN current_setting('learn.runtime_mode',true)='fixture'
    THEN public.learn_review_now() ELSE clock_timestamp() END;
  IF generation IS NULL OR NOT e.active OR now_at<e.valid_from OR now_at>=e.valid_until THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;

  IF p_id IS NOT NULL THEN
    SELECT * INTO a FROM public.learn_mock_attempts WHERE id=p_id;
  END IF;
  IF a.id IS NOT NULL THEN
    IF (a.owner_id,a.subject_id,a.enrollment_id,a.generation) IS DISTINCT FROM (actor,p_subject,enrollment,generation) THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
    IF p_paper IS NOT NULL AND (a.paper,a.blueprint_revision) IS DISTINCT FROM (p_paper,p_expected) THEN
      RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
    END IF;
    refs := a.refs;
    rules := a.rules;
    paper := a.paper;
    blueprint_revision := a.blueprint_revision;
    seen_count := a.seen;
  ELSE
    IF p_paper IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
    SELECT * INTO b FROM public.learn_question_blueprints WHERE subject_id=p_subject ORDER BY revision DESC LIMIT 1;
    IF NOT FOUND OR b.spec_digest IS DISTINCT FROM p_spec OR b.rules IS DISTINCT FROM (p_rules-'pointDomains'-'domainOrder')
       OR b.source_digest IS DISTINCT FROM public.learn_prerequisite_source(p_subject)->>'digest'
       OR (p_id IS NOT NULL AND b.revision IS DISTINCT FROM p_expected) THEN
      RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
    END IF;
    paper := p_paper;
    blueprint_revision := b.revision;
    refs := b.manifest->paper;
    rules := p_rules;
    SELECT count(*) INTO seen_count FROM jsonb_array_elements(refs) ref
      WHERE EXISTS (SELECT 1 FROM public.learn_mock_attempts past
        CROSS JOIN LATERAL jsonb_array_elements(past.refs) old
        WHERE past.owner_id=actor AND past.subject_id=p_subject AND old->>'id'=ref->>'id');
    IF p_id IS NOT NULL AND e.valid_until<now_at+interval '90 minutes' THEN
      RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
    END IF;
  END IF;

  SELECT jsonb_agg(jsonb_build_object('id',q.id,'pointId',q.body->>'pointId','type',q.body->>'type') ORDER BY x.n),
    jsonb_agg(jsonb_build_object('position',x.n,'stem',q.body->>'stem','options',q.body->'options','type',q.body->>'type') ORDER BY x.n)
  INTO catalog,questions
  FROM jsonb_array_elements(refs) WITH ORDINALITY x(ref,n)
  JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=x.ref->>'id'
    AND q.revision=(x.ref->>'revision')::bigint AND q.body->>'pool'=paper
  WHERE NOT EXISTS (SELECT 1 FROM public.learn_question_retirements t
    WHERE (t.subject_id,t.id,t.revision)=(q.subject_id,q.id,q.revision));
  IF jsonb_array_length(catalog) IS DISTINCT FROM 60 THEN
    RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
  END IF;

  IF p_id IS NOT NULL AND a.id IS NULL THEN
    INSERT INTO public.learn_mock_attempts VALUES(
      p_id,actor,p_subject,enrollment,generation,paper,blueprint_revision,refs,rules,
      now_at,now_at+interval '90 minutes',seen_count
    ) RETURNING * INTO a;
  END IF;
  RETURN jsonb_build_object('id',a.id,'paper',paper,'blueprintRevision',blueprint_revision,
    'rules',rules,'seen',seen_count,'canStart',a.id IS NULL AND e.valid_until>=now_at+interval '90 minutes',
    'startedAt',a.started_at,'deadline',a.deadline,'catalog',catalog,
    'questions',CASE WHEN a.id IS NOT NULL AND now_at<a.deadline THEN questions END);
END $$;

REVOKE ALL ON FUNCTION public.learn_mock_snapshot(text,jsonb,uuid,text,jsonb,text,bigint) FROM PUBLIC;
COMMIT;
