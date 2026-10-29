-- Explicit empty-L1/additive development schema. Real Web/Push never DDL.
BEGIN;
CREATE TABLE public.learn_file_review_requests(
 id text PRIMARY KEY,subject_id text NOT NULL REFERENCES public.learn_subjects(id),binding_id text NOT NULL REFERENCES public.learn_access_bindings(id),
 asset_id text NOT NULL REFERENCES public.learn_assets(id),actor_id text NOT NULL REFERENCES public.learn_accounts(user_id),
 file_sha256 text NOT NULL,condition_digest text NOT NULL,audience text NOT NULL,purpose text NOT NULL,delivery_method text NOT NULL CHECK(delivery_method='original_file'),
 fingerprint text NOT NULL,approval_nonce text NOT NULL UNIQUE,
 state text NOT NULL CHECK(state IN('prepared','rendered','approved','rejected','revoked','failed','stale')),
 preview_digest text,page_count integer NOT NULL DEFAULT 0 CHECK(page_count BETWEEN 0 AND 12),created_at timestamptz NOT NULL DEFAULT now(),note text,decided_by text REFERENCES public.learn_accounts(user_id),decided_at timestamptz
);
CREATE TABLE public.learn_file_approval_uses(target_id text PRIMARY KEY REFERENCES public.learn_download_targets(id),review_id text NOT NULL REFERENCES public.learn_file_review_requests(id),fingerprint text NOT NULL,delivery_method text NOT NULL CHECK(delivery_method='original_file'));
CREATE TABLE public.learn_file_review_pages(
 review_id text REFERENCES public.learn_file_review_requests(id),page_no integer CHECK(page_no BETWEEN 1 AND 12),png bytea NOT NULL CHECK(octet_length(png) BETWEEN 24 AND 8388608),
 digest text NOT NULL,width integer NOT NULL CHECK(width BETWEEN 1 AND 1600),height integer NOT NULL CHECK(height BETWEEN 1 AND 1600),PRIMARY KEY(review_id,page_no)
);
CREATE TABLE public.learn_file_review_reads(review_id text,page_no integer,actor_id text REFERENCES public.learn_accounts(user_id),digest text NOT NULL,read_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(review_id,page_no,actor_id),FOREIGN KEY(review_id,page_no) REFERENCES public.learn_file_review_pages(review_id,page_no));
CREATE TABLE public.learn_file_review_commands(request_id text PRIMARY KEY,actor_id text NOT NULL,subject_id text NOT NULL,payload_hash text NOT NULL,result jsonb NOT NULL);
CREATE FUNCTION public.learn_file_reviewer(p_subject text,p_actor text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_accounts a JOIN public.learn_publish_grants g USING(user_id) WHERE a.user_id=p_actor AND a.active AND g.subject_id=p_subject AND g.capability='artifact_review' AND NOT g.revoked AND g.expires_at>statement_timestamp())
$$;
CREATE FUNCTION public.learn_file_review_fingerprint(p_binding text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_publish_hash(jsonb_build_object('binding',to_jsonb(b),'asset',to_jsonb(a),'object',to_jsonb(o),'generation',e.generation,'deliveryMethod','original_file')) FROM public.learn_access_bindings b JOIN public.learn_assets a ON a.id=b.asset_id JOIN public.learn_storage_objects o ON o.object_key=a.object_key JOIN public.learn_delivery_epochs e ON e.binding_id=b.id WHERE b.id=p_binding
$$;
CREATE FUNCTION public.learn_file_use_valid(p_binding text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_access_bindings b JOIN public.learn_assets a ON a.id=b.asset_id JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE b.id=p_binding AND b.site_state='published' AND b.purpose='download' AND b.audience IN('learner','teacher') AND ((a.classification='learner' AND b.audience IN('learner','teacher')) OR (a.classification='teacher' AND b.audience='teacher')) AND o.state='ready' AND public.learn_course_object_owned(o.object_key,b.subject_id,a.classification) AND o.sha256=a.current_sha256 AND a.mime IN('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document') AND EXISTS(WITH RECURSIVE path AS(SELECT n.*,ARRAY[n.id] seen,false cycle FROM public.learn_nodes n WHERE n.id=b.node_id UNION ALL SELECT n.*,p.seen||n.id,n.id=ANY(p.seen) FROM public.learn_nodes n JOIN path p ON p.parent_id=n.id WHERE NOT p.cycle) SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle) AND bool_or(parent_id IS NULL)))
$$;
CREATE FUNCTION public.learn_file_review_current(p_review text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_file_review_requests r WHERE r.id=p_review AND r.fingerprint=public.learn_file_review_fingerprint(r.binding_id) AND public.learn_file_use_valid(r.binding_id) AND (r.state IN('approved','rejected','revoked') OR public.learn_file_reviewer(r.subject_id,r.actor_id)) AND r.state NOT IN('failed','stale'))
$$;
CREATE FUNCTION public.learn_file_approval_current(p_target text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT NOT EXISTS(SELECT 1 FROM public.learn_file_approval_uses WHERE target_id=p_target) OR EXISTS(SELECT 1 FROM public.learn_file_approval_uses u JOIN public.learn_file_review_requests r ON r.id=u.review_id JOIN public.learn_download_targets t ON t.id=u.target_id WHERE u.target_id=p_target AND r.state='approved' AND r.fingerprint=public.learn_file_review_fingerprint(r.binding_id) AND r.fingerprint=u.fingerprint AND t.approval_nonce=r.approval_nonce AND public.learn_file_use_valid(r.binding_id))
$$;
CREATE FUNCTION public.learn_file_review_index(p_subject text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT public.learn_file_reviewer(p_subject,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('subjectId',s.id,'subjectTitle',s.title,
 'bindings',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'assetId',a.id,'mime',a.mime,'fileSha256',a.current_sha256,'conditionDigest',b.condition_digest,'audience',b.audience,'purpose',b.purpose,'deliveryMethod',CASE WHEN b.purpose='download' THEN 'original_file' WHEN b.purpose='play' THEN 'media_stream' ELSE 'safe_preview' END,'fingerprint',public.learn_file_review_fingerprint(b.id),'canReview',public.learn_file_use_valid(b.id)) ORDER BY b.id),'[]') FROM public.learn_access_bindings b JOIN public.learn_assets a ON a.id=b.asset_id WHERE b.subject_id=s.id AND b.site_state='published'),
 'reviews',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'bindingId',r.binding_id,'assetId',r.asset_id,'fileSha256',r.file_sha256,'conditionDigest',r.condition_digest,'audience',r.audience,'purpose',r.purpose,'deliveryMethod',r.delivery_method,'fingerprint',r.fingerprint,'approvalNonce',r.approval_nonce,'state',CASE WHEN r.state='failed' THEN 'failed' WHEN NOT public.learn_file_review_current(r.id) THEN 'stale' ELSE r.state END,'previewDigest',r.preview_digest,'pageCount',r.page_count,'createdAt',r.created_at,'preparedBy',r.actor_id,'decidedBy',r.decided_by,'decidedAt',r.decided_at,'note',r.note) ORDER BY r.created_at,r.id),'[]') FROM public.learn_file_review_requests r WHERE r.subject_id=s.id)) INTO result FROM public.learn_subjects s WHERE s.id=p_subject;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_prepare_file_review(p_subject text,p jsonb,p_id text,p_nonce text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); b public.learn_access_bindings; a public.learn_assets; prior public.learn_file_review_commands; fp text; result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT public.learn_file_reviewer(p_subject,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
 SELECT * INTO prior FROM public.learn_file_review_commands WHERE request_id=p->>'requestId';
 IF FOUND THEN IF prior.actor_id<>actor OR prior.subject_id<>p_subject OR prior.payload_hash<>public.learn_publish_hash(p) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='23505';END IF;RETURN prior.result;END IF;
 SELECT * INTO b FROM public.learn_access_bindings WHERE id=p->>'bindingId' AND subject_id=p_subject;
 IF NOT FOUND OR NOT public.learn_file_use_valid(b.id) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 fp:=public.learn_file_review_fingerprint(b.id);
 IF p->>'action' IS DISTINCT FROM 'prepare' OR p->>'deliveryMethod' IS DISTINCT FROM 'original_file' OR p->>'expectedFingerprint' IS DISTINCT FROM fp OR p->>'requestId' IS NULL THEN RAISE EXCEPTION 'FILE_CHANGED' USING ERRCODE='23505';END IF;
 SELECT * INTO a FROM public.learn_assets WHERE id=b.asset_id;
 UPDATE public.learn_file_review_requests SET state='stale' WHERE binding_id=b.id AND state IN('prepared','rendered');
 INSERT INTO public.learn_file_review_requests(id,subject_id,binding_id,asset_id,actor_id,file_sha256,condition_digest,audience,purpose,delivery_method,fingerprint,approval_nonce,state) VALUES(p_id,p_subject,b.id,a.id,actor,a.current_sha256,b.condition_digest,b.audience,b.purpose,'original_file',fp,p_nonce,'prepared');
 result:=jsonb_build_object('reviewId',p_id,'fingerprint',fp,'approvalNonce',p_nonce);
 INSERT INTO public.learn_file_review_commands VALUES(p->>'requestId',actor,p_subject,public.learn_publish_hash(p),result);
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'file.review.prepare',p_id);
 RETURN result;
