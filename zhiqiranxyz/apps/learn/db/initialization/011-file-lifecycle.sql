-- Independent pre-release L1 schema. Runtime Web/ZIP Worker never initializes it.
BEGIN;
CREATE TABLE public.learn_object_reference_epochs(object_key text PRIMARY KEY REFERENCES public.learn_storage_objects(object_key),generation bigint NOT NULL DEFAULT 0);
INSERT INTO public.learn_object_reference_epochs SELECT object_key,0 FROM public.learn_storage_objects;
CREATE FUNCTION public.learn_touch_object_reference(p_key text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ UPDATE public.learn_object_reference_epochs SET generation=generation+1 WHERE object_key=p_key $$;
CREATE FUNCTION public.learn_initialize_object_epoch() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN INSERT INTO public.learn_object_reference_epochs VALUES(NEW.object_key,0);RETURN NEW;END $$;
CREATE TRIGGER learn_initialize_object_epoch AFTER INSERT ON public.learn_storage_objects FOR EACH ROW EXECUTE FUNCTION public.learn_initialize_object_epoch();
CREATE TABLE public.learn_source_classifications(sha256 text PRIMARY KEY,classification text NOT NULL CHECK(classification IN('learner','teacher')));
INSERT INTO public.learn_source_classifications SELECT current_sha256,CASE WHEN bool_or(classification='teacher') THEN 'teacher' ELSE 'learner' END FROM public.learn_assets WHERE classification<>'personal' GROUP BY current_sha256;
CREATE TABLE public.learn_object_security(object_key text PRIMARY KEY REFERENCES public.learn_storage_objects(object_key),classification text NOT NULL CHECK(classification IN('learner','teacher')));
INSERT INTO public.learn_object_security SELECT object_key,CASE WHEN bool_or(classification='teacher') THEN 'teacher' ELSE 'learner' END FROM public.learn_assets WHERE classification<>'personal' GROUP BY object_key;
CREATE TABLE public.learn_object_subjects(object_key text REFERENCES public.learn_storage_objects(object_key),subject_id text REFERENCES public.learn_subjects(id),PRIMARY KEY(object_key,subject_id));
CREATE TABLE public.learn_retired_asset_bytes(asset_id text REFERENCES public.learn_assets(id),object_key text REFERENCES public.learn_storage_objects(object_key),PRIMARY KEY(asset_id,object_key));
CREATE TABLE public.learn_package_output_attempts(object_key text PRIMARY KEY,job_id text REFERENCES public.learn_package_jobs(id),generation bigint NOT NULL,not_before timestamptz NOT NULL DEFAULT now()+interval '1 day');
CREATE TABLE public.learn_object_collections(object_key text PRIMARY KEY REFERENCES public.learn_storage_objects(object_key),collection_id text UNIQUE NOT NULL,state text NOT NULL CHECK(state IN('deleting','deleted')),created_at timestamptz NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION public.learn_course_object_owned(p_key text,p_subject text,p_class text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_storage_objects o LEFT JOIN public.learn_object_security sec ON sec.object_key=o.object_key WHERE o.object_key=p_key AND o.state='ready' AND o.owner_scope='course' AND (o.owner_id=p_subject OR EXISTS(SELECT 1 FROM public.learn_object_subjects s WHERE s.object_key=p_key AND s.subject_id=p_subject)) AND (sec.classification IS NULL OR sec.classification='learner' OR p_class='teacher') AND (p_class='teacher' OR NOT EXISTS(SELECT 1 FROM public.learn_source_classifications src WHERE src.sha256=o.sha256 AND src.classification='teacher')))
$$;
CREATE FUNCTION public.learn_share_course_object(p_asset text,p_subject text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_assets;
BEGIN
 SELECT * INTO a FROM public.learn_assets WHERE id=p_asset AND classification<>'personal';
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_SHARED_SOURCE' USING ERRCODE='23514';END IF;
 PERFORM 1 FROM public.learn_storage_objects WHERE object_key=a.object_key AND state='ready' FOR UPDATE;
 IF NOT FOUND OR NOT public.learn_course_object_owned(a.object_key,a.subject_id,a.classification) THEN RAISE EXCEPTION 'INVALID_SHARED_SOURCE' USING ERRCODE='23514';END IF;
 INSERT INTO public.learn_object_subjects VALUES(a.object_key,p_subject) ON CONFLICT DO NOTHING;
END $$;
CREATE FUNCTION public.learn_guard_object_reference() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE key text; a public.learn_assets; class text;
BEGIN
 IF TG_TABLE_NAME='learn_assets' THEN
  -- F08 irreversible personal erasure may pseudonymize a retained frozen locator.
  IF TG_OP='UPDATE' AND OLD.classification='personal' AND NEW.user_id LIKE 'erased.%' AND (to_jsonb(NEW)-'user_id')=(to_jsonb(OLD)-'user_id') THEN
   IF NEW.user_id='erased.'||public.learn_private_id(OLD.user_id) AND EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(OLD.user_id)) THEN RETURN NEW;END IF;
  END IF;
  IF NEW.classification='teacher' THEN INSERT INTO public.learn_source_classifications VALUES(NEW.current_sha256,'teacher') ON CONFLICT(sha256) DO UPDATE SET classification='teacher';END IF;
  IF TG_OP='UPDATE' AND (NEW.object_key,NEW.subject_id,NEW.user_id,NEW.classification) IS NOT DISTINCT FROM (OLD.object_key,OLD.subject_id,OLD.user_id,OLD.classification) THEN RETURN NEW;END IF;
  key:=NEW.object_key;
  PERFORM public.learn_touch_object_reference(key);
  PERFORM 1 FROM public.learn_storage_objects WHERE object_key=key AND state='ready' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'OBJECT_FROZEN' USING ERRCODE='23514';END IF;
  IF NEW.classification<>'personal' THEN
   IF NOT public.learn_course_object_owned(key,NEW.subject_id,NEW.classification) THEN RAISE EXCEPTION 'OBJECT_SCOPE_OR_CLASSIFICATION' USING ERRCODE='23514';END IF;
   INSERT INTO public.learn_source_classifications VALUES(NEW.current_sha256,NEW.classification) ON CONFLICT(sha256) DO UPDATE SET classification=CASE WHEN public.learn_source_classifications.classification='teacher' OR excluded.classification='teacher' THEN 'teacher' ELSE 'learner' END;
   INSERT INTO public.learn_object_security VALUES(key,NEW.classification) ON CONFLICT(object_key) DO UPDATE SET classification=CASE WHEN public.learn_object_security.classification='teacher' OR excluded.classification='teacher' THEN 'teacher' ELSE 'learner' END;
  END IF;
 ELSIF TG_TABLE_NAME='learn_access_bindings' THEN
  IF NEW.asset_id IS NULL OR NEW.site_state='withdrawn' THEN RETURN NEW;END IF;
  SELECT * INTO a FROM public.learn_assets WHERE id=NEW.asset_id;key:=a.object_key;
  PERFORM public.learn_touch_object_reference(key);
  PERFORM 1 FROM public.learn_storage_objects WHERE object_key=key AND state='ready' FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.learn_retired_asset_bytes WHERE asset_id=a.id AND object_key=key) THEN RAISE EXCEPTION 'OBJECT_FROZEN' USING ERRCODE='23514';END IF;
 ELSE
  -- A draft/current payload may not reattach a frozen or explicitly retired resource.
  FOR a IN SELECT * FROM public.learn_assets WHERE subject_id=NEW.subject_id AND jsonb_path_exists(NEW.payload,'$.** ? (@ == $asset)',jsonb_build_object('asset',id)) LOOP
   PERFORM public.learn_touch_object_reference(a.object_key);
   PERFORM 1 FROM public.learn_storage_objects WHERE object_key=a.object_key AND state='ready' FOR UPDATE;
   IF NOT FOUND OR EXISTS(SELECT 1 FROM public.learn_retired_asset_bytes WHERE asset_id=a.id AND object_key=a.object_key) THEN RAISE EXCEPTION 'OBJECT_FROZEN' USING ERRCODE='23514';END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_asset_reference_guard BEFORE INSERT OR UPDATE ON public.learn_assets FOR EACH ROW EXECUTE FUNCTION public.learn_guard_object_reference();
CREATE TRIGGER learn_binding_reference_guard BEFORE INSERT OR UPDATE ON public.learn_access_bindings FOR EACH ROW EXECUTE FUNCTION public.learn_guard_object_reference();
CREATE TRIGGER learn_draft_reference_guard BEFORE INSERT OR UPDATE ON public.learn_subject_drafts FOR EACH ROW EXECUTE FUNCTION public.learn_guard_object_reference();
CREATE TRIGGER learn_current_reference_guard BEFORE INSERT OR UPDATE ON public.learn_current_courses FOR EACH ROW EXECUTE FUNCTION public.learn_guard_object_reference();
CREATE FUNCTION public.learn_guard_artifact_source_reference() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_assets;
BEGIN
 IF NEW.source_kind<>'object' THEN RETURN NEW;END IF;
 SELECT * INTO a FROM public.learn_assets WHERE id=NEW.source_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_SOURCE' USING ERRCODE='23514';END IF;
 PERFORM public.learn_touch_object_reference(a.object_key);
 PERFORM 1 FROM public.learn_storage_objects WHERE object_key=a.object_key AND state='ready' FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM public.learn_retired_asset_bytes WHERE asset_id=a.id AND object_key=a.object_key) THEN RAISE EXCEPTION 'OBJECT_FROZEN' USING ERRCODE='23514';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_guard_artifact_source_reference BEFORE INSERT OR UPDATE ON public.learn_artifact_dependencies FOR EACH ROW EXECUTE FUNCTION public.learn_guard_artifact_source_reference();
