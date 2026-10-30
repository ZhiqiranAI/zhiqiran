-- Empty-L1 additive schema. Real Web/Push never executes DDL or fixture admission.
BEGIN;
CREATE TABLE public.learn_runtime_boundary(id boolean PRIMARY KEY CHECK(id),allow_local_controlled boolean NOT NULL DEFAULT false);
INSERT INTO public.learn_runtime_boundary VALUES(true,false);
CREATE TABLE public.learn_controlled_courses(subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id),source_subject_id text NOT NULL REFERENCES public.learn_course_source_imports(subject_id),source_digest text NOT NULL,edition_digest text NOT NULL);
CREATE FUNCTION public.learn_controlled_allowed(p_subject text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT NOT EXISTS(SELECT 1 FROM public.learn_controlled_courses WHERE subject_id=p_subject) OR
 (current_setting('learn.runtime_mode',true)='fixture' AND EXISTS(SELECT 1 FROM public.learn_runtime_boundary WHERE id AND allow_local_controlled)
  AND EXISTS(SELECT 1 FROM public.learn_controlled_courses c JOIN public.learn_course_source_imports s ON s.subject_id=c.source_subject_id WHERE c.subject_id=p_subject AND s.manifest_digest=c.source_digest))
$$;
CREATE FUNCTION public.learn_track_controlled_course() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old_scope public.learn_controlled_courses; src jsonb:=NEW.payload->'localSource';
BEGIN
 SELECT * INTO old_scope FROM public.learn_controlled_courses WHERE subject_id=NEW.subject_id;
 IF FOUND OR NEW.payload->'subject'->>'distributionScope'='local_controlled' THEN
  IF current_setting('learn.runtime_mode',true) IS DISTINCT FROM 'fixture' OR NOT EXISTS(SELECT 1 FROM public.learn_runtime_boundary WHERE id AND allow_local_controlled)
   OR NEW.payload->'subject'->>'distributionScope' IS DISTINCT FROM 'local_controlled' OR src IS NULL
   OR NOT EXISTS(SELECT 1 FROM public.learn_course_source_imports WHERE subject_id=src->>'subjectId' AND manifest_digest=src->>'manifestDigest')
   OR src->>'editionDigest' IS NULL OR src->>'editionDigest' !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'LOCAL_CONTROLLED_ONLY' USING ERRCODE='42501'; END IF;
  INSERT INTO public.learn_controlled_courses VALUES(NEW.subject_id,src->>'subjectId',src->>'manifestDigest',src->>'editionDigest')
   ON CONFLICT(subject_id) DO UPDATE SET source_subject_id=excluded.source_subject_id,source_digest=excluded.source_digest,edition_digest=excluded.edition_digest;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_controlled_draft BEFORE INSERT OR UPDATE ON public.learn_subject_drafts FOR EACH ROW EXECUTE FUNCTION public.learn_track_controlled_course();
CREATE FUNCTION public.learn_hold_controlled_candidate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_controlled_courses WHERE subject_id=NEW.subject_id) AND NEW.state<>'stale' AND
 (NOT coalesce(public.learn_controlled_allowed(NEW.subject_id),false) OR NEW.plan->>'target' IS DISTINCT FROM 'trial' OR coalesce(NEW.payload,OLD.payload)->'subject'->>'distributionScope' IS DISTINCT FROM 'local_controlled'
  OR NOT EXISTS(SELECT 1 FROM public.learn_controlled_courses c WHERE c.subject_id=NEW.subject_id AND c.source_digest=coalesce(NEW.payload,OLD.payload)->'localSource'->>'manifestDigest' AND c.edition_digest=coalesce(NEW.payload,OLD.payload)->'localSource'->>'editionDigest')) THEN RAISE EXCEPTION 'LOCAL_CONTROLLED_ONLY' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_controlled_candidate BEFORE INSERT OR UPDATE ON public.learn_publish_candidates FOR EACH ROW EXECUTE FUNCTION public.learn_hold_controlled_candidate();
