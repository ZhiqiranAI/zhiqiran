-- Explicit empty-database initialization, applied by an independent DB owner.
-- Web startup never executes this SQL. Draft import never publishes content.
BEGIN;
CREATE TABLE public.learn_course_creators (
 user_id text PRIMARY KEY REFERENCES public.learn_accounts(user_id), expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE public.learn_course_editors (
 user_id text NOT NULL REFERENCES public.learn_accounts(user_id), subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false, PRIMARY KEY(user_id,subject_id)
);
CREATE TABLE public.learn_subject_drafts (
 subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id), payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),
 draft_digest text NOT NULL CHECK(draft_digest ~ '^[a-f0-9]{64}$'), edited_by text NOT NULL REFERENCES public.learn_accounts(user_id), updated_at timestamptz NOT NULL DEFAULT now()
);
-- Identity registry retains no body or content history; removed IDs remain reserved.
CREATE TABLE public.learn_course_ids (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 kind text NOT NULL CHECK(kind IN ('lesson','node','block')), restricted boolean NOT NULL
);
-- Empty until F03-02's reviewed atomic publish path. No history or per-class copy.
CREATE TABLE public.learn_current_courses (
 subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id), payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),
 content_digest text NOT NULL CHECK(content_digest ~ '^[a-f0-9]{64}$')
);
CREATE FUNCTION public.learn_import_course(p_payload jsonb,p_digest text,p_expected text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); subject text:=p_payload->'subject'->>'id'; old public.learn_subject_drafts; b jsonb; prior public.learn_course_ids;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR
 NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN
 RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF subject IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR p_payload->>'schemaVersion' IS DISTINCT FROM '1' THEN
 RAISE EXCEPTION 'INVALID_COURSE' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.learn_subjects WHERE id=subject) THEN
  IF NOT EXISTS(SELECT 1 FROM public.learn_course_creators WHERE user_id=actor AND NOT revoked AND expires_at>statement_timestamp()) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  INSERT INTO public.learn_subjects VALUES(subject,p_payload->'subject'->>'title','unpublished') ON CONFLICT DO NOTHING;
  INSERT INTO public.learn_course_editors SELECT actor,subject,expires_at,false FROM public.learn_course_creators WHERE user_id=actor AND NOT revoked AND expires_at>statement_timestamp() ON CONFLICT DO NOTHING;
 END IF;
 PERFORM 1 FROM public.learn_subjects WHERE id=subject FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.learn_course_editors WHERE user_id=actor AND subject_id=subject AND NOT revoked AND expires_at>statement_timestamp()) THEN
  RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.learn_subject_drafts WHERE subject_id=subject;
 IF (FOUND AND p_expected IS DISTINCT FROM old.draft_digest) OR (NOT FOUND AND p_expected IS NOT NULL) THEN
  RAISE EXCEPTION 'DRAFT_CONFLICT' USING ERRCODE='23505'; END IF;
 -- Reserve stable identities across replacements/removal/readdition, not just
 -- between adjacent work drafts. Restricted identities can never be downgraded.
 FOR b IN
  SELECT jsonb_build_object('id',lesson->>'id','kind','lesson','restricted',false) FROM jsonb_array_elements(p_payload->'lessons') AS lessons(lesson)
  UNION ALL SELECT jsonb_build_object('id',node->>'id','kind','node','restricted',node->>'audience'='teacher') FROM jsonb_array_elements(p_payload->'nodes') AS nodes(node)
  UNION ALL SELECT jsonb_build_object('id',block->>'id','kind','block','restricted',block->>'audience'<>'learner') FROM jsonb_array_elements(p_payload->'lessons') AS lessons(lesson) CROSS JOIN LATERAL jsonb_array_elements(lesson->'blocks') AS blocks(block)
 LOOP
  SELECT * INTO prior FROM public.learn_course_ids WHERE id=b->>'id';
  IF FOUND AND (prior.subject_id<>subject OR prior.kind<>b->>'kind' OR (prior.restricted AND NOT (b->>'restricted')::boolean)) THEN
   RAISE EXCEPTION 'STABLE_ID_CONFLICT' USING ERRCODE='23514'; END IF;
  INSERT INTO public.learn_course_ids VALUES(b->>'id',subject,b->>'kind',(b->>'restricted')::boolean)
  ON CONFLICT(id) DO UPDATE SET restricted=public.learn_course_ids.restricted OR EXCLUDED.restricted;
 END LOOP;
 INSERT INTO public.learn_subject_drafts(subject_id,payload,draft_digest,edited_by) VALUES(subject,p_payload,p_digest,actor)
 ON CONFLICT(subject_id) DO UPDATE SET payload=EXCLUDED.payload,draft_digest=EXCLUDED.draft_digest,edited_by=EXCLUDED.edited_by,updated_at=statement_timestamp();
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'course.draft.import',subject);
END $$;
CREATE FUNCTION public.learn_read_course_draft(p_subject text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) OR
 NOT (EXISTS(SELECT 1 FROM public.learn_course_editors WHERE user_id=actor AND subject_id=p_subject AND NOT revoked AND expires_at>statement_timestamp()) OR
 EXISTS(SELECT 1 FROM public.learn_subject_grants WHERE user_id=actor AND subject_id=p_subject AND surface='management' AND capability='preview' AND NOT revoked AND expires_at>statement_timestamp())) THEN
  RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('payload',payload,'digest',draft_digest) INTO result FROM public.learn_subject_drafts WHERE subject_id=p_subject;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_read_current_course(p_subject text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); surf text:=current_setting('learn.surface',true); result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN
 RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF surf='projection' THEN
  IF p_context->>'kind' IS DISTINCT FROM 'cohort' OR NOT public.learn_class_teacher_allowed(p_context->>'classId',actor) OR NOT EXISTS(SELECT 1 FROM public.learn_sessions WHERE id=p_context->>'teachingSessionId' AND class_id=p_context->>'classId' AND subject_id=p_subject AND opened) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 ELSIF surf='teacher' THEN
  IF NOT EXISTS(SELECT 1 FROM public.learn_subject_grants WHERE user_id=actor AND subject_id=p_subject AND surface='teacher' AND capability='read' AND NOT revoked AND expires_at>statement_timestamp()) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 ELSIF surf='learner' THEN
  IF NOT EXISTS(SELECT 1 FROM public.learn_enrollments e LEFT JOIN public.learn_classes c ON c.id=e.class_id LEFT JOIN public.learn_memberships m ON m.class_id=c.id AND m.user_id=e.user_id
   WHERE e.id=p_context->>'enrollmentId' AND e.user_id=actor AND e.subject_id=p_subject AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND
    ((e.mode='self_paced_online' AND p_context->>'kind'='self_paced') OR
    (e.mode='offline_cohort' AND p_context->>'kind'='cohort' AND e.class_id=p_context->>'classId' AND m.active AND m.access_until>statement_timestamp() AND c.access_until>statement_timestamp() AND (c.state='active' OR c.alumni_access_enabled)))) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 ELSE RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT payload INTO result FROM public.learn_current_courses WHERE subject_id=p_subject;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_read_course_block(p_id text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 RETURN public.learn_resolve_access('content',p_id,'read',p_context);
EXCEPTION WHEN insufficient_privilege THEN RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.learn_read_course_block(text,jsonb) FROM PUBLIC;
CREATE FUNCTION public.learn_course_management_index()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); creator boolean; subjects jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN
 RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.learn_course_creators WHERE user_id=actor AND NOT revoked AND expires_at>statement_timestamp()) INTO creator;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'draftDigest',d.draft_digest) ORDER BY s.id),'[]'::jsonb) INTO subjects
 FROM public.learn_subjects s LEFT JOIN public.learn_subject_drafts d ON d.subject_id=s.id
 WHERE EXISTS(SELECT 1 FROM public.learn_course_editors e WHERE e.user_id=actor AND e.subject_id=s.id AND NOT e.revoked AND e.expires_at>statement_timestamp());
 IF NOT creator AND subjects='[]'::jsonb THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('canCreate',creator,'subjects',subjects);
END $$;
REVOKE ALL ON FUNCTION public.learn_course_management_index() FROM PUBLIC;
ALTER TABLE public.learn_course_creators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_course_editors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_course_ids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_subject_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_current_courses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.learn_course_ids,public.learn_course_creators,public.learn_course_editors,public.learn_subject_drafts,public.learn_current_courses FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_import_course(jsonb,text,text),public.learn_read_course_draft(text),public.learn_read_current_course(text,jsonb) FROM PUBLIC;
COMMIT;