CREATE FUNCTION public.learn_retire_asset_bytes(p_asset text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_assets;
BEGIN
 SELECT * INTO a FROM public.learn_assets WHERE id=p_asset FOR UPDATE;
 IF NOT FOUND OR a.classification='personal' THEN RAISE EXCEPTION 'INVALID_ASSET' USING ERRCODE='23514';END IF;
 PERFORM public.learn_touch_object_reference(a.object_key);
 PERFORM 1 FROM public.learn_storage_objects WHERE object_key=a.object_key AND state='ready' FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM public.learn_access_bindings WHERE asset_id=a.id AND site_state<>'withdrawn') OR EXISTS(SELECT 1 FROM public.learn_subject_drafts WHERE jsonb_path_exists(payload,'$.** ? (@ == $asset)',jsonb_build_object('asset',a.id))) OR EXISTS(SELECT 1 FROM public.learn_current_courses WHERE jsonb_path_exists(payload,'$.** ? (@ == $asset)',jsonb_build_object('asset',a.id))) OR EXISTS(SELECT 1 FROM public.learn_artifact_dependencies WHERE source_kind='object' AND source_id=a.id) THEN RAISE EXCEPTION 'ASSET_STILL_REFERENCED' USING ERRCODE='23514';END IF;
 UPDATE public.learn_file_review_requests SET state='stale' WHERE asset_id=a.id AND state IN('prepared','rendered','approved');
 INSERT INTO public.learn_retired_asset_bytes VALUES(a.id,a.object_key) ON CONFLICT DO NOTHING;
