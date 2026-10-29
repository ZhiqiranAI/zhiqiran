-- Independent empty-L1 initialization. ZIP output is private and never a normal personal asset.
BEGIN;
CREATE TABLE public.learn_package_jobs(
 id text PRIMARY KEY,user_id text NOT NULL REFERENCES public.learn_accounts(user_id),surface text NOT NULL CHECK(surface IN('learner','teacher')),subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 request_key text NOT NULL,request_hash text NOT NULL,inputs jsonb NOT NULL,context jsonb NOT NULL,source_digest text NOT NULL,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN('queued','running','succeeded','failed','canceled')),delegate_expires_at timestamptz NOT NULL,
 worker text,generation bigint NOT NULL DEFAULT 0,attempts integer NOT NULL DEFAULT 0,lease_until timestamptz,output_key text,output_sha256 text,output_size bigint,
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(user_id,surface,request_key)
);
CREATE FUNCTION public.learn_download_resource(p_asset text,p_binding text,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; b public.learn_access_bindings; obj public.learn_storage_objects;
BEGIN
 IF current_setting('learn.surface',true) NOT IN('learner','teacher') OR p_binding IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT * INTO b FROM public.learn_access_bindings WHERE id=p_binding AND asset_id=p_asset;
 IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 result:=public.learn_resolve_access('object',p_asset,'download',p_context||jsonb_build_object('bindingId',p_binding));
 SELECT * INTO obj FROM public.learn_storage_objects WHERE object_key=result->>'objectKey';
 RETURN result||jsonb_build_object('size',obj.size,'bindingId',b.id,'subjectId',b.subject_id,'useFingerprint',public.learn_file_review_fingerprint(b.id),'approvalNonce',(SELECT approval_nonce FROM public.learn_download_targets WHERE binding_id=b.id AND active));
END $$;
CREATE FUNCTION public.learn_download_index(p_subject text,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b public.learn_access_bindings; result jsonb:='[]';
BEGIN
 FOR b IN SELECT * FROM public.learn_access_bindings WHERE subject_id=p_subject AND asset_id IS NOT NULL AND purpose='download' ORDER BY id LOOP
  BEGIN
   PERFORM public.learn_download_resource(b.asset_id,b.id,p_context);
   result:=result||jsonb_build_array(jsonb_build_object('assetId',b.asset_id,'bindingId',b.id,'title',b.asset_id));
  EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 END LOOP;RETURN result;
END $$;
CREATE FUNCTION public.learn_package_manifest(p_inputs jsonb,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item jsonb; resource jsonb; result jsonb:='[]'; subject text; total bigint:=0; n integer:=0;
BEGIN
 IF jsonb_typeof(p_inputs) IS DISTINCT FROM 'array' OR jsonb_array_length(p_inputs) NOT BETWEEN 1 AND 16 OR jsonb_typeof(p_context) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_PACKAGE' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_inputs) i GROUP BY i->>'bindingId' HAVING count(*)>1) THEN RAISE EXCEPTION 'INVALID_PACKAGE' USING ERRCODE='22023';END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_inputs) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT(item?'assetId' AND item?'bindingId') OR EXISTS(SELECT 1 FROM jsonb_object_keys(item) k WHERE k NOT IN('assetId','bindingId')) OR item->>'assetId' !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$' OR item->>'bindingId' !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$' THEN RAISE EXCEPTION 'INVALID_PACKAGE' USING ERRCODE='22023';END IF;
  resource:=public.learn_download_resource(item->>'assetId',item->>'bindingId',p_context);
  IF subject IS NOT NULL AND subject<>resource->>'subjectId' THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  subject:=resource->>'subjectId';total:=total+(resource->>'size')::bigint;n:=n+1;
  IF total>67108864 OR (resource->>'size')::bigint<0 THEN RAISE EXCEPTION 'INVALID_PACKAGE' USING ERRCODE='22023';END IF;
  result:=result||jsonb_build_array(resource||jsonb_build_object('entryName',n::text||'-'||(item->>'assetId')||CASE resource->>'mime' WHEN 'application/pdf' THEN '.pdf' WHEN 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' THEN '.docx' WHEN 'text/plain' THEN '.txt' ELSE '.bin' END));
 END LOOP;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_package_valid(p_job public.learn_package_jobs,p_delegate boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a text:=current_setting('learn.actor_id',true); s text:=current_setting('learn.surface',true); result boolean;
BEGIN
 IF p_delegate AND p_job.delegate_expires_at<=statement_timestamp() THEN RETURN false;END IF;
 PERFORM set_config('learn.actor_id',p_job.user_id,true),set_config('learn.surface',p_job.surface,true);
 result:=public.learn_publish_hash(public.learn_package_manifest(p_job.inputs,p_job.context))=p_job.source_digest;
 PERFORM set_config('learn.actor_id',coalesce(a,''),true),set_config('learn.surface',coalesce(s,''),true);RETURN result;
EXCEPTION WHEN insufficient_privilege THEN RETURN false;
END $$;
CREATE FUNCTION public.learn_enqueue_package(p_id text,p_key text,p_inputs jsonb,p_context jsonb,p_seconds integer,p_expiry timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); surf text:=current_setting('learn.surface',true); manifest jsonb; j public.learn_package_jobs; digest text;
BEGIN
 IF surf NOT IN('learner','teacher') OR p_seconds IS NULL OR p_seconds NOT BETWEEN 1 AND 900 OR p_expiry IS NULL OR p_expiry<=statement_timestamp() OR p_id !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$' OR p_key IS NULL OR length(p_key) NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION 'INVALID_PACKAGE' USING ERRCODE='22023';END IF;
 manifest:=public.learn_package_manifest(p_inputs,p_context);digest:=public.learn_publish_hash(jsonb_build_array(p_inputs,p_context,p_seconds));
 INSERT INTO public.learn_package_jobs(id,user_id,surface,subject_id,request_key,request_hash,inputs,context,source_digest,delegate_expires_at) VALUES(p_id,actor,surf,manifest->0->>'subjectId',p_key,digest,p_inputs,p_context,public.learn_publish_hash(manifest),least(p_expiry,statement_timestamp()+make_interval(secs=>p_seconds))) ON CONFLICT(user_id,surface,request_key) DO NOTHING;
 SELECT * INTO j FROM public.learn_package_jobs WHERE user_id=actor AND surface=surf AND request_key=p_key FOR UPDATE;
 IF j.request_hash<>digest OR j.source_digest<>public.learn_publish_hash(manifest) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='23505';END IF;
 RETURN jsonb_build_object('id',j.id,'state',j.state);
END $$;
CREATE FUNCTION public.learn_package_status(p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_package_jobs; valid boolean;
BEGIN
 SELECT * INTO j FROM public.learn_package_jobs WHERE id=p_id AND user_id=current_setting('learn.actor_id',true) AND surface=current_setting('learn.surface',true) FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=j.user_id AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 valid:=public.learn_package_valid(j,j.state<>'succeeded');
 IF NOT valid AND j.state IN('queued','running','succeeded') THEN UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE id=j.id;j.state:='canceled';END IF;
 RETURN jsonb_build_object('id',j.id,'state',j.state,'canDownload',j.state='succeeded' AND valid);
END $$;
CREATE FUNCTION public.learn_cancel_package(p_id text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM public.learn_package_status(p_id);
 UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE id=p_id AND user_id=current_setting('learn.actor_id',true) AND surface=current_setting('learn.surface',true);
END $$;
CREATE FUNCTION public.learn_claim_package(p_worker text,p_seconds integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_package_jobs;
BEGIN
 IF p_worker IS NULL OR p_worker !~ '^[a-zA-Z0-9._-]{1,64}$' OR p_seconds IS NULL OR p_seconds NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'INVALID_LEASE' USING ERRCODE='22023';END IF;
 -- Cross-worker serialization of the default single heavy ZIP slot.
 PERFORM 1 FROM public.learn_package_jobs ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.learn_package_jobs WHERE state='running' AND lease_until>statement_timestamp() AND delegate_expires_at>statement_timestamp()) THEN RETURN NULL;END IF;
 FOR j IN SELECT * FROM public.learn_package_jobs WHERE state='queued' OR (state='running' AND (lease_until<=statement_timestamp() OR delegate_expires_at<=statement_timestamp())) ORDER BY created_at,id FOR UPDATE SKIP LOCKED LOOP
  IF j.attempts>=3 THEN UPDATE public.learn_package_jobs SET state='failed',lease_until=NULL WHERE id=j.id;CONTINUE;END IF;
  IF NOT public.learn_package_valid(j,true) THEN UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE id=j.id;CONTINUE;END IF;
  UPDATE public.learn_package_jobs SET state='running',worker=p_worker,generation=generation+1,attempts=attempts+1,lease_until=least(delegate_expires_at,statement_timestamp()+make_interval(secs=>p_seconds)) WHERE id=j.id RETURNING * INTO j;
  RETURN jsonb_build_object('id',j.id,'worker',j.worker,'generation',j.generation);
 END LOOP;RETURN NULL;
END $$;
CREATE FUNCTION public.learn_package_input(p_id text,p_worker text,p_generation bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_package_jobs; result jsonb;
BEGIN
 SELECT * INTO j FROM public.learn_package_jobs WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.state<>'running' OR j.worker IS DISTINCT FROM p_worker OR j.generation IS DISTINCT FROM p_generation OR j.lease_until<=statement_timestamp() OR NOT public.learn_package_valid(j,true) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 PERFORM set_config('learn.actor_id',j.user_id,true),set_config('learn.surface',j.surface,true);
 result:=public.learn_package_manifest(j.inputs,j.context);RETURN result;
END $$;
CREATE FUNCTION public.learn_complete_package(p_id text,p_worker text,p_generation bigint,p_key text,p_sha text,p_size bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_package_jobs;
BEGIN
 SELECT * INTO j FROM public.learn_package_jobs WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.state<>'running' OR j.worker IS DISTINCT FROM p_worker OR j.generation IS DISTINCT FROM p_generation OR j.lease_until<=statement_timestamp() THEN RAISE EXCEPTION 'STALE_LEASE' USING ERRCODE='23505';END IF;
 IF NOT public.learn_package_valid(j,true) THEN UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE id=j.id;RETURN jsonb_build_object('state','canceled');END IF;
 IF p_key IS DISTINCT FROM 'learn/packages/'||j.id||'/'||j.generation::text||'.zip' OR p_sha IS NULL OR p_sha !~ '^[a-f0-9]{64}$' OR p_size IS NULL OR p_size NOT BETWEEN 22 AND 68157440 THEN RAISE EXCEPTION 'INVALID_OUTPUT' USING ERRCODE='23514';END IF;
 INSERT INTO public.learn_storage_objects VALUES(p_key,'personal',j.user_id,p_sha,p_size,'ready');
 UPDATE public.learn_package_jobs SET state='succeeded',output_key=p_key,output_sha256=p_sha,output_size=p_size,lease_until=NULL WHERE id=j.id;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(j.user_id,'package.succeeded',j.id);
 RETURN jsonb_build_object('state','succeeded');
END $$;
CREATE FUNCTION public.learn_fail_package(p_id text,p_worker text,p_generation bigint) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 UPDATE public.learn_package_jobs SET state='failed',lease_until=NULL WHERE id=p_id AND worker=p_worker AND generation=p_generation AND state='running' AND lease_until>statement_timestamp()
$$;
CREATE FUNCTION public.learn_package_download(p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_package_jobs;
BEGIN
 PERFORM public.learn_package_status(p_id);
 SELECT * INTO j FROM public.learn_package_jobs WHERE id=p_id AND user_id=current_setting('learn.actor_id',true) AND surface=current_setting('learn.surface',true);
 IF NOT FOUND OR j.state<>'succeeded' OR NOT public.learn_package_valid(j,false) OR NOT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=j.output_key AND sha256=j.output_sha256 AND size=j.output_size AND state='ready' AND owner_scope='personal' AND owner_id=j.user_id) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('id',j.id,'objectKey',j.output_key,'sha256',j.output_sha256,'size',j.output_size,'mime','application/zip');
END $$;
-- Authority revocation is permanent for an existing package even if old facts are restored.
CREATE FUNCTION public.learn_retire_packages() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE rowdata jsonb:=to_jsonb(OLD); owner_id text:=rowdata->>'user_id'; sub text:=rowdata->>'subject_id'; binding text:=rowdata->>'binding_id'; scope_class text; scope_session text; scope_enrollment text; scope_surface text;
BEGIN
 IF TG_OP='UPDATE' AND to_jsonb(NEW)=rowdata THEN RETURN NEW;END IF;
 IF TG_TABLE_NAME IN('learn_memberships','learn_classes') THEN scope_class:=CASE WHEN TG_TABLE_NAME='learn_classes' THEN rowdata->>'id' ELSE rowdata->>'class_id' END;END IF;
 IF TG_TABLE_NAME IN('learn_sessions','learn_delivery_grants','learn_releases') THEN scope_session:=CASE WHEN TG_TABLE_NAME='learn_sessions' THEN rowdata->>'id' ELSE rowdata->>'session_id' END;END IF;
 IF TG_TABLE_NAME='learn_enrollments' THEN scope_enrollment:=rowdata->>'id';END IF;
 IF TG_TABLE_NAME='learn_task_outcomes' THEN scope_enrollment:=rowdata->>'enrollment_id';SELECT user_id,subject_id INTO owner_id,sub FROM public.learn_enrollments WHERE id=scope_enrollment;END IF;
 IF TG_TABLE_NAME='learn_subject_grants' THEN scope_surface:=rowdata->>'surface';END IF;
 IF sub IS NULL AND rowdata?'class_id' THEN SELECT subject_id INTO sub FROM public.learn_classes WHERE id=rowdata->>'class_id';END IF;
 IF sub IS NULL AND TG_TABLE_NAME='learn_classes' THEN sub:=rowdata->>'subject_id';END IF;
 IF binding IS NULL AND TG_TABLE_NAME='learn_download_approvals' THEN SELECT binding_id INTO binding FROM public.learn_download_targets WHERE id=rowdata->>'target_id';END IF;
 IF binding IS NOT NULL THEN SELECT subject_id INTO sub FROM public.learn_access_bindings WHERE id=binding;END IF;
 UPDATE public.learn_package_jobs j SET state='canceled',lease_until=NULL WHERE j.state IN('queued','running','succeeded') AND (owner_id IS NULL OR j.user_id=owner_id) AND (sub IS NULL OR j.subject_id=sub) AND (binding IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(j.inputs) i WHERE i->>'bindingId'=binding)) AND (scope_class IS NULL OR j.context->>'classId'=scope_class) AND (scope_session IS NULL OR j.context->>'teachingSessionId'=scope_session) AND (scope_enrollment IS NULL OR j.context->>'enrollmentId'=scope_enrollment) AND (scope_surface IS NULL OR j.surface=scope_surface);
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
DO $$DECLARE t text; f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_accounts','learn_enrollments','learn_memberships','learn_subject_grants','learn_classes','learn_sessions','learn_download_targets','learn_download_approvals','learn_delivery_grants','learn_releases','learn_task_outcomes'] LOOP EXECUTE format('CREATE TRIGGER learn_package_retire AFTER UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_retire_packages()',t);END LOOP;
 ALTER TABLE public.learn_package_jobs ENABLE ROW LEVEL SECURITY;REVOKE ALL ON public.learn_package_jobs FROM PUBLIC;
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE 'learn_%package%' OR proname IN('learn_download_resource','learn_download_index')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);END LOOP;
END $$;
COMMIT;
