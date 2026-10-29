-- Additive empty-L1 schema step; real Web/Push never executes DDL.
BEGIN;
CREATE TABLE public.learn_offline_delivery_notes(
 id text PRIMARY KEY,request_id text NOT NULL UNIQUE REFERENCES public.learn_classroom_commands(request_id),
 actor_id text NOT NULL REFERENCES public.learn_accounts(user_id),session_id text NOT NULL REFERENCES public.learn_sessions(id),
 binding_ids jsonb NOT NULL CHECK(jsonb_typeof(binding_ids)='array' AND jsonb_array_length(binding_ids) BETWEEN 1 AND 100),
 occurred_at timestamptz NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now(),
 note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 1000),CHECK(occurred_at<=recorded_at)
);
ALTER TABLE public.learn_offline_delivery_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_offline_delivery_notes FROM PUBLIC;
CREATE FUNCTION public.learn_record_offline_delivery(p_class text,p jsonb,p_id text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); cls public.learn_classes; ses public.learn_sessions;
 prior public.learn_classroom_commands; rev bigint; v_request text:=p->>'requestId'; v_hash text:=public.learn_publish_hash(p); result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'teacher' OR NOT public.learn_class_teacher_allowed(p_class,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT * INTO cls FROM public.learn_classes WHERE id=p_class;
 PERFORM 1 FROM public.learn_subjects WHERE id=cls.subject_id FOR UPDATE;
 SELECT * INTO prior FROM public.learn_classroom_commands WHERE request_id=v_request;
 IF FOUND THEN
  IF prior.actor_id<>actor OR prior.class_id<>p_class OR prior.payload_hash<>v_hash THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='23505'; END IF;
  RETURN prior.result;
 END IF;
 IF p->>'action' IS DISTINCT FROM 'record_offline' OR p->>'attested' IS DISTINCT FROM 'true' OR
 jsonb_typeof(p->'attested') IS DISTINCT FROM 'boolean' OR coalesce(length(v_request),0) NOT BETWEEN 1 AND 128 OR
 coalesce(length(btrim(p->>'note')),0) NOT BETWEEN 1 AND 1000 OR p->>'occurredAt' IS NULL OR (p->>'occurredAt')::timestamptz>statement_timestamp() OR
 jsonb_typeof(p->'bindingIds') IS DISTINCT FROM 'array' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p) k WHERE k NOT IN('action','requestId','expectedRevision','expectedPolicy','sessionId','bindingIds','occurredAt','note','attested')) THEN RAISE EXCEPTION 'INVALID_OFFLINE_FACT' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p->'bindingIds') NOT BETWEEN 1 AND 100 OR
 EXISTS(SELECT 1 FROM jsonb_array_elements(p->'bindingIds') v WHERE jsonb_typeof(v)<>'string') OR
 (SELECT count(DISTINCT v) FROM jsonb_array_elements_text(p->'bindingIds') v)<>jsonb_array_length(p->'bindingIds') THEN RAISE EXCEPTION 'INVALID_OFFLINE_MATERIALS' USING ERRCODE='22023'; END IF;
 SELECT * INTO ses FROM public.learn_sessions WHERE id=p->>'sessionId' AND class_id=p_class AND subject_id=cls.subject_id AND offering_id=cls.offering_id;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(p->'bindingIds') v WHERE NOT EXISTS(SELECT 1 FROM public.learn_access_bindings b WHERE b.id=v AND b.subject_id=cls.subject_id AND b.offering_id=cls.offering_id AND b.lesson_id=ses.lesson_id AND b.audience='learner' AND b.access_scope='learner_delivery' AND b.delivery_mode='offline_cohort' AND (EXISTS(SELECT 1 FROM public.learn_content_items c WHERE c.id=b.content_id AND c.classification='learner') OR EXISTS(SELECT 1 FROM public.learn_assets a WHERE a.id=b.asset_id AND a.classification='learner')))) THEN RAISE EXCEPTION 'OFFLINE_SCOPE' USING ERRCODE='42501'; END IF;
 SELECT coalesce((SELECT revision FROM public.learn_classroom_revisions WHERE class_id=p_class),0) INTO rev;
 IF (p->>'expectedRevision')::bigint IS DISTINCT FROM rev OR p->>'expectedPolicy' IS DISTINCT FROM public.learn_classroom_policy(p_class) THEN RAISE EXCEPTION 'CLASSROOM_CHANGED' USING ERRCODE='23505'; END IF;
 -- No permission-bearing table, generation, revision, digest or effective event is changed.
 result:=jsonb_build_object('revision',rev,'sessionId',ses.id,'requestId',v_request,'bindingIds',p->'bindingIds','offlineNoteId',p_id);
 INSERT INTO public.learn_classroom_commands VALUES(v_request,actor,p_class,v_hash,result);
 INSERT INTO public.learn_offline_delivery_notes VALUES(p_id,v_request,actor,ses.id,p->'bindingIds',(p->>'occurredAt')::timestamptz,statement_timestamp(),btrim(p->>'note'));
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'classroom.offline.fact',p_id);
 RETURN result;
END $$;
ALTER FUNCTION public.learn_classroom_context(text) RENAME TO learn_classroom_context_base;
CREATE FUNCTION public.learn_classroom_context(p_class text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 result:=public.learn_classroom_context_base(p_class);
 RETURN result||jsonb_build_object('offlineNotes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',n.id,'actorId',n.actor_id,'sessionId',n.session_id,'bindingIds',n.binding_ids,'occurredAt',n.occurred_at,'recordedAt',n.recorded_at,'note',n.note) ORDER BY n.recorded_at,n.id),'[]') FROM public.learn_offline_delivery_notes n JOIN public.learn_sessions x ON x.id=n.session_id WHERE x.class_id=p_class));
END $$;
REVOKE ALL ON FUNCTION public.learn_record_offline_delivery(text,jsonb,text),public.learn_classroom_context(text),public.learn_classroom_context_base(text) FROM PUBLIC;
DO $$BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN REVOKE ALL ON FUNCTION public.learn_classroom_context_base(text) FROM learn_web_runtime; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN REVOKE ALL ON FUNCTION public.learn_classroom_context_base(text) FROM learn_worker_runtime; END IF;
END $$;
COMMIT;
