BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_question_blueprints (
  subject_id text NOT NULL REFERENCES public.learn_subjects(id),
  revision bigint NOT NULL CHECK (revision>0),
  spec_digest text NOT NULL,
  source_digest text NOT NULL,
  manifest jsonb NOT NULL,
  rules jsonb NOT NULL,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (subject_id,revision)
);
CREATE TABLE IF NOT EXISTS public.learn_question_retirements (
  subject_id text NOT NULL,
  id text NOT NULL,
  revision bigint NOT NULL,
  PRIMARY KEY (subject_id,id,revision),
  FOREIGN KEY (subject_id,id,revision) REFERENCES public.learn_question_revisions(subject_id,id,revision)
);
ALTER TABLE public.learn_question_blueprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_question_retirements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_question_blueprints,public.learn_question_retirements FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_question_revision_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.state='retired' AND OLD.state IS DISTINCT FROM NEW.state THEN
    INSERT INTO public.learn_question_retirements VALUES(NEW.subject_id,NEW.id,NEW.revision) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_question_revision_fence ON public.learn_questions;
CREATE TRIGGER learn_question_revision_fence AFTER UPDATE OF state ON public.learn_questions
FOR EACH ROW EXECUTE FUNCTION public.learn_question_revision_fence();

CREATE OR REPLACE FUNCTION public.learn_question_pool_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.learn_question_revisions r WHERE r.subject_id=NEW.subject_id
    AND r.id=NEW.id AND r.body->>'pool' IS DISTINCT FROM NEW.body->>'pool') THEN
    RAISE EXCEPTION 'QUESTION_POOL_CONFLICT' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_question_pool_fence ON public.learn_question_revisions;
CREATE TRIGGER learn_question_pool_fence BEFORE INSERT ON public.learn_question_revisions
FOR EACH ROW EXECUTE FUNCTION public.learn_question_pool_fence();

CREATE OR REPLACE FUNCTION public.learn_blueprint_candidates(p_subject text,p_refs jsonb,p_spec text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE source text;
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  source := public.learn_prerequisite_source(p_subject)->>'digest';
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',q.id,'revision',q.revision,'pool',r.body->>'pool',
      'pointId',r.body->>'pointId','type',r.body->>'type','stem',r.body->>'stem'
    ) ORDER BY q.id),'[]')
    FROM (
      SELECT q.* FROM public.learn_questions q JOIN jsonb_array_elements(p_refs) x
        ON q.id=x->>'id' AND q.revision=(x->>'revision')::bigint
      WHERE q.subject_id=p_subject AND q.state='published' AND q.published_source_digest=source
      ORDER BY q.id FOR SHARE OF q
    ) q JOIN public.learn_question_revisions r USING(subject_id,id,revision)
    WHERE r.spec_digest=p_spec AND NOT EXISTS (
      SELECT 1 FROM public.learn_question_retirements x
      WHERE (x.subject_id,x.id,x.revision)=(q.subject_id,q.id,q.revision)
    ));
END $$;

