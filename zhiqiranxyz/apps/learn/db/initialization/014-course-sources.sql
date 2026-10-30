-- Explicit empty-database initialization. Source import is not publication,
-- source ownership is not a download approval, and no startup path runs real DDL.
BEGIN;
CREATE TABLE public.learn_course_source_imports (
 subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id),
 manifest jsonb NOT NULL CHECK(jsonb_typeof(manifest)='object'),
 manifest_digest text NOT NULL CHECK(manifest_digest ~ '^[a-f0-9]{64}$'),
 scope text NOT NULL DEFAULT 'SOURCE_IMPORT_ONLY' CHECK(scope='SOURCE_IMPORT_ONLY'),
 imported_by text NOT NULL REFERENCES public.learn_accounts(user_id), imported_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.learn_course_source_imports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.learn_course_source_imports FROM PUBLIC;
CREATE FUNCTION public.learn_import_course_sources(p_course jsonb,p_digest text,p_expected_draft text,p_manifest jsonb,p_manifest_digest text,p_expected_sources text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE subject text:=p_course->'subject'->>'id'; old public.learn_course_source_imports;
BEGIN
 IF p_manifest->>'subjectId' IS DISTINCT FROM subject OR p_manifest->>'scope' IS DISTINCT FROM 'SOURCE_IMPORT_ONLY'
 OR p_manifest->>'schemaVersion' IS DISTINCT FROM '1' OR p_manifest_digest IS NULL OR p_manifest_digest !~ '^[a-f0-9]{64}$'
 OR p_course->>'editorialState' IS DISTINCT FROM 'draft' OR p_course->'teachingCheck'->>'state' IS DISTINCT FROM 'NOT_RUN'
 OR jsonb_typeof(p_manifest->'files') IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION 'INVALID_SOURCE_IMPORT' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_manifest->'files') NOT BETWEEN 1 AND 200 OR EXISTS(
  SELECT 1 FROM jsonb_array_elements(p_manifest->'files') f WHERE f->>'classification' IS NULL OR f->>'classification' NOT IN('teacher','internal_answer')
   OR f->'rights'->>'localUse' IS DISTINCT FROM 'USER_AUTHORIZED_SOURCE_IMPORT'
   OR f->'rights'->>'publication' IS DISTINCT FROM 'NOT_AUTHORIZED' OR f->'rights'->>'download' IS DISTINCT FROM 'NOT_APPROVED'
 ) OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_course->'lessons') l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks') b WHERE b->>'audience' IS NULL OR b->>'audience' NOT IN('teacher','internal_answer')) THEN
  RAISE EXCEPTION 'SOURCE_IMPORT_ONLY' USING ERRCODE='42501'; END IF;
 -- Existing creator/editor and draft CAS checks execute inside this same SQL call.
 PERFORM public.learn_import_course(p_course,p_digest,p_expected_draft);
 IF EXISTS(SELECT 1 FROM public.learn_current_courses WHERE subject_id=subject) THEN RAISE EXCEPTION 'SOURCE_ALREADY_PUBLISHED' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.learn_course_source_imports WHERE subject_id=subject FOR UPDATE;
 IF (FOUND AND old.manifest_digest IS DISTINCT FROM p_expected_sources) OR (NOT FOUND AND p_expected_sources IS NOT NULL) THEN
  RAISE EXCEPTION 'SOURCE_IMPORT_CONFLICT' USING ERRCODE='23505'; END IF;
 INSERT INTO public.learn_course_source_imports(subject_id,manifest,manifest_digest,imported_by)
 VALUES(subject,p_manifest,p_manifest_digest,current_setting('learn.actor_id',true))
 ON CONFLICT(subject_id) DO UPDATE SET manifest=excluded.manifest,manifest_digest=excluded.manifest_digest,imported_by=excluded.imported_by,imported_at=statement_timestamp();
 -- A candidate made before registering the sources cannot bypass the hold.
 UPDATE public.learn_publish_candidates SET state='stale',payload=NULL WHERE subject_id=subject AND state='prepared';
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(current_setting('learn.actor_id',true),'course.sources.import',subject);
END $$;
CREATE FUNCTION public.learn_hold_source_publication() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_course_source_imports WHERE subject_id=NEW.subject_id AND scope='SOURCE_IMPORT_ONLY') AND NEW.state<>'stale' THEN
  RAISE EXCEPTION 'SOURCE_IMPORT_ONLY' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_source_publication_hold BEFORE INSERT OR UPDATE ON public.learn_publish_candidates FOR EACH ROW EXECUTE FUNCTION public.learn_hold_source_publication();
REVOKE ALL ON FUNCTION public.learn_import_course_sources(jsonb,text,text,jsonb,text,text),public.learn_hold_source_publication() FROM PUBLIC;
COMMIT;