END $$;
CREATE FUNCTION public.learn_object_referenced(p_key text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_assets a WHERE object_key=p_key AND (NOT EXISTS(SELECT 1 FROM public.learn_retired_asset_bytes r WHERE r.asset_id=a.id AND r.object_key=p_key) OR EXISTS(SELECT 1 FROM public.learn_access_bindings b WHERE b.asset_id=a.id AND b.site_state<>'withdrawn') OR EXISTS(SELECT 1 FROM public.learn_subject_drafts WHERE jsonb_path_exists(payload,'$.** ? (@ == $asset)',jsonb_build_object('asset',a.id))) OR EXISTS(SELECT 1 FROM public.learn_current_courses WHERE jsonb_path_exists(payload,'$.** ? (@ == $asset)',jsonb_build_object('asset',a.id))) OR EXISTS(SELECT 1 FROM public.learn_artifact_dependencies WHERE source_kind='object' AND source_id=a.id)))
 OR EXISTS(SELECT 1 FROM public.learn_package_jobs WHERE output_key=p_key AND state IN('queued','running','succeeded'))
 OR EXISTS(SELECT 1 FROM public.learn_package_output_attempts attempt JOIN public.learn_package_jobs j ON j.id=attempt.job_id WHERE attempt.object_key=p_key AND (attempt.not_before>statement_timestamp() OR (j.state='running' AND j.generation=attempt.generation AND j.lease_until>statement_timestamp() AND j.delegate_expires_at>statement_timestamp())))