CREATE OR REPLACE FUNCTION public.learn_blueprint_publish(
  p_subject text,p_expected bigint,p_spec text,p_manifest jsonb,p_rules jsonb
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  current_revision bigint;
  actor text := current_setting('learn.actor_id',true);
  candidates jsonb;
  refs jsonb := (p_manifest->'practice')||(p_manifest->'m1')||(p_manifest->'m2');
BEGIN
  -- Same transaction and locks as the application validator, with a final current revision check.
  candidates := public.learn_blueprint_candidates(p_subject,refs,p_spec);
  IF jsonb_array_length(p_manifest->'practice') IS DISTINCT FROM 240
     OR jsonb_array_length(p_manifest->'diagnostic') IS DISTINCT FROM 20
     OR jsonb_array_length(p_manifest->'m1') IS DISTINCT FROM 60
     OR jsonb_array_length(p_manifest->'m2') IS DISTINCT FROM 60
     OR (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(refs) x)<>360
     OR (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(p_manifest->'diagnostic') x)<>20
     OR NOT ((p_manifest->'practice') @> (p_manifest->'diagnostic'))
     OR (SELECT count(*) FROM jsonb_each(p_manifest - 'diagnostic') pool
       CROSS JOIN LATERAL jsonb_array_elements(pool.value) x
       JOIN public.learn_question_revisions r ON r.subject_id=p_subject
         AND r.id=x->>'id' AND r.revision=(x->>'revision')::bigint AND r.body->>'pool'=pool.key)<>360
     OR jsonb_array_length(candidates)<>360 THEN
    RAISE EXCEPTION 'BLUEPRINT_CONFLICT' USING ERRCODE='23505';
  END IF;
  SELECT revision INTO current_revision FROM public.learn_question_blueprints
    WHERE subject_id=p_subject ORDER BY revision DESC LIMIT 1 FOR UPDATE;
  IF current_revision IS DISTINCT FROM p_expected THEN
    RAISE EXCEPTION 'BLUEPRINT_CONFLICT' USING ERRCODE='23505';
  END IF;
  current_revision := coalesce(current_revision,0)+1;
  INSERT INTO public.learn_question_blueprints(subject_id,revision,spec_digest,source_digest,manifest,rules,actor)
    VALUES(p_subject,current_revision,p_spec,public.learn_prerequisite_source(p_subject)->>'digest',p_manifest,p_rules,actor);
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
    VALUES(actor,'question.blueprint.publish',p_subject||'/'||current_revision);
  RETURN current_revision;
END $$;

CREATE OR REPLACE FUNCTION public.learn_blueprint_read(p_subject text,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  RETURN (SELECT jsonb_build_object('revision',b.revision,'specDigest',b.spec_digest,
    'manifest',b.manifest,'rules',b.rules,'state',CASE WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements((b.manifest->'practice')||(b.manifest->'m1')||(b.manifest->'m2')) ref
      JOIN public.learn_question_retirements t ON t.subject_id=b.subject_id
        AND t.id=ref->>'id' AND t.revision=(ref->>'revision')::bigint
    ) THEN 'held' WHEN b.source_digest IS DISTINCT FROM public.learn_prerequisite_source(p_subject)->>'digest'
      THEN 'held' ELSE 'available' END)
    FROM public.learn_question_blueprints b WHERE b.subject_id=p_subject
      AND (p_revision IS NULL OR b.revision=p_revision) ORDER BY b.revision DESC LIMIT 1);
END $$;

CREATE OR REPLACE FUNCTION public.learn_retire_question_revision(p_subject text,p_id text,p_revision bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.learn_question_revisions r
    WHERE (r.subject_id,r.id,r.revision)=(p_subject,p_id,p_revision)) THEN
    RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.learn_question_retirements VALUES(p_subject,p_id,p_revision) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.learn_questions SET state='retired',published_source_digest=NULL
    WHERE (subject_id,id,revision)=(p_subject,p_id,p_revision);
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)
    VALUES(current_setting('learn.actor_id',true),'question.revision.retire',p_subject||'/'||p_id||'/'||p_revision);
END $$;

-- The ordinary publication transition cannot revive an emergency-retired revision.
CREATE OR REPLACE FUNCTION public.learn_question_retired_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.state='published' AND EXISTS (SELECT 1 FROM public.learn_question_retirements t
    WHERE (t.subject_id,t.id,t.revision)=(NEW.subject_id,NEW.id,NEW.revision)) THEN
    RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_question_retired_guard ON public.learn_questions;
CREATE TRIGGER learn_question_retired_guard BEFORE UPDATE OF state ON public.learn_questions
FOR EACH ROW EXECUTE FUNCTION public.learn_question_retired_guard();

REVOKE ALL ON FUNCTION public.learn_question_revision_fence(),public.learn_question_pool_fence(),
 public.learn_question_retired_guard(),public.learn_blueprint_candidates(text,jsonb,text),
 public.learn_blueprint_publish(text,bigint,text,jsonb,jsonb),public.learn_blueprint_read(text,bigint),
 public.learn_retire_question_revision(text,text,bigint) FROM PUBLIC;
COMMIT;
