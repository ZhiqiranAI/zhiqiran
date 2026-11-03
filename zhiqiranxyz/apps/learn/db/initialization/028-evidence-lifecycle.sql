-- Additive fences and extensions to the existing retention entry point.
BEGIN;
ALTER TABLE public.learn_enrollments ADD COLUMN IF NOT EXISTS qa_generation uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.learn_subjects ADD COLUMN IF NOT EXISTS qa_generation uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.learn_recovery_boundary ADD COLUMN IF NOT EXISTS qa_generation uuid NOT NULL DEFAULT gen_random_uuid();

CREATE OR REPLACE FUNCTION public.learn_qa_enrollment_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF (to_jsonb(NEW)-'qa_generation') IS DISTINCT FROM (to_jsonb(OLD)-'qa_generation') THEN
    NEW.qa_generation:=gen_random_uuid();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_qa_enrollment_fence ON public.learn_enrollments;
CREATE TRIGGER learn_qa_enrollment_fence BEFORE UPDATE ON public.learn_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.learn_qa_enrollment_fence();

CREATE OR REPLACE FUNCTION public.learn_qa_subject_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old_subject text; new_subject text;
BEGIN
  IF TG_OP='UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN RETURN NULL; END IF;
  IF TG_TABLE_NAME='learn_memberships' THEN
    IF TG_OP<>'INSERT' THEN SELECT subject_id INTO old_subject FROM public.learn_classes WHERE id=OLD.class_id; END IF;
    IF TG_OP<>'DELETE' THEN SELECT subject_id INTO new_subject FROM public.learn_classes WHERE id=NEW.class_id; END IF;
  ELSE
    IF TG_OP<>'INSERT' THEN old_subject:=OLD.subject_id; END IF;
    IF TG_OP<>'DELETE' THEN new_subject:=NEW.subject_id; END IF;
  END IF;
  UPDATE public.learn_subjects SET qa_generation=gen_random_uuid() WHERE id IN(old_subject,new_subject);
  RETURN NULL;
