-- Optional video for validated text lessons. The course, text map, graph and
-- question snapshots remain the academic source of record.
BEGIN;

CREATE TABLE public.learn_study_video_versions (
  id uuid PRIMARY KEY,
  subject_id text NOT NULL REFERENCES public.learn_subjects(id),
  lesson_id text NOT NULL REFERENCES public.learn_lessons(id),
  base_fingerprint text NOT NULL,
  recovery_generation uuid NOT NULL,
  uploaded_by text NOT NULL,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','submitted','approved','rejected','withdrawn')),
  reviewed_by text,
  evidence text,
  duration_ms integer CHECK (duration_ms BETWEEN 1 AND 3600000),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX learn_study_video_versions_lesson ON public.learn_study_video_versions(subject_id, lesson_id);
CREATE TABLE public.learn_study_video_parts (
  version_id uuid NOT NULL REFERENCES public.learn_study_video_versions(id),
  part text NOT NULL CHECK (part IN ('video','caption','poster')),
  object_key text NOT NULL UNIQUE,
  mime text NOT NULL,
  size integer NOT NULL,
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  PRIMARY KEY(version_id, part),
  CHECK ((part='video' AND mime IN ('video/webm','video/mp4') AND size BETWEEN 1 AND 134217728)
    OR (part='caption' AND mime='text/vtt' AND size BETWEEN 1 AND 1048576)
    OR (part='poster' AND mime IN ('image/png','image/jpeg') AND size BETWEEN 1 AND 8388608))
);
CREATE TABLE public.learn_study_video_edits (
  subject_id text NOT NULL REFERENCES public.learn_subjects(id),
  lesson_id text NOT NULL REFERENCES public.learn_lessons(id),
  revision bigint NOT NULL,
  version_id uuid REFERENCES public.learn_study_video_versions(id),
  action text NOT NULL CHECK (action IN ('attach','rollback')),
  actor text NOT NULL,
  request_id uuid NOT NULL UNIQUE,
  command_digest text NOT NULL,
  edited_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY(subject_id, lesson_id, revision)
);

CREATE FUNCTION public.learn_study_video_base(p_subject text,p_lesson text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT m.manifest_digest FROM public.learn_study_maps m
  JOIN public.learn_current_courses c USING(subject_id)
  WHERE m.subject_id=p_subject AND m.lesson_id=p_lesson AND m.state='validated'
    AND EXISTS(SELECT 1 FROM jsonb_array_elements(c.payload->'lessons') l
      WHERE l->>'id'=p_lesson AND l->>'format'='text')
    AND NOT (m.manifest ? 'video')
    AND m.source_digest=public.learn_study_source(p_subject,p_lesson,m.manifest)->>'sourceDigest'
    AND m.manifest_digest=encode(sha256(convert_to(m.manifest::text||m.source_digest||m.revision::text,'UTF8')),'hex')
$$;

CREATE FUNCTION public.learn_study_video_manage(p_subject text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE editor boolean; reviewer boolean; actor text:=current_setting('learn.actor_id',true);
BEGIN
  PERFORM public.learn_assert_actor();
  editor:=coalesce(public.learn_publish_capability(p_subject,'prepare'),false);
  reviewer:=coalesce(public.learn_publish_capability(p_subject,'artifact_review'),false);
  IF NOT (editor OR reviewer) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('canEdit',editor,'canReview',reviewer,
    'lessons',coalesce((SELECT jsonb_agg(jsonb_build_object('id',l->>'id','title',l->>'title') ORDER BY l->>'id')
      FROM public.learn_current_courses c CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons') l
      WHERE c.subject_id=p_subject AND l->>'format'='text'),'[]'),
    'versions',coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'lessonId',v.lesson_id,'state',v.state,
      'uploadedByMe',v.uploaded_by=actor,'reviewedBy',v.reviewed_by,'evidence',v.evidence,'durationMs',v.duration_ms,
      'parts',(SELECT coalesce(jsonb_object_agg(p.part,jsonb_build_object('mime',p.mime,'size',p.size,'sha256',p.sha256)),'{}')
        FROM public.learn_study_video_parts p WHERE p.version_id=v.id)) ORDER BY v.created_at DESC,v.id)
      FROM public.learn_study_video_versions v WHERE v.subject_id=p_subject
        AND ((editor AND (v.uploaded_by=actor OR v.state<>'draft')) OR (reviewer AND v.state<>'draft'))),'[]'),
    'history',coalesce((SELECT jsonb_agg(jsonb_build_object('lessonId',e.lesson_id,'revision',e.revision,'versionId',e.version_id,
      'action',e.action,'at',e.edited_at) ORDER BY e.lesson_id,e.revision DESC)
      FROM public.learn_study_video_edits e WHERE e.subject_id=p_subject),'[]'));
