-- Explicit additive forward SQL. No runtime DDL, seed, public object URL or download approval.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_study_media_catalog(
 asset_id text PRIMARY KEY REFERENCES public.learn_assets(id),sha256 text NOT NULL CHECK(sha256~'^[a-f0-9]{64}$'),
 duration_ms integer CHECK(duration_ms BETWEEN 1 AND 3600000),registered_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE IF NOT EXISTS public.learn_study_maps(
 subject_id text NOT NULL REFERENCES public.learn_subjects(id),lesson_id text NOT NULL REFERENCES public.learn_lessons(id),revision bigint NOT NULL,
 manifest jsonb NOT NULL,source_digest text NOT NULL,manifest_digest text NOT NULL,state text NOT NULL CHECK(state IN('validated','held')),PRIMARY KEY(subject_id,lesson_id)
);
CREATE TABLE IF NOT EXISTS public.learn_study_commands(actor_id text NOT NULL,request_id text NOT NULL,request_digest text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id));
CREATE OR REPLACE FUNCTION public.learn_register_study_media(p_asset text,p_sha text,p_duration integer)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM public.learn_assert_actor();
 IF NOT EXISTS(SELECT 1 FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE a.id=p_asset AND a.classification='learner' AND o.owner_scope='course' AND o.state='ready' AND o.sha256=a.current_sha256 AND a.current_sha256=p_sha AND public.learn_course_object_owned(o.object_key,a.subject_id,'learner') AND ((a.mime IN('video/mp4','video/webm') AND a.play_ready AND p_duration>0)OR(a.mime IN('image/png','image/jpeg','text/vtt')AND p_duration IS NULL)))THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 INSERT INTO public.learn_study_media_catalog(asset_id,sha256,duration_ms)VALUES(p_asset,p_sha,p_duration)ON CONFLICT(asset_id)DO UPDATE SET sha256=excluded.sha256,duration_ms=excluded.duration_ms,registered_at=statement_timestamp();
