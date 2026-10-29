-- Independent empty-L1 initialization. No runtime DDL, real services or migration history.
BEGIN;
-- Tombstone survives binding deletion/reinsertion: old identity never resets to 1.
CREATE TABLE public.learn_delivery_epochs(binding_id text PRIMARY KEY,generation bigint NOT NULL CHECK(generation>0),ever_published boolean NOT NULL);
INSERT INTO public.learn_delivery_epochs SELECT id,1,site_state='published' FROM public.learn_access_bindings;
CREATE TABLE public.learn_session_details(session_id text PRIMARY KEY REFERENCES public.learn_sessions(id),title text NOT NULL,scheduled_at timestamptz NOT NULL);
CREATE TABLE public.learn_classroom_revisions(class_id text PRIMARY KEY REFERENCES public.learn_classes(id),revision bigint NOT NULL DEFAULT 0);
CREATE TABLE public.learn_classroom_commands(request_id text PRIMARY KEY,actor_id text NOT NULL REFERENCES public.learn_accounts(user_id),class_id text NOT NULL REFERENCES public.learn_classes(id),payload_hash text NOT NULL,result jsonb NOT NULL);
CREATE TABLE public.learn_delivery_events(
 id text PRIMARY KEY,request_id text NOT NULL UNIQUE REFERENCES public.learn_classroom_commands(request_id),actor_id text NOT NULL REFERENCES public.learn_accounts(user_id),
 session_id text NOT NULL REFERENCES public.learn_sessions(id),action text NOT NULL,binding_ids jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learn_delivery_grants(
 id text PRIMARY KEY,session_id text NOT NULL REFERENCES public.learn_sessions(id),binding_id text NOT NULL,generation bigint NOT NULL,
 active boolean NOT NULL,request_id text NOT NULL REFERENCES public.learn_classroom_commands(request_id),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX learn_delivery_one_current ON public.learn_delivery_grants(session_id,binding_id) WHERE active;
CREATE FUNCTION public.learn_retire_delivery(p_binding text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE public.learn_delivery_epochs SET generation=generation+1 WHERE binding_id=p_binding AND ever_published;
 UPDATE public.learn_delivery_grants SET active=false WHERE binding_id=p_binding AND active;
 UPDATE public.learn_releases SET active=false WHERE binding_id=p_binding AND active;
END $$;
CREATE FUNCTION public.learn_delivery_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old_data jsonb; new_data jsonb; b record; item jsonb;
BEGIN
 IF TG_OP<>'INSERT' THEN old_data:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN new_data:=to_jsonb(NEW); END IF;
 IF TG_TABLE_NAME='learn_access_bindings' THEN
  IF TG_OP='INSERT' THEN
   INSERT INTO public.learn_delivery_epochs VALUES(NEW.id,1,NEW.site_state='published') ON CONFLICT(binding_id) DO UPDATE SET generation=learn_delivery_epochs.generation+1,ever_published=learn_delivery_epochs.ever_published OR excluded.ever_published;
  ELSIF TG_OP='DELETE' THEN PERFORM public.learn_retire_delivery(OLD.id);
  ELSE
   IF (old_data-'personal_condition') IS DISTINCT FROM (new_data-'personal_condition') OR OLD.personal_condition IS DISTINCT FROM NEW.personal_condition THEN
    PERFORM public.learn_retire_delivery(OLD.id);
   END IF;
   UPDATE public.learn_delivery_epochs SET ever_published=ever_published OR NEW.site_state='published' WHERE binding_id=NEW.id;
  END IF;
 ELSIF TG_TABLE_NAME='learn_sessions' THEN
  IF OLD.opened AND NOT NEW.opened THEN
   UPDATE public.learn_delivery_grants SET active=false WHERE session_id=OLD.id AND active;
   UPDATE public.learn_releases SET active=false WHERE session_id=OLD.id AND active;
  END IF;
 ELSIF TG_TABLE_NAME='learn_releases' THEN
  IF NOT OLD.active AND NEW.active THEN RAISE EXCEPTION 'RETIRED_RELEASE' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='learn_nodes' THEN
  IF TG_OP='UPDATE' AND (OLD.parent_id,OLD.hidden) IS NOT DISTINCT FROM (NEW.parent_id,NEW.hidden) THEN RETURN NEW; END IF;
  item:=coalesce(new_data,old_data);
  FOR b IN WITH RECURSIVE affected AS(SELECT item->>'id' id UNION SELECT n.id FROM public.learn_nodes n JOIN affected a ON n.parent_id=a.id)
   SELECT bind.id FROM public.learn_access_bindings bind WHERE bind.node_id IN(SELECT id FROM affected) LOOP PERFORM public.learn_retire_delivery(b.id); END LOOP;
 ELSE
  IF TG_TABLE_NAME='learn_assets' AND TG_OP='UPDATE' AND jsonb_build_array(old_data->'current_sha256',old_data->'object_key',old_data->'classification',old_data->'mime') IS NOT DISTINCT FROM jsonb_build_array(new_data->'current_sha256',new_data->'object_key',new_data->'classification',new_data->'mime') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME='learn_content_items' AND TG_OP='UPDATE' AND jsonb_build_array(old_data->'classification',old_data->'site_state',old_data->'deleted') IS NOT DISTINCT FROM jsonb_build_array(new_data->'classification',new_data->'site_state',new_data->'deleted') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME='learn_storage_objects' AND TG_OP='UPDATE' AND jsonb_build_array(old_data->'state',old_data->'sha256',old_data->'owner_scope',old_data->'owner_id') IS NOT DISTINCT FROM jsonb_build_array(new_data->'state',new_data->'sha256',new_data->'owner_scope',new_data->'owner_id') THEN RETURN NEW; END IF;
  item:=coalesce(new_data,old_data);
  FOR b IN SELECT bind.id FROM public.learn_access_bindings bind WHERE
   (TG_TABLE_NAME='learn_assets' AND bind.asset_id=item->>'id') OR
   (TG_TABLE_NAME='learn_content_items' AND bind.content_id=item->>'id') OR
   (TG_TABLE_NAME='learn_storage_objects' AND bind.asset_id IN(SELECT a.id FROM public.learn_assets a WHERE a.object_key=item->>'object_key')) LOOP PERFORM public.learn_retire_delivery(b.id); END LOOP;
 END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER learn_delivery_binding_changed AFTER INSERT OR UPDATE OR DELETE ON public.learn_access_bindings FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE TRIGGER learn_delivery_session_closed AFTER UPDATE ON public.learn_sessions FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE TRIGGER learn_delivery_no_revival BEFORE UPDATE ON public.learn_releases FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE TRIGGER learn_delivery_node_changed AFTER UPDATE OR DELETE ON public.learn_nodes FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE TRIGGER learn_delivery_asset_changed AFTER UPDATE OR DELETE ON public.learn_assets FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE TRIGGER learn_delivery_content_changed AFTER UPDATE OR DELETE ON public.learn_content_items FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE TRIGGER learn_delivery_object_changed AFTER UPDATE OR DELETE ON public.learn_storage_objects FOR EACH ROW EXECUTE FUNCTION public.learn_delivery_changed();
CREATE FUNCTION public.learn_delivery_binding_allowed(p_binding text,p_context jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_access_bindings b JOIN public.learn_delivery_epochs e ON e.binding_id=b.id JOIN public.learn_sessions s ON s.id=p_context->>'teachingSessionId'
 WHERE b.id=p_binding AND b.site_state='published' AND b.access_scope='learner_delivery' AND b.delivery_mode='offline_cohort' AND b.audience='learner' AND s.opened AND s.class_id=p_context->>'classId' AND s.lesson_id=b.lesson_id AND s.offering_id=b.offering_id AND
 (EXISTS(SELECT 1 FROM public.learn_delivery_grants g WHERE g.session_id=s.id AND g.binding_id=b.id AND g.generation=e.generation AND g.active) OR
 (e.generation=1 AND NOT EXISTS(SELECT 1 FROM public.learn_delivery_grants g WHERE g.session_id=s.id AND g.binding_id=b.id) AND
  (b.release_mode='inherit_lesson' OR EXISTS(SELECT 1 FROM public.learn_releases r WHERE r.session_id=s.id AND r.binding_id=b.id AND r.release_nonce=b.release_nonce AND r.active)))))
$$;
CREATE FUNCTION public.learn_delivery_visible(p_binding text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_access_bindings b LEFT JOIN public.learn_content_items i ON i.id=b.content_id LEFT JOIN public.learn_assets a ON a.id=b.asset_id LEFT JOIN public.learn_storage_objects o ON o.object_key=a.object_key
 WHERE b.id=p_binding AND b.site_state='published' AND b.audience='learner' AND b.delivery_mode='offline_cohort' AND
 ((i.classification='learner' AND i.site_state IN('published','trial') AND NOT i.deleted) OR (a.classification='learner' AND o.state='ready' AND o.sha256=a.current_sha256)) AND
 EXISTS(WITH RECURSIVE path AS(SELECT n.*,ARRAY[n.id] seen,false cycle FROM public.learn_nodes n WHERE n.id=b.node_id UNION ALL SELECT n.*,p.seen||n.id,n.id=ANY(p.seen) FROM public.learn_nodes n JOIN path p ON p.parent_id=n.id WHERE NOT p.cycle) SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle) AND bool_or(parent_id IS NULL)))
$$;
CREATE FUNCTION public.learn_delivery_download_approved(p_binding text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_access_bindings b JOIN public.learn_download_targets t ON t.binding_id=b.id JOIN public.learn_download_approvals a ON a.target_id=t.id AND a.approval_nonce=t.approval_nonce JOIN public.learn_assets f ON f.id=b.asset_id
 WHERE b.id=p_binding AND t.active AND a.approved AND t.file_sha256=f.current_sha256 AND t.condition_digest=b.condition_digest)
$$;
CREATE FUNCTION public.learn_delivery_required_ready(p_class text,p_lesson text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT NOT EXISTS(SELECT 1 FROM public.learn_classes c JOIN public.learn_current_courses course ON course.subject_id=c.subject_id CROSS JOIN LATERAL jsonb_array_elements(course.payload->'lessons') l CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(l->'requirements'->'assets','[]')) a(id)
 WHERE c.id=p_class AND l->>'id'=p_lesson AND NOT EXISTS(SELECT 1 FROM public.learn_access_bindings b WHERE b.lesson_id=p_lesson AND b.offering_id=c.offering_id AND b.asset_id=a.id AND b.release_mode='inherit_lesson' AND b.purpose='download' AND public.learn_delivery_visible(b.id) AND public.learn_delivery_download_approved(b.id)))
$$;
CREATE FUNCTION public.learn_classroom_policy(p_class text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_publish_hash(jsonb_build_object('class',to_jsonb(c),'current',s.current_digest,
 'bindings',(SELECT jsonb_agg(jsonb_build_array(to_jsonb(b),e.generation,public.learn_delivery_visible(b.id),public.learn_delivery_download_approved(b.id)) ORDER BY b.id) FROM public.learn_access_bindings b JOIN public.learn_delivery_epochs e ON e.binding_id=b.id WHERE b.subject_id=c.subject_id AND b.offering_id=c.offering_id),
 'sessions',(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM public.learn_sessions x WHERE x.class_id=c.id),
 'grants',(SELECT jsonb_agg(to_jsonb(g) ORDER BY g.id) FROM public.learn_delivery_grants g JOIN public.learn_sessions x ON x.id=g.session_id WHERE x.class_id=c.id)))
 FROM public.learn_classes c JOIN public.learn_subjects s ON s.id=c.subject_id WHERE c.id=p_class
$$;
CREATE FUNCTION public.learn_classroom_context(p_class text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); cls public.learn_classes; result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'teacher' OR NOT public.learn_class_teacher_allowed(p_class,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO cls FROM public.learn_classes WHERE id=p_class;
 SELECT jsonb_build_object('classId',cls.id,'classTitle',coalesce(d.title,cls.id),'subjectId',cls.subject_id,'currentDigest',s.current_digest,
 'revision',coalesce(r.revision,0),'policyFingerprint',public.learn_classroom_policy(cls.id),
 'lessons',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',coalesce((SELECT value->>'title' FROM jsonb_array_elements(cc.payload->'lessons') WHERE value->>'id'=l.id),l.id),'requiredInputsReady',public.learn_delivery_required_ready(cls.id,l.id)) ORDER BY l.id),'[]') FROM public.learn_lessons l LEFT JOIN public.learn_current_courses cc ON cc.subject_id=l.subject_id WHERE l.subject_id=cls.subject_id AND EXISTS(SELECT 1 FROM public.learn_access_bindings b WHERE b.lesson_id=l.id AND b.offering_id=cls.offering_id AND public.learn_delivery_visible(b.id))),
 'bindings',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'lessonId',b.lesson_id,'targetId',coalesce(b.content_id,b.asset_id),'title',coalesce((SELECT bl->>'title' FROM public.learn_current_courses cc CROSS JOIN LATERAL jsonb_array_elements(cc.payload->'lessons') l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks') bl WHERE cc.subject_id=cls.subject_id AND bl->>'id'=b.content_id),b.asset_id,b.content_id),'kind',CASE WHEN b.asset_id IS NULL THEN 'content' ELSE 'object' END,'purpose',b.purpose,'releaseMode',b.release_mode,'stageKey',CASE WHEN b.release_mode='manual_stage' THEN coalesce(b.stage_key,b.id) END,'generation',e.generation,'downloadApproved',public.learn_delivery_download_approved(b.id)) ORDER BY b.id),'[]') FROM public.learn_access_bindings b JOIN public.learn_delivery_epochs e ON e.binding_id=b.id WHERE b.subject_id=cls.subject_id AND b.offering_id=cls.offering_id AND public.learn_delivery_visible(b.id)),
 'sessions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'lessonId',x.lesson_id,'title',coalesce(sd.title,x.id),'scheduledAt',sd.scheduled_at,'opened',x.opened,
  'releasedBindingIds',(SELECT coalesce(jsonb_agg(b.id ORDER BY b.id),'[]') FROM public.learn_access_bindings b WHERE b.offering_id=cls.offering_id AND b.lesson_id=x.lesson_id AND public.learn_delivery_visible(b.id) AND public.learn_delivery_binding_allowed(b.id,jsonb_build_object('classId',cls.id,'teachingSessionId',x.id)))) ORDER BY x.id),'[]') FROM public.learn_sessions x LEFT JOIN public.learn_session_details sd ON sd.session_id=x.id WHERE x.class_id=cls.id),
 'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'action',e.action,'actorId',e.actor_id,'sessionId',e.session_id,'bindingIds',e.binding_ids,'createdAt',e.created_at) ORDER BY e.created_at,e.id),'[]') FROM public.learn_delivery_events e JOIN public.learn_sessions x ON x.id=e.session_id WHERE x.class_id=cls.id)
 ) INTO result FROM public.learn_subjects s LEFT JOIN public.learn_class_details d ON d.class_id=cls.id LEFT JOIN public.learn_classroom_revisions r ON r.class_id=cls.id WHERE s.id=cls.subject_id;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_classroom_command(p_class text,p jsonb,p_session_id text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); cls public.learn_classes; old public.learn_classroom_commands; rev bigint;
 action text:=p->>'action'; v_request text:=p->>'requestId'; v_session text:=p->>'sessionId'; v_hash text:=public.learn_publish_hash(p); binds jsonb:='[]'; grant_row record; result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'teacher' OR NOT public.learn_class_teacher_allowed(p_class,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO cls FROM public.learn_classes WHERE id=p_class;
 PERFORM 1 FROM public.learn_subjects WHERE id=cls.subject_id FOR UPDATE;
 SELECT * INTO old FROM public.learn_classroom_commands WHERE request_id=v_request;
 IF FOUND THEN
  IF old.actor_id<>actor OR old.class_id<>p_class OR old.payload_hash<>v_hash THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='23505'; END IF;
  RETURN old.result;
 END IF;
 IF v_request IS NULL OR length(v_request) NOT BETWEEN 1 AND 128 OR action NOT IN('create_session','open_initial','close','release_stage','revoke_stage') OR action IS NULL THEN RAISE EXCEPTION 'INVALID_CLASSROOM' USING ERRCODE='22023'; END IF;
 INSERT INTO public.learn_classroom_revisions VALUES(p_class,0) ON CONFLICT DO NOTHING;
 SELECT revision INTO rev FROM public.learn_classroom_revisions WHERE class_id=p_class;
 IF (p->>'expectedRevision')::bigint IS DISTINCT FROM rev OR p->>'expectedPolicy' IS DISTINCT FROM public.learn_classroom_policy(p_class) THEN RAISE EXCEPTION 'CLASSROOM_CHANGED' USING ERRCODE='23505'; END IF;
 IF action='create_session' THEN
  IF coalesce(length(p->>'title'),0) NOT BETWEEN 1 AND 160 OR p->>'scheduledAt' IS NULL OR NOT EXISTS(SELECT 1 FROM public.learn_lessons l WHERE l.id=p->>'lessonId' AND l.subject_id=cls.subject_id AND EXISTS(SELECT 1 FROM public.learn_access_bindings b WHERE b.lesson_id=l.id AND b.offering_id=cls.offering_id AND public.learn_delivery_visible(b.id))) THEN RAISE EXCEPTION 'INVALID_LESSON' USING ERRCODE='22023'; END IF;
  v_session:=p_session_id;
  INSERT INTO public.learn_sessions VALUES(v_session,p_class,cls.subject_id,cls.offering_id,p->>'lessonId',false);
  INSERT INTO public.learn_session_details VALUES(v_session,p->>'title',(p->>'scheduledAt')::timestamptz);
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.learn_sessions WHERE id=v_session AND class_id=p_class AND subject_id=cls.subject_id) THEN RAISE EXCEPTION 'SESSION_SCOPE' USING ERRCODE='42501'; END IF;
  IF action='open_initial' AND NOT public.learn_delivery_required_ready(p_class,(SELECT lesson_id FROM public.learn_sessions WHERE id=v_session)) THEN RAISE EXCEPTION 'REQUIRED_INPUT_UNAVAILABLE' USING ERRCODE='23514'; END IF;
  IF action IN('release_stage','revoke_stage') AND (p->>'stageKey' IS NULL OR NOT EXISTS(SELECT 1 FROM public.learn_sessions WHERE id=v_session AND opened)) THEN RAISE EXCEPTION 'SESSION_CLOSED' USING ERRCODE='42501'; END IF;
  SELECT coalesce(jsonb_agg(b.id ORDER BY b.id),'[]') INTO binds FROM public.learn_access_bindings b JOIN public.learn_sessions x ON x.id=v_session AND x.lesson_id=b.lesson_id AND x.offering_id=b.offering_id
   WHERE public.learn_delivery_visible(b.id) AND ((action IN('open_initial','close') AND b.release_mode='inherit_lesson') OR (action IN('release_stage','revoke_stage') AND b.release_mode='manual_stage' AND coalesce(b.stage_key,b.id)=p->>'stageKey'));
  IF action IN('release_stage','revoke_stage') AND jsonb_array_length(binds)=0 THEN RAISE EXCEPTION 'NO_LEARNER_STAGE' USING ERRCODE='42501'; END IF;
 END IF;
 UPDATE public.learn_classroom_revisions SET revision=revision+1 WHERE class_id=p_class RETURNING revision INTO rev;
 result:=jsonb_build_object('revision',rev,'sessionId',v_session,'requestId',v_request,'bindingIds',binds);
 INSERT INTO public.learn_classroom_commands VALUES(v_request,actor,p_class,v_hash,result);
 IF action='close' THEN
  UPDATE public.learn_sessions SET opened=false WHERE id=v_session;
 ELSIF action IN('open_initial','release_stage','revoke_stage') THEN
  IF action='open_initial' THEN UPDATE public.learn_sessions SET opened=true WHERE id=v_session; END IF;
  FOR grant_row IN SELECT binding_id,generation FROM public.learn_delivery_epochs WHERE binding_id IN(SELECT jsonb_array_elements_text(binds)) LOOP
   UPDATE public.learn_delivery_grants SET active=false WHERE session_id=v_session AND binding_id=grant_row.binding_id AND active;
   INSERT INTO public.learn_delivery_grants VALUES(gen_random_uuid()::text,v_session,grant_row.binding_id,grant_row.generation,action<>'revoke_stage',v_request,now());
   IF action='revoke_stage' THEN UPDATE public.learn_releases SET active=false WHERE session_id=v_session AND binding_id=grant_row.binding_id AND active; END IF;
  END LOOP;
 END IF;
 INSERT INTO public.learn_delivery_events VALUES(gen_random_uuid()::text,v_request,actor,v_session,action,binds,now());
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'classroom.'||action,v_session);
 RETURN result;
END $$;
CREATE FUNCTION public.learn_session_materials(p_context jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); x public.learn_sessions; cls public.learn_classes; b record; resource jsonb; materials jsonb:='[]'; result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO x FROM public.learn_sessions WHERE id=p_context->>'teachingSessionId' AND class_id=p_context->>'classId' AND opened;
 IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO cls FROM public.learn_classes WHERE id=x.class_id;
 IF NOT EXISTS(SELECT 1 FROM public.learn_enrollments e JOIN public.learn_memberships m ON m.class_id=e.class_id AND m.user_id=e.user_id
 WHERE e.id=p_context->>'enrollmentId' AND e.user_id=actor AND e.subject_id=cls.subject_id AND e.offering_id=cls.offering_id AND e.class_id=cls.id AND e.mode='offline_cohort' AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp() AND cls.access_until>statement_timestamp() AND (cls.state='active' OR cls.alumni_access_enabled)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 FOR b IN SELECT a.*,e.generation FROM public.learn_access_bindings a JOIN public.learn_delivery_epochs e ON e.binding_id=a.id WHERE a.lesson_id=x.lesson_id AND a.offering_id=cls.offering_id AND public.learn_delivery_visible(a.id) ORDER BY a.id LOOP
  BEGIN
   resource:=public.learn_resolve_access(CASE WHEN b.asset_id IS NULL THEN 'content' ELSE 'object' END,coalesce(b.asset_id,b.content_id),b.purpose,jsonb_set(p_context,'{bindingId}',to_jsonb(b.id)));
   materials:=materials||jsonb_build_array(jsonb_build_object('bindingId',b.id,'targetId',coalesce(b.content_id,b.asset_id),'title',coalesce((SELECT bl->>'title' FROM public.learn_current_courses cc CROSS JOIN LATERAL jsonb_array_elements(cc.payload->'lessons') l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks') bl WHERE cc.subject_id=cls.subject_id AND bl->>'id'=b.content_id),b.asset_id,b.content_id),'kind',resource->>'kind','purpose',b.purpose,'stageKey',b.stage_key,'generation',b.generation,'body',resource->>'body','mime',resource->>'mime','digest',resource->>'digest'));
  EXCEPTION WHEN insufficient_privilege THEN CONTINUE; END;
 END LOOP;
 SELECT jsonb_build_object('classId',cls.id,'classTitle',coalesce(cd.title,cls.id),'sessionId',x.id,'sessionTitle',coalesce(sd.title,x.id),'subjectId',cls.subject_id,'lessonId',x.lesson_id,'currentDigest',s.current_digest,'materials',materials) INTO result
 FROM public.learn_subjects s LEFT JOIN public.learn_class_details cd ON cd.class_id=cls.id LEFT JOIN public.learn_session_details sd ON sd.session_id=x.id WHERE s.id=cls.subject_id;
 RETURN result;
END $$;
DO $$ DECLARE t text; f record; BEGIN
 FOREACH t IN ARRAY ARRAY['learn_delivery_epochs','learn_session_details','learn_classroom_revisions','learn_classroom_commands','learn_delivery_events','learn_delivery_grants'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);END LOOP;
 FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('learn_retire_delivery','learn_delivery_changed','learn_delivery_binding_allowed','learn_delivery_visible','learn_delivery_download_approved','learn_delivery_required_ready','learn_classroom_policy','learn_classroom_context','learn_classroom_command','learn_session_materials') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.signature); END LOOP;
END $$;
COMMIT;