END $$;

CREATE FUNCTION public.learn_study_video_part(p_subject text,p_id uuid,p_part text,p_read boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v public.learn_study_video_versions; part public.learn_study_video_parts;
  actor text:=current_setting('learn.actor_id',true); editor boolean; reviewer boolean;
BEGIN
  PERFORM public.learn_assert_actor();
  SELECT * INTO v FROM public.learn_study_video_versions WHERE id=p_id AND subject_id=p_subject;
  editor:=coalesce(public.learn_publish_capability(p_subject,'prepare'),false);
  reviewer:=coalesce(public.learn_publish_capability(p_subject,'artifact_review'),false);
  IF v.id IS NULL OR v.state='withdrawn' OR p_part NOT IN ('video','caption','poster') OR
    (CASE WHEN p_read THEN NOT ((editor AND (v.uploaded_by=actor OR v.state<>'draft')) OR (reviewer AND v.state<>'draft'))
      ELSE NOT (editor AND v.uploaded_by=actor AND v.state='draft') END)
  THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT * INTO part FROM public.learn_study_video_parts WHERE version_id=p_id AND learn_study_video_parts.part=p_part;
  IF NOT p_read THEN
    IF part.version_id IS NOT NULL THEN RAISE EXCEPTION 'MEDIA_PART_EXISTS' USING ERRCODE='23505'; END IF;
    RETURN '{}'::jsonb;
  END IF;
  IF part.version_id IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('objectKey',part.object_key,'mime',part.mime,'size',part.size,
    'sha256',part.sha256,'durationMs',v.duration_ms);
END $$;

CREATE FUNCTION public.learn_study_video_store(p_subject text,p_id uuid,p_part text,p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM 1 FROM public.learn_study_video_versions WHERE id=p_id AND subject_id=p_subject FOR UPDATE;
  PERFORM public.learn_study_video_part(p_subject,p_id,p_part,false);
  IF p->>'objectKey' !~ ('^learn/study-uploads/'||p_id::text||'/[a-f0-9-]{36}\.bin$')
  THEN RAISE EXCEPTION 'INVALID_STUDY' USING ERRCODE='22023'; END IF;
  INSERT INTO public.learn_study_video_parts VALUES(p_id,p_part,p->>'objectKey',p->>'mime',(p->>'size')::int,p->>'sha256');
END $$;

CREATE FUNCTION public.learn_study_video_command(p_subject text,p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE action text:=p->>'action'; lesson text:=p->>'lessonId'; actor text:=current_setting('learn.actor_id',true);
  version uuid:=(p->>'versionId')::uuid; v public.learn_study_video_versions; base text; generation uuid;
  head public.learn_study_video_edits; prior public.learn_study_video_edits; target_revision bigint;
  command_id uuid:=(p->>'requestId')::uuid; digest text:=public.learn_publish_hash(p);
  editor boolean; reviewer boolean;
BEGIN
  PERFORM public.learn_assert_actor();
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  editor:=coalesce(public.learn_publish_capability(p_subject,'prepare'),false);
  reviewer:=coalesce(public.learn_publish_capability(p_subject,'artifact_review'),false);
  IF NOT (CASE WHEN action IN ('review','withdraw') THEN reviewer ELSE editor END)
  THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT qa_generation INTO generation FROM public.learn_recovery_boundary WHERE id AND NOT quarantined;

  IF action='create' THEN
    base:=public.learn_study_video_base(p_subject,lesson);
    IF base IS NULL THEN RAISE EXCEPTION 'MEDIA_BASE_CHANGED' USING ERRCODE='23505'; END IF;
    INSERT INTO public.learn_study_video_versions(id,subject_id,lesson_id,base_fingerprint,recovery_generation,uploaded_by)
      VALUES(version,p_subject,lesson,base,generation,actor) ON CONFLICT DO NOTHING;
    IF NOT EXISTS(SELECT 1 FROM public.learn_study_video_versions WHERE id=version AND subject_id=p_subject
      AND lesson_id=lesson AND uploaded_by=actor AND base_fingerprint=base AND recovery_generation=generation)
    THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
    RETURN jsonb_build_object('versionId',version);
  END IF;

  IF action IN ('submit','review','withdraw') THEN
    SELECT * INTO v FROM public.learn_study_video_versions WHERE id=version AND subject_id=p_subject FOR UPDATE;
    IF v.id IS NULL OR (action='submit' AND v.uploaded_by IS DISTINCT FROM actor) OR
       (action IN ('review','withdraw') AND v.uploaded_by=actor)
    THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
    IF action='withdraw' THEN
      IF v.state NOT IN ('approved','withdrawn') THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
      IF v.state='withdrawn' THEN RETURN jsonb_build_object('versionId',version); END IF;
      UPDATE public.learn_study_video_versions SET state='withdrawn' WHERE id=version;
    ELSE
      IF v.recovery_generation IS DISTINCT FROM generation
        OR v.base_fingerprint IS DISTINCT FROM public.learn_study_video_base(p_subject,v.lesson_id)
      THEN RAISE EXCEPTION 'MEDIA_BASE_CHANGED' USING ERRCODE='23505'; END IF;
      IF action='submit' THEN
        IF v.state NOT IN ('draft','submitted') OR
          (SELECT count(*) FROM public.learn_study_video_parts WHERE version_id=version)<>3
        THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
        IF v.state='submitted' THEN RETURN jsonb_build_object('versionId',version); END IF;
        UPDATE public.learn_study_video_versions SET state='submitted' WHERE id=version;
      ELSE
        IF jsonb_typeof(p->'approved') IS DISTINCT FROM 'boolean' OR length(btrim(coalesce(p->>'evidence',''))) NOT BETWEEN 1 AND 1000
          OR ((p->>'approved')::boolean AND coalesce((p->>'durationMs')::integer,0) NOT BETWEEN 1 AND 3600000)
        THEN RAISE EXCEPTION 'INVALID_STUDY' USING ERRCODE='22023'; END IF;
        IF v.state<>'submitted' THEN
          IF v.state=(CASE WHEN (p->>'approved')::boolean THEN 'approved' ELSE 'rejected' END)
            AND v.reviewed_by=actor AND v.evidence=btrim(p->>'evidence')
            AND v.duration_ms IS NOT DISTINCT FROM (p->>'durationMs')::integer
          THEN RETURN jsonb_build_object('versionId',version); END IF;
          RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505';
        END IF;
        UPDATE public.learn_study_video_versions SET state=CASE WHEN (p->>'approved')::boolean THEN 'approved' ELSE 'rejected' END,
          duration_ms=(p->>'durationMs')::integer,reviewed_by=actor,evidence=btrim(p->>'evidence') WHERE id=version;
      END IF;
    END IF;
    INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'study.video.'||action,version::text);
    RETURN jsonb_build_object('versionId',version);
  END IF;

  IF action NOT IN ('attach','rollback') OR command_id IS NULL THEN RAISE EXCEPTION 'INVALID_STUDY' USING ERRCODE='22023'; END IF;
  SELECT * INTO prior FROM public.learn_study_video_edits e WHERE e.request_id=command_id;
  IF FOUND THEN
    IF prior.actor IS DISTINCT FROM actor OR prior.subject_id IS DISTINCT FROM p_subject OR prior.command_digest IS DISTINCT FROM digest
    THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
    RETURN jsonb_build_object('revision',prior.revision,'versionId',prior.version_id);
  END IF;
  base:=public.learn_study_video_base(p_subject,lesson);
  IF base IS NULL THEN RAISE EXCEPTION 'MEDIA_BASE_CHANGED' USING ERRCODE='23505'; END IF;
  SELECT * INTO head FROM public.learn_study_video_edits e
    WHERE e.subject_id=p_subject AND e.lesson_id=lesson ORDER BY e.revision DESC LIMIT 1;
  IF coalesce(head.revision,0) IS DISTINCT FROM (p->>'expectedRevision')::bigint
  THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
  IF action='rollback' THEN
    target_revision:=(p->>'targetRevision')::bigint;
    IF target_revision IS NULL OR target_revision<0 OR target_revision>=coalesce(head.revision,0)
    THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
    IF target_revision>0 THEN
      SELECT e.version_id INTO version FROM public.learn_study_video_edits e
        WHERE e.subject_id=p_subject AND e.lesson_id=lesson AND e.revision=target_revision;
      IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_VERSION_CONFLICT' USING ERRCODE='23505'; END IF;
    ELSE version:=NULL;
    END IF;
  ELSIF version IS NULL THEN RAISE EXCEPTION 'INVALID_STUDY' USING ERRCODE='22023';
  END IF;
  IF version IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learn_study_video_versions
    WHERE id=version AND subject_id=p_subject AND lesson_id=lesson AND state='approved'
      AND base_fingerprint=base AND recovery_generation=generation)
  THEN RAISE EXCEPTION 'MEDIA_NOT_APPROVED' USING ERRCODE='23505'; END IF;
  INSERT INTO public.learn_study_video_edits(subject_id,lesson_id,revision,version_id,action,actor,request_id,command_digest)
    VALUES(p_subject,lesson,coalesce(head.revision,0)+1,version,action,actor,command_id,digest);
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'study.video.'||action,lesson);
  RETURN jsonb_build_object('revision',coalesce(head.revision,0)+1,'versionId',version);