END $$;
CREATE OR REPLACE FUNCTION public.learn_study_refs(p jsonb)RETURNS TABLE(id text)LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT p#>>'{video,posterAssetId}' WHERE p#>>'{video,posterAssetId}' IS NOT NULL
 UNION SELECT v->>'assetId' FROM jsonb_array_elements(coalesce(p#>'{video,segments}','[]'))v
 UNION SELECT v->>'captionAssetId' FROM jsonb_array_elements(coalesce(p#>'{video,segments}','[]'))v
$$;
CREATE OR REPLACE FUNCTION public.learn_study_source(p_subject text,p_lesson text,p_manifest jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE course jsonb;lesson jsonb;body jsonb;assets jsonb;result jsonb;
BEGIN
 SELECT payload INTO course FROM public.learn_current_courses WHERE subject_id=p_subject;
 SELECT l INTO lesson FROM jsonb_array_elements(course->'lessons')l WHERE l->>'id'=p_lesson;
 IF lesson IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 lesson:=jsonb_set(lesson,'{blocks}',coalesce((SELECT jsonb_agg(b ORDER BY b->>'id')FROM jsonb_array_elements(lesson->'blocks')b WHERE b->>'audience'='learner'),'[]'));
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',b->>'id','body',i.body,'digest',i.body_digest,'state',i.site_state,'deleted',i.deleted)ORDER BY b->>'id'),'[]')INTO body FROM jsonb_array_elements(lesson->'blocks')b LEFT JOIN public.learn_content_items i ON i.id=b->>'id' AND i.subject_id=p_subject;
 result:=jsonb_build_object('lesson',lesson,'content',body,'nodes',(SELECT coalesce(jsonb_agg(n ORDER BY n->>'id'),'[]')FROM jsonb_array_elements(course->'nodes')n WHERE n->>'lessonId'=p_lesson),'bindings',(SELECT coalesce(jsonb_agg(to_jsonb(b)ORDER BY b.id),'[]')FROM public.learn_access_bindings b WHERE b.subject_id=p_subject AND b.lesson_id=p_lesson AND b.delivery_mode='self_paced_online' AND b.site_state='published'));
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'sha256',a.current_sha256,'mime',a.mime,'size',o.size,'durationMs',m.duration_ms,'registeredSha256',m.sha256,'ready',coalesce(a.subject_id=p_subject AND a.classification='learner' AND o.state='ready' AND o.sha256=a.current_sha256 AND m.sha256=a.current_sha256 AND public.learn_course_object_owned(o.object_key,p_subject,'learner'),false),'objectKey',a.object_key)ORDER BY r.id),'[]')INTO assets FROM public.learn_study_refs(p_manifest)r LEFT JOIN public.learn_assets a ON a.id=r.id LEFT JOIN public.learn_storage_objects o ON o.object_key=a.object_key LEFT JOIN public.learn_study_media_catalog m ON m.asset_id=a.id;
 RETURN jsonb_build_object('lesson',lesson,'assets',assets,'lessonDigest',encode(sha256(convert_to(result::text,'UTF8')),'hex'),'sourceDigest',encode(sha256(convert_to((result||jsonb_build_object('assets',assets))::text,'UTF8')),'hex'));
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_study_admin(p_subject text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);BEGIN
 PERFORM public.learn_assert_actor();
 IF current_setting('learn.surface',true)<>'management' OR NOT EXISTS(SELECT 1 FROM public.learn_course_editors e JOIN public.learn_accounts a USING(user_id)WHERE e.subject_id=p_subject AND e.user_id=actor AND a.active AND NOT e.revoked AND e.expires_at>statement_timestamp())THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('subjectId',p_subject,'lessons',(SELECT coalesce(jsonb_agg(jsonb_build_object('source',public.learn_study_source(p_subject,l->>'id',coalesce(m.manifest,'{}')),'revision',coalesce(m.revision,0),'manifest',m.manifest,'state',m.state)ORDER BY l->>'id'),'[]')FROM public.learn_current_courses c CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons')l LEFT JOIN public.learn_study_maps m ON m.subject_id=p_subject AND m.lesson_id=l->>'id' WHERE c.subject_id=p_subject),'assets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'sha256',a.current_sha256,'mime',a.mime,'size',o.size,'durationMs',m.duration_ms,'ready',o.state='ready' AND m.sha256=a.current_sha256 AND o.sha256=a.current_sha256)ORDER BY a.id),'[]')FROM public.learn_study_media_catalog m JOIN public.learn_assets a ON a.id=m.asset_id JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE a.subject_id=p_subject AND a.classification='learner'));
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_study_prepare(p_subject text,p_lesson text,p_manifest jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN PERFORM public.learn_study_admin(p_subject);RETURN public.learn_study_source(p_subject,p_lesson,p_manifest);END $$;
CREATE OR REPLACE FUNCTION public.learn_study_apply(p_subject text,p jsonb,p_source text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);prior public.learn_study_commands;m public.learn_study_maps;s jsonb;hash text:=encode(sha256(convert_to(p::text,'UTF8')),'hex');result jsonb;
BEGIN
 PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;PERFORM public.learn_study_admin(p_subject);
 SELECT * INTO prior FROM public.learn_study_commands WHERE actor_id=actor AND request_id=p->>'requestId';
 IF FOUND THEN IF prior.request_digest<>hash THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN prior.response||jsonb_build_object('replayed',true);END IF;
 SELECT * INTO m FROM public.learn_study_maps WHERE subject_id=p_subject AND lesson_id=p->>'lessonId' FOR UPDATE;
 IF coalesce(m.revision,0)IS DISTINCT FROM(p->>'expectedRevision')::bigint THEN RAISE EXCEPTION 'STUDY_CONFLICT' USING ERRCODE='23505';END IF;
 s:=public.learn_study_source(p_subject,p->>'lessonId',p->'manifest');
 IF s->>'lessonDigest' IS DISTINCT FROM p->>'expectedLessonDigest' OR s->>'sourceDigest' IS DISTINCT FROM p_source OR jsonb_typeof(p->'manifest')<>'object' OR p#>>'{manifest,schema}'<>'lesson-study-v1' OR EXISTS(SELECT 1 FROM jsonb_array_elements(s->'assets')a WHERE NOT(a->>'ready')::boolean)THEN RAISE EXCEPTION 'STUDY_SOURCE_CHANGED' USING ERRCODE='23505';END IF;
 INSERT INTO public.learn_study_maps VALUES(p_subject,p->>'lessonId',coalesce(m.revision,0)+1,p->'manifest',p_source,encode(sha256(convert_to((p->'manifest')::text||p_source||(coalesce(m.revision,0)+1)::text,'UTF8')),'hex'),'validated')ON CONFLICT(subject_id,lesson_id)DO UPDATE SET revision=excluded.revision,manifest=excluded.manifest,source_digest=excluded.source_digest,manifest_digest=excluded.manifest_digest,state='validated' RETURNING * INTO m;
 result:=jsonb_build_object('revision',m.revision,'fingerprint',m.manifest_digest);INSERT INTO public.learn_study_commands VALUES(actor,p->>'requestId',hash,result);INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)VALUES(actor,'study.validate',p->>'lessonId');RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.learn_study_read(p_subject text,p_lesson text,p_context jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE m public.learn_study_maps;s jsonb;b jsonb;video text;BEGIN
 PERFORM public.learn_assert_actor();
 IF current_setting('learn.surface',true)<>'learner' OR p_context->>'kind' IS DISTINCT FROM 'self_paced' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_context)k WHERE k NOT IN('kind','enrollmentId'))THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 PERFORM public.learn_read_current_course(p_subject,p_context);
 SELECT * INTO m FROM public.learn_study_maps WHERE subject_id=p_subject AND lesson_id=p_lesson;
 s:=public.learn_study_source(p_subject,p_lesson,coalesce(m.manifest,'{}'));
 IF m.lesson_id IS NULL THEN RETURN jsonb_build_object('status','unconfigured');END IF;
 IF m.state<>'validated' OR m.source_digest<>s->>'sourceDigest' OR m.manifest_digest<>encode(sha256(convert_to(m.manifest::text||m.source_digest||m.revision::text,'UTF8')),'hex')THEN RETURN jsonb_build_object('status','mismatch');END IF;
 FOR b IN SELECT value FROM jsonb_array_elements(s#>'{lesson,blocks}')LOOP
  BEGIN PERFORM public.learn_resolve_access('content',b->>'id','read',p_context);EXCEPTION WHEN insufficient_privilege THEN RETURN jsonb_build_object('status','blocked');END;
 END LOOP;
 IF m.manifest?'video' THEN
  SELECT a.id INTO video FROM public.learn_access_bindings a WHERE a.subject_id=p_subject AND a.lesson_id=p_lesson AND a.asset_id=m.manifest#>>'{video,segments,0,assetId}' AND a.purpose='play' AND a.delivery_mode='self_paced_online' AND a.site_state='published' LIMIT 1;
  IF video IS NULL THEN RETURN jsonb_build_object('status','blocked');END IF;
  BEGIN PERFORM public.learn_resolve_access('object',m.manifest#>>'{video,segments,0,assetId}','play',p_context||jsonb_build_object('bindingId',video));EXCEPTION WHEN insufficient_privilege THEN RETURN jsonb_build_object('status','blocked');END;
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(s->'assets')a WHERE NOT(a->>'ready')::boolean)THEN RETURN jsonb_build_object('status','mismatch');END IF;
 RETURN jsonb_build_object('status','ready','manifest',m.manifest,'revision',m.revision,'fingerprint',m.manifest_digest,'source',s);
END $$;
CREATE OR REPLACE FUNCTION public.learn_study_task_access(p_subject text,p_lesson text,p_context jsonb,p_fingerprint text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb;BEGIN
 r:=public.learn_study_read(p_subject,p_lesson,p_context);IF r->>'status'<>'ready' OR r->>'fingerprint' IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION 'STUDY_TASK_BLOCKED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('lessonId',p_lesson,'fingerprint',p_fingerprint,'unit',r#>'{source,lesson,unit}','kind','task-brief-only','outcome','NOT_ASSESSED');
END $$;
CREATE OR REPLACE FUNCTION public.learn_study_recovery_stop()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN IF NEW.quarantined THEN UPDATE public.learn_study_maps SET state='held',revision=revision+1;END IF;RETURN NULL;END $$;
DROP TRIGGER IF EXISTS learn_study_recovery_stop ON public.learn_recovery_boundary;
CREATE TRIGGER learn_study_recovery_stop AFTER UPDATE ON public.learn_recovery_boundary FOR EACH ROW EXECUTE FUNCTION public.learn_study_recovery_stop();
-- Persistent invalidation prevents A->B->A content/asset edits from reviving an old approval.
CREATE OR REPLACE FUNCTION public.learn_study_invalidate()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE oldrow jsonb:=CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD)END;newrow jsonb:=CASE WHEN TG_OP='DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW)END;sub text;lesson jsonb;
BEGIN
 IF TG_OP='UPDATE' AND oldrow=newrow THEN RETURN NULL;END IF;
 IF TG_TABLE_NAME='learn_current_courses' THEN
  sub:=coalesce(newrow->>'subject_id',oldrow->>'subject_id');
  IF oldrow#>'{payload,nodes}' IS DISTINCT FROM newrow#>'{payload,nodes}' THEN UPDATE public.learn_study_maps SET state='held',revision=revision+1 WHERE subject_id=sub;
  ELSE FOR lesson IN SELECT value FROM jsonb_array_elements(oldrow#>'{payload,lessons}')LOOP
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(newrow#>'{payload,lessons}')n WHERE n=lesson) THEN UPDATE public.learn_study_maps SET state='held',revision=revision+1 WHERE subject_id=sub AND lesson_id=lesson->>'id';END IF;
  END LOOP;END IF;
 ELSIF TG_TABLE_NAME='learn_content_items' THEN
  UPDATE public.learn_study_maps m SET state='held',revision=revision+1 WHERE EXISTS(SELECT 1 FROM public.learn_current_courses c CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons')l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks')b WHERE c.subject_id=m.subject_id AND l->>'id'=m.lesson_id AND b->>'id'=coalesce(newrow->>'id',oldrow->>'id'));
 ELSIF TG_TABLE_NAME='learn_access_bindings' THEN UPDATE public.learn_study_maps SET state='held',revision=revision+1 WHERE subject_id=coalesce(newrow->>'subject_id',oldrow->>'subject_id')AND lesson_id=coalesce(newrow->>'lesson_id',oldrow->>'lesson_id');
 ELSIF TG_TABLE_NAME='learn_storage_objects' THEN
  UPDATE public.learn_study_maps m SET state='held',revision=revision+1 WHERE EXISTS(SELECT 1 FROM public.learn_study_refs(m.manifest)r JOIN public.learn_assets a ON a.id=r.id WHERE a.object_key=coalesce(newrow->>'object_key',oldrow->>'object_key'));
 ELSE UPDATE public.learn_study_maps m SET state='held',revision=revision+1 WHERE EXISTS(SELECT 1 FROM public.learn_study_refs(m.manifest)r WHERE r.id=coalesce(newrow->>'asset_id',oldrow->>'asset_id',newrow->>'id',oldrow->>'id'));
 END IF;RETURN NULL;
END $$;
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['learn_current_courses','learn_content_items','learn_access_bindings','learn_assets','learn_storage_objects','learn_study_media_catalog']LOOP EXECUTE format('DROP TRIGGER IF EXISTS learn_study_invalidate ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_study_invalidate AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_study_invalidate()',t);END LOOP;END $$;
REVOKE ALL ON FUNCTION public.learn_study_prepare(text,text,jsonb),public.learn_study_invalidate() FROM PUBLIC;
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['learn_study_media_catalog','learn_study_maps','learn_study_commands']LOOP
 EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);
 EXECUTE format('DROP TRIGGER IF EXISTS learn_security_journal ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);
END LOOP;END $$;
REVOKE ALL ON FUNCTION public.learn_register_study_media(text,text,integer),public.learn_study_refs(jsonb),public.learn_study_source(text,text,jsonb),public.learn_study_admin(text),public.learn_study_apply(text,jsonb,text),public.learn_study_read(text,text,jsonb),public.learn_study_task_access(text,text,jsonb,text),public.learn_study_recovery_stop() FROM PUBLIC;
COMMIT;