END $$;
DO $$DECLARE t text;BEGIN
  FOREACH t IN ARRAY ARRAY['learn_access_bindings','learn_content_items','learn_current_courses','learn_classes','learn_memberships','learn_sessions'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS learn_qa_subject_fence ON public.%I',t);
    EXECUTE format('CREATE TRIGGER learn_qa_subject_fence AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_qa_subject_fence()',t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.learn_qa_generation(p_enrollment text,p_subject text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT encode(sha256(convert_to(e.qa_generation::text||s.qa_generation::text||r.qa_generation::text,'UTF8')),'hex')
  FROM public.learn_enrollments e JOIN public.learn_subjects s ON s.id=e.subject_id
  CROSS JOIN public.learn_recovery_boundary r
  WHERE e.id=p_enrollment AND s.id=p_subject AND r.id AND NOT r.quarantined
    AND e.user_id=current_setting('learn.actor_id',true) AND e.active
$$;

CREATE OR REPLACE FUNCTION public.learn_evidence_recovery_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.quarantined THEN
    NEW.qa_generation:=gen_random_uuid();
    DELETE FROM public.learn_tool_evidence_links;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_evidence_recovery_fence ON public.learn_recovery_boundary;
CREATE TRIGGER learn_evidence_recovery_fence BEFORE UPDATE ON public.learn_recovery_boundary
  FOR EACH ROW EXECUTE FUNCTION public.learn_evidence_recovery_fence();

CREATE OR REPLACE FUNCTION public.learn_evidence_account_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  DELETE FROM public.learn_tool_evidence_links l USING public.learn_attempts a
    WHERE l.attempt_id=a.id AND a.user_id=OLD.user_id;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_evidence_account_fence ON public.learn_accounts;
CREATE TRIGGER learn_evidence_account_fence AFTER UPDATE OF active ON public.learn_accounts
  FOR EACH ROW WHEN(OLD.active AND NOT NEW.active) EXECUTE FUNCTION public.learn_evidence_account_fence();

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
    'links',(SELECT coalesce(jsonb_object_agg(l.slot,l.artifact_ref),'{}')
       FROM public.learn_tool_evidence_links l WHERE l.attempt_id=p_id
       AND (a.state='draft' OR a.submission->'toolEvidence'->l.slot=l.artifact_ref))
  );
END $$;

-- Retired generations cannot block physical reclamation or serve as read authority.
CREATE OR REPLACE FUNCTION public.learn_tool_purge_clear(p_run text,p_revision integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
    AND NOT EXISTS(SELECT 1 FROM public.learn_tool_evidence_links
      WHERE artifact_ref->>'runId'=p_run AND (artifact_ref->>'revision')::integer>=p_revision)
$$;

CREATE OR REPLACE FUNCTION public.learn_retire_attempt_object() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.object_key IS DISTINCT FROM OLD.object_key OR (NEW.state='removed' AND OLD.state<>'removed') THEN
    UPDATE public.learn_storage_registration SET created_at=statement_timestamp() WHERE object_key=OLD.object_key;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_retire_attempt_object ON public.learn_attempt_files;
CREATE TRIGGER learn_retire_attempt_object AFTER UPDATE ON public.learn_attempt_files
  FOR EACH ROW EXECUTE FUNCTION public.learn_retire_attempt_object();

DO $$BEGIN
  IF to_regprocedure('public.learn_retention_before_attempts(timestamptz)') IS NULL THEN
    ALTER FUNCTION public.learn_retention_run(timestamptz) RENAME TO learn_retention_before_attempts;
  END IF;
  IF to_regprocedure('public.learn_personal_resource_before_attempts(text)') IS NULL THEN
    ALTER FUNCTION public.learn_personal_resource(text) RENAME TO learn_personal_resource_before_attempts;
  END IF;
END $$;
CREATE OR REPLACE FUNCTION public.learn_retention_run(p_now timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
  result:=public.learn_retention_before_attempts(p_now);
  WITH expired AS (
    UPDATE public.learn_attempt_files f SET state='removed',lease=NULL
      FROM public.learn_storage_registration r WHERE r.object_key=f.object_key
      AND f.state IN('uploading','failed') AND r.created_at<=p_now-interval '7 days'
      RETURNING f.attempt_id,f.object_key
  ), queued AS (
    INSERT INTO public.learn_personal_purge_objects
      SELECT object_key,'pending' FROM expired ON CONFLICT DO NOTHING RETURNING object_key
  )
  UPDATE public.learn_attempts SET revision=revision+1 WHERE id IN(SELECT attempt_id FROM expired);
  INSERT INTO public.learn_personal_purge_objects
    SELECT o.object_key,'pending' FROM public.learn_storage_objects o JOIN public.learn_storage_registration r USING(object_key)
      WHERE o.owner_scope='personal' AND o.object_key LIKE 'learn/attempt-uploads/%' AND o.state='ready'
      AND r.created_at<=p_now-interval '7 days'
      AND NOT EXISTS(SELECT 1 FROM public.learn_attempt_files f WHERE f.object_key=o.object_key AND f.state IN('ready','uploading'))
      AND NOT EXISTS(SELECT 1 FROM public.learn_assets a WHERE a.object_key=o.object_key AND NOT EXISTS(
        SELECT 1 FROM public.learn_attempt_files f WHERE f.id=a.id AND f.object_key=o.object_key AND f.state='removed'))
    ON CONFLICT DO NOTHING;
  UPDATE public.learn_storage_objects SET state='deleting'
    WHERE object_key IN(SELECT object_key FROM public.learn_personal_purge_objects WHERE state='pending');
  RETURN result||jsonb_build_object('pendingObjects',(SELECT count(*) FROM public.learn_personal_purge_objects WHERE state='pending'));
END $$;
CREATE OR REPLACE FUNCTION public.learn_personal_resource(p_id text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE resource jsonb;
BEGIN
  resource:=public.learn_personal_resource_before_attempts(p_id);
  IF EXISTS(SELECT 1 FROM public.learn_attempt_files f WHERE f.id=p_id
     AND (f.state<>'ready' OR f.object_key IS DISTINCT FROM resource->>'objectKey')) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  RETURN resource;
END $$;
REVOKE ALL ON FUNCTION public.learn_qa_enrollment_fence(),public.learn_qa_subject_fence(),
 public.learn_qa_generation(text,text),public.learn_evidence_recovery_fence(),public.learn_evidence_account_fence(),
 public.learn_tool_purge_clear(text,integer),public.learn_retire_attempt_object(),
 public.learn_personal_resource_before_attempts(text),public.learn_personal_resource(text),
 public.learn_retention_before_attempts(timestamptz),public.learn_retention_run(timestamptz) FROM PUBLIC;
DO $$BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN
  REVOKE ALL ON FUNCTION public.learn_personal_resource_before_attempts(text) FROM learn_web_runtime;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_recovery_runtime') THEN
  REVOKE ALL ON FUNCTION public.learn_retention_before_attempts(timestamptz) FROM learn_recovery_runtime;
 END IF;
END $$;
COMMIT;