ALTER FUNCTION public.learn_read_current_course(text,jsonb) RENAME TO learn_read_current_course_before_controlled;
CREATE FUNCTION public.learn_read_current_course(p_subject text,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT coalesce(public.learn_controlled_allowed(p_subject),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN public.learn_read_current_course_before_controlled(p_subject,p_context);
END $$;
ALTER FUNCTION public.learn_resolve_access(text,text,text,jsonb) RENAME TO learn_resolve_access_before_controlled;
CREATE FUNCTION public.learn_resolve_access(p_kind text,p_resource text,p_action text,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; subject text;
BEGIN
 IF p_kind='content' THEN SELECT subject_id INTO subject FROM public.learn_content_items WHERE id=p_resource;
 ELSIF p_kind='object' THEN SELECT subject_id INTO subject FROM public.learn_assets WHERE id=p_resource; END IF;
 IF subject IS NOT NULL AND NOT coalesce(public.learn_controlled_allowed(subject),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN public.learn_resolve_access_before_controlled(p_kind,p_resource,p_action,p_context);
END $$;
-- Checkpoints attest that a teacher inspected an existing learner file. They do
-- not create a release, enrollment, download approval, progress or grade.
CREATE TABLE public.learn_learning_checkpoints(
 session_id text NOT NULL REFERENCES public.learn_sessions(id),enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id),checkpoint_key text NOT NULL,
 subject_id text NOT NULL REFERENCES public.learn_subjects(id),actor_id text NOT NULL REFERENCES public.learn_accounts(user_id),current_digest text NOT NULL,
 file_name text NOT NULL,file_sha256 text NOT NULL CHECK(file_sha256~'^[a-f0-9]{64}$'),request_id text NOT NULL REFERENCES public.learn_classroom_commands(request_id),active boolean NOT NULL DEFAULT true,
 PRIMARY KEY(session_id,enrollment_id,checkpoint_key)
);
CREATE FUNCTION public.learn_checkpoint_current(p_session text,p_enrollment text,p_key text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_learning_checkpoints r JOIN public.learn_sessions s ON s.id=r.session_id JOIN public.learn_subjects c ON c.id=r.subject_id JOIN public.learn_enrollments e ON e.id=r.enrollment_id JOIN public.learn_memberships m ON m.class_id=e.class_id AND m.user_id=e.user_id
  WHERE r.session_id=p_session AND r.enrollment_id=p_enrollment AND r.checkpoint_key=p_key AND r.active AND s.opened AND r.current_digest=c.current_digest AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp() AND public.learn_class_teacher_allowed(s.class_id,r.actor_id))
$$;
CREATE FUNCTION public.learn_checkpoint_rule_ready(p_session text,p_key text,p_context jsonb) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN current_setting('learn.surface',true) IN('teacher','projection') THEN
   EXISTS(SELECT 1 FROM public.learn_enrollments e JOIN public.learn_sessions s ON s.id=p_session JOIN public.learn_memberships m ON m.class_id=e.class_id AND m.user_id=e.user_id WHERE e.class_id=s.class_id AND e.active AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp())
   AND NOT EXISTS(SELECT 1 FROM public.learn_enrollments e JOIN public.learn_sessions s ON s.id=p_session JOIN public.learn_memberships m ON m.class_id=e.class_id AND m.user_id=e.user_id WHERE e.class_id=s.class_id AND e.active AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp() AND NOT public.learn_checkpoint_current(p_session,e.id,p_key))
 ELSE public.learn_checkpoint_current(p_session,p_context->>'enrollmentId',p_key) END
$$;
ALTER FUNCTION public.learn_delivery_binding_allowed(text,jsonb) RENAME TO learn_delivery_binding_allowed_before_checkpoint;
CREATE FUNCTION public.learn_delivery_binding_allowed(p_binding text,p_context jsonb) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_delivery_binding_allowed_before_checkpoint(p_binding,p_context) AND NOT EXISTS(
 SELECT 1 FROM public.learn_access_bindings b JOIN public.learn_current_courses c ON c.subject_id=b.subject_id CROSS JOIN LATERAL jsonb_array_elements(coalesce(c.payload->'deliveryRules','[]')) rule
 WHERE b.id=p_binding AND b.lesson_id=rule->>'lessonId' AND b.stage_key=rule->>'stageKey' AND NOT public.learn_checkpoint_rule_ready(p_context->>'teachingSessionId',rule->>'checkpointKey',p_context))
$$;
ALTER FUNCTION public.learn_classroom_policy(text) RENAME TO learn_classroom_policy_before_checkpoint;
CREATE FUNCTION public.learn_classroom_policy(p_class text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_publish_hash(jsonb_build_array(public.learn_classroom_policy_before_checkpoint(p_class),(SELECT jsonb_agg(to_jsonb(c) ORDER BY c.session_id,c.enrollment_id,c.checkpoint_key) FROM public.learn_learning_checkpoints c JOIN public.learn_sessions s ON s.id=c.session_id WHERE s.class_id=p_class)))
$$;
ALTER FUNCTION public.learn_classroom_context(text) RENAME TO learn_classroom_context_before_checkpoint;
CREATE FUNCTION public.learn_classroom_context(p_class text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 result:=public.learn_classroom_context_before_checkpoint(p_class);
 IF NOT coalesce(public.learn_controlled_allowed(result->>'subjectId'),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN result||jsonb_build_object('checkpointRequirements',(SELECT coalesce(jsonb_agg(jsonb_build_object('sessionId',s.id,'checkpointKey',rule->>'checkpointKey','stageKey',rule->>'stageKey','label',rule->>'label','participants',(SELECT coalesce(jsonb_agg(jsonb_build_object('enrollmentId',e.id,'userId',e.user_id,'saved',public.learn_checkpoint_current(s.id,e.id,rule->>'checkpointKey')) ORDER BY e.id),'[]') FROM public.learn_enrollments e JOIN public.learn_memberships m ON m.user_id=e.user_id AND m.class_id=e.class_id WHERE e.class_id=p_class AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp())) ORDER BY s.id),'[]') FROM public.learn_sessions s JOIN public.learn_current_courses cc ON cc.subject_id=s.subject_id CROSS JOIN LATERAL jsonb_array_elements(coalesce(cc.payload->'deliveryRules','[]')) rule WHERE s.class_id=p_class AND s.lesson_id=rule->>'lessonId'));
END $$;
-- Retire explicit phase grants whenever its prerequisite evidence is retired or
-- replaced. Re-attesting never resurrects an old release.
CREATE FUNCTION public.learn_retire_checkpoint_stage(p_session text,p_key text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 UPDATE public.learn_delivery_grants g SET active=false FROM public.learn_access_bindings b,public.learn_current_courses cc,public.learn_sessions s WHERE g.session_id=p_session AND s.id=p_session AND cc.subject_id=s.subject_id AND b.id=g.binding_id AND EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(cc.payload->'deliveryRules','[]')) r WHERE r->>'lessonId'=b.lesson_id AND r->>'stageKey'=b.stage_key AND r->>'checkpointKey'=p_key);
 UPDATE public.learn_releases g SET active=false FROM public.learn_access_bindings b,public.learn_current_courses cc,public.learn_sessions s WHERE g.session_id=p_session AND s.id=p_session AND cc.subject_id=s.subject_id AND b.id=g.binding_id AND EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(cc.payload->'deliveryRules','[]')) r WHERE r->>'lessonId'=b.lesson_id AND r->>'stageKey'=b.stage_key AND r->>'checkpointKey'=p_key)
$$;
CREATE FUNCTION public.learn_record_checkpoint(p_class text,p jsonb,p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);ses public.learn_sessions;prior public.learn_classroom_commands;hash text:=public.learn_publish_hash(p);rev bigint;result jsonb;digest text;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'teacher' OR NOT public.learn_class_teacher_allowed(p_class,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO ses FROM public.learn_sessions WHERE class_id=p_class AND id=p->>'sessionId' AND opened;
 IF NOT FOUND OR NOT coalesce(public.learn_controlled_allowed(ses.subject_id),false) THEN RAISE EXCEPTION 'SESSION_CLOSED' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.learn_subjects WHERE id=ses.subject_id FOR UPDATE;
 SELECT * INTO prior FROM public.learn_classroom_commands WHERE request_id=p->>'requestId';
 IF FOUND THEN IF prior.actor_id<>actor OR prior.class_id<>p_class OR prior.payload_hash<>hash THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='23505'; END IF; RETURN prior.result; END IF;
 IF p->>'action' IS DISTINCT FROM 'record_checkpoint' OR p->>'attested' IS DISTINCT FROM 'true' OR jsonb_typeof(p->'attested') IS DISTINCT FROM 'boolean' OR p->>'fileSha256' IS NULL OR p->>'fileSha256' !~ '^[a-f0-9]{64}$' OR coalesce(length(p->>'fileName'),0) NOT BETWEEN 1 AND 160 OR p->>'fileName' ~ E'[/\\\\\\r\\n]' OR coalesce(length(p->>'requestId'),0) NOT BETWEEN 1 AND 128 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p) k WHERE k NOT IN('action','requestId','expectedRevision','expectedPolicy','sessionId','enrollmentId','checkpointKey','fileName','fileSha256','attested')) THEN RAISE EXCEPTION 'INVALID_CHECKPOINT' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.learn_enrollments e JOIN public.learn_memberships m ON m.class_id=e.class_id AND m.user_id=e.user_id WHERE e.id=p->>'enrollmentId' AND e.class_id=p_class AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp()) OR NOT EXISTS(SELECT 1 FROM public.learn_current_courses c CROSS JOIN LATERAL jsonb_array_elements(coalesce(c.payload->'deliveryRules','[]')) r WHERE c.subject_id=ses.subject_id AND r->>'lessonId'=ses.lesson_id AND r->>'checkpointKey'=p->>'checkpointKey') THEN RAISE EXCEPTION 'CHECKPOINT_SCOPE' USING ERRCODE='42501'; END IF;
 SELECT current_digest INTO digest FROM public.learn_subjects WHERE id=ses.subject_id;
 SELECT coalesce((SELECT revision FROM public.learn_classroom_revisions WHERE class_id=p_class),0) INTO rev;
 IF (p->>'expectedRevision')::bigint IS DISTINCT FROM rev OR p->>'expectedPolicy' IS DISTINCT FROM public.learn_classroom_policy(p_class) THEN RAISE EXCEPTION 'CLASSROOM_CHANGED' USING ERRCODE='23505'; END IF;
 UPDATE public.learn_classroom_revisions SET revision=revision+1 WHERE class_id=p_class RETURNING revision INTO rev;
 result:=jsonb_build_object('revision',rev,'sessionId',ses.id,'requestId',p->>'requestId','bindingIds','[]'::jsonb,'teacherAttested',true,'checkpointKey',p->>'checkpointKey','enrollmentId',p->>'enrollmentId');
 INSERT INTO public.learn_classroom_commands VALUES(p->>'requestId',actor,p_class,hash,result);
 PERFORM public.learn_retire_checkpoint_stage(ses.id,p->>'checkpointKey');
 INSERT INTO public.learn_learning_checkpoints VALUES(ses.id,p->>'enrollmentId',p->>'checkpointKey',ses.subject_id,actor,digest,p->>'fileName',p->>'fileSha256',p->>'requestId',true)
 ON CONFLICT(session_id,enrollment_id,checkpoint_key) DO UPDATE SET actor_id=excluded.actor_id,current_digest=excluded.current_digest,file_name=excluded.file_name,file_sha256=excluded.file_sha256,request_id=excluded.request_id,active=true;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'classroom.checkpoint.attested',p_id);
 RETURN result;