END $$;
-- Trusted renderer publisher only. No raw original bytes enter Web DTOs.
CREATE FUNCTION public.learn_file_review_input(p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_file_review_requests;result jsonb;
BEGIN
 SELECT * INTO r FROM public.learn_file_review_requests WHERE id=p_id;
 IF NOT FOUND OR r.state<>'prepared' OR NOT public.learn_file_review_current(p_id) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('reviewId',r.id,'fingerprint',r.fingerprint,'fileSha256',r.file_sha256,'objectKey',a.object_key,'mime',a.mime,'size',o.size) INTO result FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE a.id=r.asset_id;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_register_file_review(p_id text,p_fp text,p_pages jsonb,p_converter text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_file_review_requests; page jsonb; n integer:=0; bytes bytea; digest text; total integer:=0; page_hashes jsonb:='[]';
BEGIN
 SELECT * INTO r FROM public.learn_file_review_requests WHERE id=p_id FOR UPDATE;
 IF FOUND AND r.state IN('rendered','approved') AND r.fingerprint=p_fp AND public.learn_file_review_current(p_id) THEN RETURN;END IF;
 IF NOT FOUND OR r.state<>'prepared' OR r.fingerprint<>p_fp OR NOT public.learn_file_review_current(p_id) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF jsonb_typeof(p_pages) IS DISTINCT FROM 'array' OR jsonb_array_length(p_pages) NOT BETWEEN 1 AND 12 OR coalesce(length(p_converter),0) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'INVALID_PREVIEW' USING ERRCODE='23514';END IF;
 FOR page IN SELECT value FROM jsonb_array_elements(p_pages) LOOP
  n:=n+1;bytes:=decode(page->>'png','base64');total:=total+octet_length(bytes);
  IF total>8388608 OR substring(bytes FROM 1 FOR 8)<>decode('89504e470d0a1a0a','hex') THEN RAISE EXCEPTION 'INVALID_PREVIEW' USING ERRCODE='23514';END IF;
  digest:=encode(sha256(bytes),'hex');
  INSERT INTO public.learn_file_review_pages VALUES(p_id,n,bytes,digest,(page->>'width')::integer,(page->>'height')::integer);page_hashes:=page_hashes||jsonb_build_array(digest);
 END LOOP;
 UPDATE public.learn_file_review_requests SET state='rendered',page_count=n,preview_digest=public.learn_publish_hash(jsonb_build_array(p_fp,page_hashes,p_converter)) WHERE id=p_id;
END $$;
CREATE FUNCTION public.learn_fail_file_review(p_id text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ UPDATE public.learn_file_review_requests SET state='failed' WHERE id=p_id AND state='prepared' $$;
CREATE FUNCTION public.learn_file_review_metadata(p_subject text,p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); r public.learn_file_review_requests;
BEGIN
 SELECT * INTO r FROM public.learn_file_review_requests WHERE id=p_id AND subject_id=p_subject;
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT FOUND OR NOT public.learn_file_reviewer(p_subject,actor) OR NOT public.learn_file_review_current(p_id) OR r.state NOT IN('rendered','approved') THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('reviewId',r.id,'fingerprint',r.fingerprint,'previewDigest',r.preview_digest,'approvalNonce',r.approval_nonce,'state',r.state,'pageCount',r.page_count);
END $$;
CREATE FUNCTION public.learn_read_file_review_page(p_subject text,p_id text,p_page integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; page public.learn_file_review_pages;
BEGIN
 PERFORM public.learn_file_review_metadata(p_subject,p_id);
 SELECT * INTO page FROM public.learn_file_review_pages WHERE review_id=p_id AND page_no=p_page;
 IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 INSERT INTO public.learn_file_review_reads VALUES(p_id,p_page,current_setting('learn.actor_id',true),page.digest,now()) ON CONFLICT(review_id,page_no,actor_id) DO UPDATE SET digest=excluded.digest,read_at=excluded.read_at;
 RETURN jsonb_build_object('png',encode(page.png,'base64'),'digest',page.digest);
END $$;
CREATE FUNCTION public.learn_decide_file_review(p_subject text,p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); r public.learn_file_review_requests; prior public.learn_file_review_commands; result jsonb; action text:=p->>'action'; target text;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT public.learn_file_reviewer(p_subject,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
 SELECT * INTO prior FROM public.learn_file_review_commands WHERE request_id=p->>'requestId';
 IF FOUND THEN IF prior.actor_id<>actor OR prior.subject_id<>p_subject OR prior.payload_hash<>public.learn_publish_hash(p) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='23505';END IF;RETURN prior.result;END IF;
 SELECT * INTO r FROM public.learn_file_review_requests WHERE id=p->>'reviewId' AND subject_id=p_subject FOR UPDATE;
 IF NOT FOUND OR NOT public.learn_file_review_current(r.id) OR p->>'fingerprint' IS DISTINCT FROM r.fingerprint OR p->>'previewDigest' IS DISTINCT FROM r.preview_digest OR p->>'approvalNonce' IS DISTINCT FROM r.approval_nonce OR action NOT IN('approve','reject','revoke') OR coalesce(length(btrim(p->>'note')),0) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'FILE_CHANGED' USING ERRCODE='23505';END IF;
 IF action='approve' THEN
  IF r.state<>'rendered' OR p->>'attested' IS DISTINCT FROM 'true' OR jsonb_typeof(p->'attested') IS DISTINCT FROM 'boolean' OR EXISTS(SELECT 1 FROM public.learn_file_review_pages pg WHERE pg.review_id=r.id AND NOT EXISTS(SELECT 1 FROM public.learn_file_review_reads rd WHERE rd.review_id=r.id AND rd.page_no=pg.page_no AND rd.actor_id=actor AND rd.digest=pg.digest)) THEN RAISE EXCEPTION 'PREVIEW_REQUIRED' USING ERRCODE='23514';END IF;
  target:='file-review.'||public.learn_publish_hash(to_jsonb(r.binding_id));
  IF EXISTS(SELECT 1 FROM public.learn_download_targets WHERE binding_id=r.binding_id) THEN SELECT id INTO target FROM public.learn_download_targets WHERE binding_id=r.binding_id;END IF;
  UPDATE public.learn_download_targets SET active=false WHERE binding_id=r.binding_id;
  INSERT INTO public.learn_download_targets VALUES(target,r.binding_id,r.asset_id,r.file_sha256,r.condition_digest,r.approval_nonce,true) ON CONFLICT(id) DO UPDATE SET file_sha256=excluded.file_sha256,condition_digest=excluded.condition_digest,approval_nonce=excluded.approval_nonce,active=true;
  INSERT INTO public.learn_download_approvals VALUES(target,r.approval_nonce,true);
  INSERT INTO public.learn_file_approval_uses VALUES(target,r.id,r.fingerprint,r.delivery_method) ON CONFLICT(target_id) DO UPDATE SET review_id=excluded.review_id,fingerprint=excluded.fingerprint,delivery_method=excluded.delivery_method;
  UPDATE public.learn_file_review_requests SET state='stale' WHERE binding_id=r.binding_id AND id<>r.id AND state IN('prepared','rendered','approved');
  UPDATE public.learn_file_review_requests SET state='approved',note=btrim(p->>'note'),decided_by=actor,decided_at=statement_timestamp() WHERE id=r.id;
 ELSE
  IF r.state NOT IN('rendered','approved') THEN RAISE EXCEPTION 'INVALID_REVIEW_STATE' USING ERRCODE='23505';END IF;
  UPDATE public.learn_download_targets SET active=false WHERE binding_id=r.binding_id;
  UPDATE public.learn_file_review_requests SET state='stale' WHERE binding_id=r.binding_id AND id<>r.id AND state IN('prepared','rendered','approved');
  UPDATE public.learn_file_review_requests SET state=CASE WHEN action='reject' THEN 'rejected' ELSE 'revoked' END,note=btrim(p->>'note'),decided_by=actor,decided_at=statement_timestamp() WHERE id=r.id;
 END IF;
 result:=jsonb_build_object('reviewId',r.id,'decision',action,'approvalNonce',r.approval_nonce);
 INSERT INTO public.learn_file_review_commands VALUES(p->>'requestId',actor,p_subject,public.learn_publish_hash(p),result);
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'file.review.'||action,r.id);
 RETURN result;
END $$;
CREATE FUNCTION public.learn_retire_file_reviewer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='learn_accounts' THEN
  UPDATE public.learn_file_review_requests SET state='stale' WHERE actor_id=OLD.user_id AND state IN('prepared','rendered') AND (TG_OP='DELETE' OR NEW.active IS DISTINCT FROM OLD.active);
 ELSE
  UPDATE public.learn_file_review_requests SET state='stale' WHERE actor_id=OLD.user_id AND subject_id=OLD.subject_id AND state IN('prepared','rendered') AND OLD.capability='artifact_review';
 END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER learn_retire_file_reviewer_role AFTER UPDATE OR DELETE ON public.learn_publish_grants FOR EACH ROW EXECUTE FUNCTION public.learn_retire_file_reviewer();
CREATE TRIGGER learn_retire_file_reviewer_account AFTER UPDATE OR DELETE ON public.learn_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_retire_file_reviewer();
DO $$DECLARE t text; f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_file_approval_uses','learn_file_review_requests','learn_file_review_pages','learn_file_review_reads','learn_file_review_commands'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);END LOOP;
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE 'learn_%file_review%' OR proname IN('learn_file_reviewer','learn_file_use_valid','learn_file_approval_current')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);END LOOP;
END $$;
COMMIT;