END $$;

CREATE FUNCTION public.learn_study_delivery_read(p_subject text,p_lesson text,p_context jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE base jsonb; attachment jsonb;
BEGIN
  base:=public.learn_study_read(p_subject,p_lesson,p_context);
  IF base->>'status'<>'ready' OR base#>>'{source,lesson,format}'<>'text' THEN RETURN base; END IF;
  IF NOT public.learn_prerequisite_allowed(p_subject,p_lesson,p_context) THEN
    RETURN jsonb_build_object('status','blocked');
  END IF;
  SELECT jsonb_build_object('durationMs',v.duration_ms,
    'fingerprint',public.learn_publish_hash(jsonb_build_array(e.revision,v.id,base->>'fingerprint',
      public.learn_qa_generation(p_context->>'enrollmentId',p_subject))),
    'parts',(SELECT jsonb_object_agg(p.part,jsonb_build_object(
      'objectKey',p.object_key,'mime',p.mime,'size',p.size,'sha256',p.sha256))
      FROM public.learn_study_video_parts p WHERE p.version_id=v.id))
    INTO attachment
  FROM (SELECT * FROM public.learn_study_video_edits WHERE subject_id=p_subject AND lesson_id=p_lesson
    ORDER BY revision DESC LIMIT 1) e
  JOIN public.learn_study_video_versions v ON v.id=e.version_id AND v.state='approved'
    AND v.base_fingerprint=base->>'fingerprint'
  JOIN public.learn_recovery_boundary r ON r.id AND NOT r.quarantined AND r.qa_generation=v.recovery_generation;
  RETURN CASE WHEN attachment IS NULL THEN base ELSE base||jsonb_build_object('attachment',attachment) END;
END $$;

DO $$DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['learn_study_video_versions','learn_study_video_parts','learn_study_video_edits'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);
    EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.learn_study_video_base(text,text),public.learn_study_video_manage(text),
  public.learn_study_video_part(text,uuid,text,boolean),public.learn_study_video_store(text,uuid,text,jsonb),
  public.learn_study_video_command(text,jsonb),public.learn_study_delivery_read(text,text,jsonb) FROM PUBLIC;
COMMIT;