$$;
CREATE FUNCTION public.learn_reserve_package_output(p_id text,p_worker text,p_generation bigint) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE key text:='learn/packages/'||p_id||'/'||p_generation::text||'.zip';
BEGIN
 PERFORM public.learn_package_input(p_id,p_worker,p_generation);
 INSERT INTO public.learn_package_output_attempts VALUES(key,p_id,p_generation,statement_timestamp()+interval '1 day') ON CONFLICT DO NOTHING;
 RETURN key;
END $$;
CREATE FUNCTION public.learn_prepare_object_collection(p_key text,p_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.learn_storage_objects; ticket public.learn_object_collections; pending public.learn_package_output_attempts;
BEGIN
 IF p_key IS NULL OR p_key !~ '^learn/[a-zA-Z0-9/._-]+$' OR p_key ~ '(^|/)\.\.(/|$)' OR p_token IS NULL OR p_token !~ '^[a-zA-Z0-9-]{1,128}$' THEN RAISE EXCEPTION 'INVALID_COLLECTION' USING ERRCODE='22023';END IF;
 PERFORM public.learn_touch_object_reference(p_key);
 SELECT * INTO o FROM public.learn_storage_objects WHERE object_key=p_key FOR UPDATE;
 IF NOT FOUND THEN
  SELECT * INTO pending FROM public.learn_package_output_attempts WHERE object_key=p_key FOR UPDATE;
  IF NOT FOUND OR public.learn_object_referenced(p_key) THEN RETURN NULL;END IF;
  INSERT INTO public.learn_storage_objects VALUES(p_key,'personal',(SELECT user_id FROM public.learn_package_jobs WHERE id=pending.job_id),repeat('0',64),0,'deleting');
 ELSIF o.state='deleted' THEN RETURN jsonb_build_object('objectKey',p_key,'state','deleted');
 ELSIF public.learn_object_referenced(p_key) THEN RETURN NULL;
 END IF;
 UPDATE public.learn_storage_objects SET state='deleting' WHERE object_key=p_key;
 INSERT INTO public.learn_object_collections VALUES(p_key,p_token,'deleting') ON CONFLICT(object_key) DO NOTHING;
 SELECT * INTO ticket FROM public.learn_object_collections WHERE object_key=p_key;
 RETURN jsonb_build_object('objectKey',p_key,'collectionId',ticket.collection_id,'state',ticket.state);
END $$;
CREATE FUNCTION public.learn_finish_object_collection(p_key text,p_token text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM 1 FROM public.learn_storage_objects WHERE object_key=p_key AND state='deleting' FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.learn_object_collections WHERE object_key=p_key AND collection_id=p_token AND state='deleting') OR public.learn_object_referenced(p_key) THEN RAISE EXCEPTION 'COLLECTION_CHANGED' USING ERRCODE='23505';END IF;
 UPDATE public.learn_storage_objects SET state='deleted' WHERE object_key=p_key;
 UPDATE public.learn_object_collections SET state='deleted' WHERE object_key=p_key;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES('service:object-collector','object.collected',p_token);
END $$;
CREATE FUNCTION public.learn_next_collection() RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT key FROM (SELECT object_key AS key FROM public.learn_object_collections WHERE state='deleting' UNION SELECT object_key FROM public.learn_package_output_attempts WHERE not_before<=statement_timestamp() UNION SELECT object_key FROM public.learn_retired_asset_bytes) candidates WHERE NOT public.learn_object_referenced(key) AND NOT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=key AND state='deleted') LIMIT 1
$$;
CREATE TABLE public.learn_file_conversion_leases(review_id text PRIMARY KEY REFERENCES public.learn_file_review_requests(id),worker text NOT NULL,generation bigint NOT NULL,attempts integer NOT NULL,lease_until timestamptz NOT NULL,finished boolean NOT NULL DEFAULT false);
CREATE FUNCTION public.learn_claim_file_conversion(p_worker text,p_seconds integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_file_review_requests; lease public.learn_file_conversion_leases;
BEGIN
 IF p_worker IS NULL OR p_worker !~ '^[a-zA-Z0-9._-]{1,64}$' OR p_seconds IS NULL OR p_seconds NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'INVALID_LEASE' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM public.learn_file_review_requests ORDER BY id FOR UPDATE;
 UPDATE public.learn_file_review_requests SET state='failed' WHERE state='prepared' AND created_at<=statement_timestamp()-interval '15 minutes';
 IF EXISTS(SELECT 1 FROM public.learn_file_conversion_leases l JOIN public.learn_file_review_requests p ON p.id=l.review_id WHERE NOT l.finished AND l.lease_until>statement_timestamp() AND p.state='prepared') THEN RETURN NULL;END IF;
 FOR r IN SELECT * FROM public.learn_file_review_requests WHERE state='prepared' ORDER BY created_at,id FOR UPDATE SKIP LOCKED LOOP
  IF NOT public.learn_file_review_current(r.id) THEN UPDATE public.learn_file_review_requests SET state='stale' WHERE id=r.id;CONTINUE;END IF;
  SELECT * INTO lease FROM public.learn_file_conversion_leases WHERE review_id=r.id FOR UPDATE;
  IF FOUND AND lease.attempts>=3 THEN UPDATE public.learn_file_review_requests SET state='failed' WHERE id=r.id;CONTINUE;END IF;
  INSERT INTO public.learn_file_conversion_leases VALUES(r.id,p_worker,1,1,statement_timestamp()+make_interval(secs=>p_seconds),false) ON CONFLICT(review_id) DO UPDATE SET worker=p_worker,generation=public.learn_file_conversion_leases.generation+1,attempts=public.learn_file_conversion_leases.attempts+1,lease_until=statement_timestamp()+make_interval(secs=>p_seconds),finished=false RETURNING * INTO lease;
  RETURN jsonb_build_object('reviewId',r.id,'worker',p_worker,'generation',lease.generation);
 END LOOP;RETURN NULL;
END $$;
CREATE FUNCTION public.learn_read_file_conversion(p_id text,p_worker text,p_generation bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM 1 FROM public.learn_file_conversion_leases WHERE review_id=p_id AND worker=p_worker AND generation=p_generation AND lease_until>statement_timestamp() AND NOT finished FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN public.learn_file_review_input(p_id);
END $$;
CREATE FUNCTION public.learn_finish_file_conversion(p_id text,p_worker text,p_generation bigint,p_fp text,p_pages jsonb,p_converter text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM public.learn_read_file_conversion(p_id,p_worker,p_generation);
 PERFORM public.learn_register_file_review(p_id,p_fp,p_pages,p_converter);
 UPDATE public.learn_file_conversion_leases SET finished=true WHERE review_id=p_id;
END $$;
CREATE FUNCTION public.learn_fail_file_conversion(p_id text,p_worker text,p_generation bigint) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE public.learn_file_conversion_leases SET finished=true WHERE review_id=p_id AND worker=p_worker AND generation=p_generation AND lease_until>statement_timestamp() AND NOT finished;
 IF FOUND THEN PERFORM public.learn_fail_file_review(p_id);END IF;
END $$;
DO $$DECLARE t text; f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_source_classifications','learn_object_reference_epochs','learn_file_conversion_leases','learn_object_security','learn_object_subjects','learn_retired_asset_bytes','learn_package_output_attempts','learn_object_collections'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);END LOOP;
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('learn_touch_object_reference','learn_initialize_object_epoch','learn_guard_artifact_source_reference','learn_claim_file_conversion','learn_read_file_conversion','learn_finish_file_conversion','learn_fail_file_conversion','learn_course_object_owned','learn_share_course_object','learn_guard_object_reference','learn_retire_asset_bytes','learn_object_referenced','learn_reserve_package_output','learn_prepare_object_collection','learn_finish_object_collection','learn_next_collection') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);END LOOP;
END $$;
COMMIT;