END $$;
ALTER FUNCTION public.learn_classroom_command(text,jsonb,text) RENAME TO learn_classroom_command_before_checkpoint;
CREATE FUNCTION public.learn_classroom_command(p_class text,p jsonb,p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb;
BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_classes WHERE id=p_class AND NOT coalesce(public.learn_controlled_allowed(subject_id),false)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p->>'action'='release_stage' AND EXISTS(SELECT 1 FROM public.learn_sessions s JOIN public.learn_current_courses c ON c.subject_id=s.subject_id CROSS JOIN LATERAL jsonb_array_elements(coalesce(c.payload->'deliveryRules','[]')) rule WHERE s.id=p->>'sessionId' AND s.class_id=p_class AND s.lesson_id=rule->>'lessonId' AND rule->>'stageKey'=p->>'stageKey' AND NOT public.learn_checkpoint_rule_ready(s.id,rule->>'checkpointKey','{}')) THEN RAISE EXCEPTION 'CHECKPOINT_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN public.learn_classroom_command_before_checkpoint(p_class,p,p_id);
END $$;
CREATE FUNCTION public.learn_retire_learning_checkpoints() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old_data jsonb:=to_jsonb(OLD);new_data jsonb; r record;
BEGIN
 IF TG_OP<>'DELETE' THEN new_data:=to_jsonb(NEW); END IF;
 IF old_data IS NOT DISTINCT FROM new_data THEN RETURN NULL; END IF;
 FOR r IN SELECT cp.* FROM public.learn_learning_checkpoints cp JOIN public.learn_sessions s ON s.id=cp.session_id JOIN public.learn_enrollments e ON e.id=cp.enrollment_id WHERE cp.active AND
 ((TG_TABLE_NAME='learn_sessions' AND s.id=old_data->>'id') OR
  (TG_TABLE_NAME='learn_current_courses' AND cp.subject_id=old_data->>'subject_id') OR
  (TG_TABLE_NAME='learn_memberships' AND e.class_id=old_data->>'class_id' AND e.user_id=old_data->>'user_id') OR
  (TG_TABLE_NAME='learn_enrollments' AND e.id=old_data->>'id') OR
  (TG_TABLE_NAME='learn_class_teachers' AND s.class_id=old_data->>'class_id' AND cp.actor_id=old_data->>'user_id') OR
  (TG_TABLE_NAME='learn_subject_grants' AND cp.subject_id=old_data->>'subject_id' AND cp.actor_id=old_data->>'user_id') OR
  (TG_TABLE_NAME='learn_classes' AND s.class_id=old_data->>'id') OR
  (TG_TABLE_NAME='learn_accounts' AND (e.user_id=old_data->>'user_id' OR cp.actor_id=old_data->>'user_id')))
 LOOP
  UPDATE public.learn_learning_checkpoints SET active=false WHERE session_id=r.session_id AND enrollment_id=r.enrollment_id AND checkpoint_key=r.checkpoint_key;
  PERFORM public.learn_retire_checkpoint_stage(r.session_id,r.checkpoint_key);
 END LOOP;
 RETURN NULL;
END $$;
DO $$DECLARE t text;f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_sessions','learn_current_courses','learn_memberships','learn_enrollments','learn_class_teachers','learn_subject_grants','learn_classes','learn_accounts'] LOOP EXECUTE format('CREATE TRIGGER learn_checkpoint_retire AFTER UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_retire_learning_checkpoints()',t);END LOOP;
 FOREACH t IN ARRAY ARRAY['learn_runtime_boundary','learn_controlled_courses','learn_learning_checkpoints'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);END LOOP;
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('learn_controlled_allowed','learn_track_controlled_course','learn_hold_controlled_candidate','learn_read_current_course','learn_read_current_course_before_controlled','learn_resolve_access','learn_resolve_access_before_controlled','learn_checkpoint_current','learn_checkpoint_rule_ready','learn_delivery_binding_allowed','learn_delivery_binding_allowed_before_checkpoint','learn_classroom_policy','learn_classroom_policy_before_checkpoint','learn_classroom_context','learn_classroom_context_before_checkpoint','learn_retire_checkpoint_stage','learn_record_checkpoint','learn_classroom_command','learn_classroom_command_before_checkpoint','learn_retire_learning_checkpoints') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);END LOOP;
END $$;
COMMIT;
-- Protect management/candidate/preview reads as well as learner byte reads.
BEGIN;
ALTER FUNCTION public.learn_read_course_draft(text) RENAME TO learn_read_course_draft_before_controlled;
CREATE FUNCTION public.learn_read_course_draft(p_subject text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN IF NOT coalesce(public.learn_controlled_allowed(p_subject),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN public.learn_read_course_draft_before_controlled(p_subject);END $$;
ALTER FUNCTION public.learn_publication_context(text) RENAME TO learn_publication_context_before_controlled;
CREATE FUNCTION public.learn_publication_context(p_subject text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN IF NOT coalesce(public.learn_controlled_allowed(p_subject),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN public.learn_publication_context_before_controlled(p_subject);END $$;
ALTER FUNCTION public.learn_preview_publish_candidate(text,text,text) RENAME TO learn_preview_publish_candidate_before_controlled;
CREATE FUNCTION public.learn_preview_publish_candidate(p_id text,p_digest text,p_view text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE subject text;
BEGIN SELECT subject_id INTO subject FROM public.learn_publish_candidates WHERE id=p_id;IF subject IS NOT NULL AND NOT coalesce(public.learn_controlled_allowed(subject),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN public.learn_preview_publish_candidate_before_controlled(p_id,p_digest,p_view);END $$;
ALTER FUNCTION public.learn_file_reviewer(text,text) RENAME TO learn_file_reviewer_before_controlled;
CREATE FUNCTION public.learn_file_reviewer(p_subject text,p_actor text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_file_reviewer_before_controlled(p_subject,p_actor) AND public.learn_controlled_allowed(p_subject)
$$;
DO $$DECLARE f record;role_name text;BEGIN
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname IN('learn_read_course_draft','learn_publication_context','learn_preview_publish_candidate','learn_file_reviewer') OR proname LIKE '%before_controlled' OR proname LIKE '%before_checkpoint') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);
  IF f.sig::text LIKE '%before_%' THEN FOREACH role_name IN ARRAY ARRAY['learn_web_runtime','learn_worker_runtime'] LOOP IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I',f.sig,role_name);END IF;END LOOP;END IF;
 END LOOP;
END $$;
COMMIT;

BEGIN;
ALTER FUNCTION public.learn_review_publish(text,text,text,text,text,boolean,text) RENAME TO learn_review_publish_before_controlled;
CREATE FUNCTION public.learn_review_publish(p_id text,p_digest text,p_kind text,p_target text,p_fp text,p_approved boolean,p_evidence text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_kind='artifact' AND EXISTS(SELECT 1 FROM public.learn_publish_artifact_targets t JOIN public.learn_assets a ON a.id=t.data->>'assetId' JOIN public.learn_controlled_courses c ON c.subject_id=a.subject_id WHERE t.candidate_id=p_id AND t.id=p_target AND a.mime IN('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document')) THEN RAISE EXCEPTION 'CURRENT_FILE_REVIEW_REQUIRED' USING ERRCODE='23514';END IF;
 PERFORM public.learn_review_publish_before_controlled(p_id,p_digest,p_kind,p_target,p_fp,p_approved,p_evidence);
END $$;
REVOKE ALL ON FUNCTION public.learn_review_publish(text,text,text,text,text,boolean,text),public.learn_review_publish_before_controlled(text,text,text,text,text,boolean,text) FROM PUBLIC;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN REVOKE ALL ON FUNCTION public.learn_review_publish_before_controlled(text,text,text,text,text,boolean,text) FROM learn_web_runtime;END IF;END $$;
COMMIT;

BEGIN;
ALTER FUNCTION public.learn_package_input(text,text,bigint) RENAME TO learn_package_input_before_controlled;
CREATE FUNCTION public.learn_package_input(p_id text,p_worker text,p_generation bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item jsonb;items jsonb;result jsonb:='[]'; controlled public.learn_controlled_courses;
BEGIN
 items:=public.learn_package_input_before_controlled(p_id,p_worker,p_generation);
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  SELECT c.* INTO controlled FROM public.learn_controlled_courses c JOIN public.learn_assets a ON a.subject_id=c.subject_id WHERE a.id=item->>'id';
  IF FOUND THEN
   IF NOT coalesce(public.learn_controlled_allowed(controlled.subject_id),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
   item:=jsonb_set(item,'{distribution}',(item->'distribution')||jsonb_build_object('scope','LOCAL_CONTROLLED_ONLY','rights','UNKNOWN_RELEASE_RIGHTS','sourceManifestDigest',controlled.source_digest,'editionDigest',controlled.edition_digest,'notice','仅本地受控使用；外部发布权仍未确认；逐文件批准不授予平台公开发布或转发权；离线文件不自动更新'));
  END IF;
  result:=result||jsonb_build_array(item);
 END LOOP;RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.learn_package_input(text,text,bigint),public.learn_package_input_before_controlled(text,text,bigint) FROM PUBLIC;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN REVOKE ALL ON FUNCTION public.learn_package_input_before_controlled(text,text,bigint) FROM learn_worker_runtime;END IF;END $$;
COMMIT;
