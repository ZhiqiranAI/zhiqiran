-- Additive migration. The artifact bytes remain under tool ownership.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_tool_evidence_links (
  attempt_id text NOT NULL REFERENCES public.learn_attempts(id) ON DELETE CASCADE,
  slot text NOT NULL CHECK(slot IN ('first','revision')),
  artifact_ref jsonb NOT NULL CHECK(jsonb_typeof(artifact_ref)='object'),
  confirmed_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(attempt_id,slot)
);
REVOKE ALL ON public.learn_tool_evidence_links FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_tool_evidence(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_attempts; assignment jsonb;
BEGIN
  IF current_setting('learn.surface',true)='reviewer' THEN
    assignment:=public.learn_review_read(p_id);
    SELECT * INTO STRICT a FROM public.learn_attempts WHERE id=p_id;
  ELSE
    a:=public.learn_attempt_owner(p_id);
  END IF;
  RETURN jsonb_build_object(
    'ownerId',a.user_id,'assignmentRevision',assignment->'assignmentRevision',
    'attemptRevision',a.revision,'state',a.state,
    'conditionDigest',public.learn_publish_hash(public.learn_attempt_conditions(a.snapshot)),
    'assistance',coalesce(a.submission->'assistance',a.assistance),
     'links',CASE WHEN a.state='submitted' THEN coalesce(a.submission->'toolEvidence','{}')
      ELSE (SELECT coalesce(jsonb_object_agg(slot,artifact_ref),'{}')
       FROM public.learn_tool_evidence_links WHERE attempt_id=p_id) END
  );
END $$;

CREATE OR REPLACE FUNCTION public.learn_confirm_tool_evidence(p_id text,p_revision bigint,p_slot text,p_ref jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_attempts; current_ref jsonb; first_ref jsonb;
BEGIN
  IF current_setting('learn.surface',true)<>'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  a:=public.learn_attempt_owner(p_id);
  PERFORM 1 FROM public.learn_attempts WHERE id=a.id FOR UPDATE;
  a:=public.learn_attempt_owner(p_id,true);
  SELECT artifact_ref INTO current_ref FROM public.learn_tool_evidence_links WHERE attempt_id=p_id AND slot=p_slot;
  IF current_ref=p_ref THEN RETURN jsonb_build_object('revision',a.revision); END IF;
  IF a.revision<>p_revision OR p_revision IS NULL OR p_slot IS NULL OR p_slot NOT IN ('first','revision')
    OR (p_ref->>'version'='original') IS DISTINCT FROM (p_slot='first') THEN
    RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;
  IF p_slot='revision' THEN
    SELECT artifact_ref INTO first_ref FROM public.learn_tool_evidence_links WHERE attempt_id=p_id AND slot='first';
    IF first_ref IS NULL OR first_ref->>'runId' IS DISTINCT FROM p_ref->>'runId'
       OR first_ref->>'toolId' IS DISTINCT FROM p_ref->>'toolId'
       OR first_ref->>'revision' IS DISTINCT FROM p_ref->>'revision' THEN
      RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
    END IF;
  ELSIF current_ref IS DISTINCT FROM p_ref AND EXISTS(
    SELECT 1 FROM public.learn_tool_evidence_links WHERE attempt_id=p_id AND slot='revision'
  ) THEN RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.learn_tool_evidence_links(attempt_id,slot,artifact_ref) VALUES(p_id,p_slot,p_ref)
    ON CONFLICT(attempt_id,slot) DO UPDATE SET artifact_ref=EXCLUDED.artifact_ref,confirmed_at=statement_timestamp();
  UPDATE public.learn_attempts SET revision=revision+1 WHERE id=p_id RETURNING * INTO a;
  RETURN jsonb_build_object('revision',a.revision);
END $$;

CREATE OR REPLACE FUNCTION public.learn_freeze_tool_evidence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE refs jsonb;
BEGIN
  SELECT jsonb_object_agg(slot,artifact_ref) INTO refs
    FROM public.learn_tool_evidence_links WHERE attempt_id=NEW.id;
  IF refs IS NOT NULL THEN
    NEW.submission:=NEW.submission || jsonb_build_object('toolEvidence',refs);
    NEW.evidence_digest:=public.learn_publish_hash(NEW.submission);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_freeze_tool_evidence ON public.learn_attempts;
CREATE TRIGGER learn_freeze_tool_evidence BEFORE UPDATE OF state ON public.learn_attempts
  FOR EACH ROW WHEN (OLD.state='draft' AND NEW.state='submitted')
  EXECUTE FUNCTION public.learn_freeze_tool_evidence();

CREATE OR REPLACE FUNCTION public.learn_clear_tool_evidence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.deleted AND NOT OLD.deleted THEN
    DELETE FROM public.learn_tool_evidence_links l USING public.learn_attempts a
      WHERE l.attempt_id=a.id AND a.goal_id=NEW.id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_clear_tool_evidence ON public.learn_goals;
CREATE TRIGGER learn_clear_tool_evidence AFTER UPDATE OF deleted ON public.learn_goals
  FOR EACH ROW EXECUTE FUNCTION public.learn_clear_tool_evidence();
REVOKE ALL ON FUNCTION public.learn_tool_evidence(text),
  public.learn_confirm_tool_evidence(text,bigint,text,jsonb),public.learn_clear_tool_evidence(),public.learn_freeze_tool_evidence() FROM PUBLIC;
COMMIT;
