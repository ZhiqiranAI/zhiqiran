-- Explicit compatible forward SQL; never automatically applied to real services.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_continuation_sessions(enrollment_id text PRIMARY KEY REFERENCES public.learn_enrollments(id),state text NOT NULL CHECK(state IN('active','paused')),revision bigint NOT NULL CHECK(revision>0),updated_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE TABLE IF NOT EXISTS public.learn_continuation_requests(actor_id text NOT NULL,request_id text NOT NULL,enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id),digest text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id));
CREATE OR REPLACE FUNCTION public.learn_continuation_session(p_subject text,p_enrollment text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE s public.learn_continuation_sessions;BEGIN
 PERFORM public.learn_continuation_owner(p_subject,p_enrollment);SELECT * INTO s FROM public.learn_continuation_sessions WHERE enrollment_id=p_enrollment;
 RETURN jsonb_build_object('state',coalesce(s.state,'active'),'revision',coalesce(s.revision,0),'updatedAt',s.updated_at);
END $$;
CREATE OR REPLACE FUNCTION public.learn_continuation_request(p_subject text,p_enrollment text,p_request text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE r public.learn_continuation_requests;BEGIN
 PERFORM public.learn_continuation_owner(p_subject,p_enrollment);
 IF p_request IS NULL OR p_request!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'THEN RAISE EXCEPTION'INVALID_REQUEST' USING ERRCODE='22023';END IF;
 SELECT * INTO r FROM public.learn_continuation_requests WHERE actor_id=current_setting('learn.actor_id',true)AND enrollment_id=p_enrollment AND request_id=p_request;
 IF r.request_id IS NULL THEN
  SELECT response INTO r.response FROM public.learn_continuation_commands WHERE actor_id=current_setting('learn.actor_id',true)AND enrollment_id=p_enrollment AND request_id=p_request AND response<>'{}'::jsonb;
  IF FOUND THEN RETURN jsonb_build_object('status','applied','response',r.response||jsonb_build_object('action','save','session',jsonb_build_object('state','active','revision',0,'updatedAt',NULL),'legacy',true));END IF;
  RETURN jsonb_build_object('status','not_found');
 END IF;RETURN jsonb_build_object('status','applied','response',r.response);
END $$;
CREATE OR REPLACE FUNCTION public.learn_continuation_command(p_subject text,p_enrollment text,p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE s public.learn_continuation_sessions;r public.learn_continuation_requests;h text:=public.learn_publish_hash(p);a text:=p->>'action';result jsonb:='{}';BEGIN
 PERFORM public.learn_continuation_owner(p_subject,p_enrollment);PERFORM 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true)FOR UPDATE;PERFORM 1 FROM public.learn_enrollments WHERE id=p_enrollment FOR UPDATE;
 IF jsonb_typeof(p)IS DISTINCT FROM'object'OR coalesce(a,'')NOT IN('save','pause','resume')OR coalesce(p->>'requestId','')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'OR jsonb_typeof(p->'expectedSessionRevision')IS DISTINCT FROM'number'OR coalesce(p->>'expectedSessionRevision','')!~'^(0|[1-9][0-9]{0,9})$'OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedSessionRevision','lessonId','expectedRevision','fingerprint','readingBlockId','positionMs','draft','preparation'))THEN RAISE EXCEPTION'INVALID_CONTINUATION_SESSION' USING ERRCODE='22023';END IF;
 SELECT * INTO r FROM public.learn_continuation_requests WHERE actor_id=current_setting('learn.actor_id',true)AND request_id=p->>'requestId';
 IF FOUND THEN IF r.enrollment_id<>p_enrollment OR r.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN r.response||'{"replayed":true}'::jsonb;END IF;
 -- The previous API's minimal receipt also reserves its request identity.
 IF EXISTS(SELECT 1 FROM public.learn_continuation_commands WHERE actor_id=current_setting('learn.actor_id',true)AND request_id=p->>'requestId')THEN RAISE EXCEPTION'LEGACY_REQUEST_RESERVED' USING ERRCODE='23505';END IF;
 SELECT * INTO s FROM public.learn_continuation_sessions WHERE enrollment_id=p_enrollment FOR UPDATE;
 IF coalesce(s.revision,0)IS DISTINCT FROM(p->>'expectedSessionRevision')::bigint THEN RAISE EXCEPTION'SESSION_CONFLICT' USING ERRCODE='23505';END IF;
 IF a='resume'THEN
  IF coalesce(s.state,'active')<>'paused'OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedSessionRevision'))THEN RAISE EXCEPTION'RESUME_CONFLICT' USING ERRCODE='23505';END IF;
 ELSIF coalesce(s.state,'active')<>'active'THEN RAISE EXCEPTION'SESSION_PAUSED' USING ERRCODE='23505';
 END IF;
 IF a='save'OR(a='pause'AND p?'lessonId')THEN
  result:=public.learn_continuation_save(p_subject,p_enrollment,p-'action'-'expectedSessionRevision');
 ELSIF a='pause'AND EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedSessionRevision'))THEN RAISE EXCEPTION'INVALID_PAUSE' USING ERRCODE='22023';
 END IF;
 IF a IN('pause','resume')THEN
  INSERT INTO public.learn_continuation_sessions VALUES(p_enrollment,CASE a WHEN'pause'THEN'paused'ELSE'active'END,coalesce(s.revision,0)+1,statement_timestamp())ON CONFLICT(enrollment_id)DO UPDATE SET state=excluded.state,revision=excluded.revision,updated_at=excluded.updated_at RETURNING * INTO s;
 END IF;
 result:=result||jsonb_build_object('action',a,'session',jsonb_build_object('state',coalesce(s.state,'active'),'revision',coalesce(s.revision,0),'updatedAt',s.updated_at));
 INSERT INTO public.learn_continuation_requests VALUES(current_setting('learn.actor_id',true),p->>'requestId',p_enrollment,h,result);RETURN result;
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_continuation_lifecycle_export()RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'account'OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true)AND active)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN(SELECT coalesce(jsonb_agg(jsonb_build_object('enrollmentId',s.enrollment_id,'state',s.state,'revision',s.revision,'updatedAt',s.updated_at)ORDER BY s.enrollment_id),'[]')FROM public.learn_continuation_sessions s JOIN public.learn_enrollments e ON e.id=s.enrollment_id WHERE e.user_id=current_setting('learn.actor_id',true));
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_continuation_recovery_erase()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN DELETE FROM public.learn_continuation_sessions WHERE enrollment_id=OLD.id;UPDATE public.learn_continuation_requests SET digest='',response='{}'WHERE enrollment_id=OLD.id;END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_continuation_recovery_erase ON public.learn_enrollments;
CREATE TRIGGER learn_continuation_recovery_erase AFTER UPDATE ON public.learn_enrollments FOR EACH ROW EXECUTE FUNCTION public.learn_continuation_recovery_erase();
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['learn_continuation_sessions','learn_continuation_requests']LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);EXECUTE format('DROP TRIGGER IF EXISTS learn_security_journal ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);END LOOP;END $$;
REVOKE ALL ON FUNCTION public.learn_continuation_session(text,text),public.learn_continuation_request(text,text,text),public.learn_continuation_command(text,text,jsonb),public.learn_continuation_lifecycle_export(),public.learn_continuation_recovery_erase()FROM PUBLIC;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime')THEN REVOKE ALL ON FUNCTION public.learn_continuation_save(text,text,jsonb)FROM learn_web_runtime;END IF;END $$;
COMMIT;
