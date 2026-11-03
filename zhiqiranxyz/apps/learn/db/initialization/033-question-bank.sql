BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_questions (
  subject_id text NOT NULL REFERENCES public.learn_subjects(id),
  id text NOT NULL,
  revision bigint NOT NULL CHECK (revision>0),
  state text NOT NULL CHECK (state IN ('draft','in_review','needs_review','published','retired')),
  published_source_digest text,
  PRIMARY KEY (subject_id,id)
);
CREATE TABLE IF NOT EXISTS public.learn_question_revisions (
  subject_id text NOT NULL,
  id text NOT NULL,
  revision bigint NOT NULL,
  author text NOT NULL,
  spec_digest text NOT NULL,
  body jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (subject_id,id,revision),
  FOREIGN KEY (subject_id,id) REFERENCES public.learn_questions(subject_id,id)
);
CREATE TABLE IF NOT EXISTS public.learn_question_review_grants (
  subject_id text NOT NULL REFERENCES public.learn_subjects(id),
  reviewer text NOT NULL REFERENCES public.learn_accounts(user_id),
  role text NOT NULL CHECK(role IN ('technical','teaching','independent')),
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  PRIMARY KEY (subject_id,reviewer,role)
);
CREATE TABLE IF NOT EXISTS public.learn_question_reviews (
  subject_id text NOT NULL,
  id text NOT NULL,
  revision bigint NOT NULL,
  role text NOT NULL CHECK(role IN ('technical','teaching','independent')),
  reviewer text NOT NULL,
  decision text NOT NULL CHECK(decision IN ('approve','reject')),
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (subject_id,id,revision,role),
  FOREIGN KEY (subject_id,id,revision) REFERENCES public.learn_question_revisions(subject_id,id,revision)
);
ALTER TABLE public.learn_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_question_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_question_review_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_question_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_questions,public.learn_question_revisions,public.learn_question_review_grants,public.learn_question_reviews FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_question_bank(p_subject text,p_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  IF p_id IS NULL THEN
    RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',q.id,'revision',q.revision,'state',q.state,'pool',r.body->>'pool'
    ) ORDER BY q.id),'[]') FROM public.learn_questions q
    JOIN public.learn_question_revisions r USING(subject_id,id,revision)
    WHERE q.subject_id=p_subject);
  END IF;
  SELECT jsonb_build_object('id',q.id,'revision',q.revision,'state',q.state,
    'row',r.body,'specDigest',r.spec_digest,
    'reviews',(SELECT coalesce(jsonb_agg(jsonb_build_object(
      'role',v.role,'decision',v.decision,'note',v.note,'reviewer',v.reviewer
    ) ORDER BY v.role),'[]') FROM public.learn_question_reviews v
    WHERE (v.subject_id,v.id,v.revision)=(q.subject_id,q.id,q.revision)))
  INTO result FROM public.learn_questions q JOIN public.learn_question_revisions r USING(subject_id,id,revision)
  WHERE q.subject_id=p_subject AND q.id=p_id;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.learn_question_stem_conflicts(p_subject text,p_rows jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  RETURN (SELECT coalesce(jsonb_agg(x.n ORDER BY x.n),'[]')
    FROM jsonb_array_elements(p_rows) WITH ORDINALITY x(body,n)
    WHERE EXISTS (
      SELECT 1 FROM public.learn_questions q
      JOIN public.learn_question_revisions r USING(subject_id,id,revision)
      WHERE q.subject_id=p_subject AND q.id<>x.body->>'id'
        AND lower(r.body->>'stem')=lower(x.body->>'stem')
    ));
END $$;

CREATE OR REPLACE FUNCTION public.learn_question_write(
  p_subject text,p_rows jsonb,p_expected bigint,p_digest text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  row_data jsonb;
  current public.learn_questions;
  key text;
  next_revision bigint;
  actor text := current_setting('learn.actor_id',true);
  saved jsonb := '[]';
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 100
     OR (p_expected IS NOT NULL AND jsonb_array_length(p_rows)<>1)
     OR coalesce(p_digest,'') !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'INVALID_QUESTION' USING ERRCODE='22023';
  END IF;
  FOR row_data IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
    key := row_data->>'id';
    SELECT * INTO current FROM public.learn_questions WHERE subject_id=p_subject AND id=key FOR UPDATE;
    IF current.revision IS DISTINCT FROM p_expected THEN
      RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
    END IF;
    next_revision := coalesce(current.revision,0)+1;
    IF EXISTS (SELECT 1 FROM public.learn_questions q
      JOIN public.learn_question_revisions r USING(subject_id,id,revision)
      WHERE q.subject_id=p_subject AND q.id<>key
        AND lower(r.body->>'stem')=lower(row_data->>'stem')) THEN
      RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
    END IF;
    INSERT INTO public.learn_questions(subject_id,id,revision,state) VALUES(p_subject,key,next_revision,'draft')
    ON CONFLICT(subject_id,id) DO UPDATE SET revision=excluded.revision,
      state=CASE WHEN learn_questions.state='draft' THEN 'draft' ELSE 'needs_review' END,
      published_source_digest=NULL;
    INSERT INTO public.learn_question_revisions(subject_id,id,revision,author,spec_digest,body)
      VALUES(p_subject,key,next_revision,actor,p_digest,row_data);
    INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
      VALUES(actor,'question.edit',p_subject||'/'||key||'/'||next_revision);
    saved := saved || jsonb_build_array(jsonb_build_object('id',key,'revision',next_revision));
  END LOOP;
  RETURN saved;
END $$;

CREATE OR REPLACE FUNCTION public.learn_question_transition(
  p_subject text,p jsonb,p_digest text,p_resource_digest text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  q public.learn_questions;
  r public.learn_question_revisions;
  actor text := current_setting('learn.actor_id',true);
  action text := p->>'action';
  review_role text := p->>'role';
  next_state text;
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  SELECT * INTO q FROM public.learn_questions WHERE subject_id=p_subject AND id=p->>'id' FOR UPDATE;
  IF NOT FOUND OR q.revision IS DISTINCT FROM (p->>'expectedRevision')::bigint THEN
    RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
  END IF;
  SELECT * INTO STRICT r FROM public.learn_question_revisions
    WHERE (subject_id,id,revision)=(q.subject_id,q.id,q.revision);
  IF action='submit' AND q.state IN ('draft','needs_review') AND r.spec_digest=p_digest
     AND NOT EXISTS (SELECT 1 FROM public.learn_question_reviews v
       WHERE (v.subject_id,v.id,v.revision)=(q.subject_id,q.id,q.revision) AND v.decision='reject') THEN
    next_state := 'in_review';
  ELSIF action='review' AND q.state='in_review' THEN
    IF r.author=actor OR (review_role='independent' AND r.body->>'pool'='practice')
       OR NOT EXISTS (SELECT 1 FROM public.learn_question_review_grants g
         WHERE g.subject_id=p_subject AND g.reviewer=actor AND g.role=review_role
           AND NOT g.revoked AND g.expires_at>statement_timestamp())
       OR EXISTS (SELECT 1 FROM public.learn_question_reviews v
         WHERE (v.subject_id,v.id,v.revision)=(q.subject_id,q.id,q.revision)
           AND v.reviewer=actor AND (v.role='independent' OR review_role='independent')) THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
    INSERT INTO public.learn_question_reviews(subject_id,id,revision,role,reviewer,decision,note)
      VALUES(p_subject,q.id,q.revision,review_role,actor,p->>'decision',p->>'note');
    next_state := CASE WHEN p->>'decision'='reject' THEN 'needs_review' ELSE q.state END;
  ELSIF action='publish' AND q.state='in_review' AND r.spec_digest=p_digest
    AND p_resource_digest IS NOT NULL AND p_resource_digest=public.learn_prerequisite_source(p_subject)->>'digest'
    AND NOT EXISTS (
      SELECT 1 FROM unnest(CASE WHEN r.body->>'pool'='practice'
        THEN ARRAY['technical','teaching'] ELSE ARRAY['technical','teaching','independent'] END) required(role)
      WHERE NOT EXISTS (
        SELECT 1 FROM public.learn_question_reviews v
        JOIN public.learn_question_review_grants g ON (g.subject_id,g.reviewer,g.role)=(v.subject_id,v.reviewer,v.role)
        JOIN public.learn_accounts a ON a.user_id=v.reviewer AND a.active
        JOIN public.learn_course_editors e ON e.subject_id=v.subject_id AND e.user_id=v.reviewer
        WHERE (v.subject_id,v.id,v.revision)=(q.subject_id,q.id,q.revision)
          AND v.role=required.role AND v.decision='approve'
          AND NOT g.revoked AND g.expires_at>statement_timestamp()
          AND NOT e.revoked AND e.expires_at>statement_timestamp()
      )
    ) THEN
    next_state := 'published';
  ELSIF action='retire' AND q.state='published' THEN
    next_state := 'retired';
  ELSE
    RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
  END IF;
  UPDATE public.learn_questions SET state=next_state,
    published_source_digest=CASE WHEN next_state='published' THEN p_resource_digest END WHERE subject_id=p_subject AND id=q.id;
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
    VALUES(actor,'question.'||action,p_subject||'/'||q.id||'/'||q.revision);
  RETURN jsonb_build_object('id',q.id,'revision',q.revision,'state',next_state);
END $$;

CREATE OR REPLACE FUNCTION public.learn_practice_questions(p_subject text,p_context jsonb,p_digest text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE access jsonb;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  access := public.learn_prerequisite_view(p_subject,p_context);
  IF access->>'status' IS DISTINCT FROM 'ready' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',q.id,'revision',q.revision,'stem',r.body->>'stem','type',r.body->>'type',
    'options',r.body->'options','pointId',r.body->>'pointId'
  ) ORDER BY q.id),'[]')
    FROM public.learn_questions q JOIN public.learn_question_revisions r USING(subject_id,id,revision)
    WHERE q.subject_id=p_subject AND q.state='published' AND r.body->>'pool'='practice'
      AND r.spec_digest=p_digest
      AND q.published_source_digest=public.learn_prerequisite_source(p_subject)->>'digest');
END $$;

REVOKE ALL ON FUNCTION public.learn_practice_questions(text,jsonb,text),public.learn_question_stem_conflicts(text,jsonb),public.learn_question_bank(text,text),
 public.learn_question_write(text,jsonb,bigint,text),public.learn_question_transition(text,jsonb,text,text) FROM PUBLIC;
COMMIT;
