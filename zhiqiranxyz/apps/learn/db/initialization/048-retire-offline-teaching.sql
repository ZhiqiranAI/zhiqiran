-- Forward-only cutover. Keep historical rows, object bytes, and installed 001–047.
BEGIN;

-- Terminate old leases before changing bindings. Historical result references
-- stay registered for inventory and retention review.
UPDATE public.learn_package_jobs
SET state = 'canceled', generation = generation + 1, lease_until = NULL
WHERE state IN ('queued', 'running', 'succeeded');

UPDATE public.learn_document_exports SET state = 'failed'
WHERE state = 'prepared';

UPDATE public.learn_enrollments SET active = false
WHERE mode = 'offline_cohort' AND active;
UPDATE public.learn_sessions SET opened = false WHERE opened;
UPDATE public.learn_delivery_grants SET active = false WHERE active;
UPDATE public.learn_releases SET active = false WHERE active;
UPDATE public.learn_subject_grants SET revoked = true
WHERE surface = 'teacher' AND NOT revoked;

UPDATE public.learn_download_approvals a SET approved = false
FROM public.learn_download_targets t JOIN public.learn_access_bindings b ON b.id = t.binding_id
WHERE a.target_id = t.id AND a.approved
  AND (b.delivery_mode IS DISTINCT FROM 'self_paced_online' OR b.audience <> 'learner');
UPDATE public.learn_download_targets t SET active = false
FROM public.learn_access_bindings b
WHERE b.id = t.binding_id AND t.active
  AND (b.delivery_mode IS DISTINCT FROM 'self_paced_online' OR b.audience <> 'learner');
UPDATE public.learn_file_review_requests r SET state = 'stale'
FROM public.learn_access_bindings b
WHERE b.id = r.binding_id AND r.state IN ('prepared','rendered','approved')
  AND (b.delivery_mode IS DISTINCT FROM 'self_paced_online' OR b.audience <> 'learner');
UPDATE public.learn_file_conversion_leases l SET finished = true, generation = l.generation + 1
FROM public.learn_file_review_requests r JOIN public.learn_access_bindings b ON b.id = r.binding_id
WHERE r.id = l.review_id AND NOT l.finished
  AND (b.delivery_mode IS DISTINCT FROM 'self_paced_online' OR b.audience <> 'learner');

UPDATE public.learn_publish_candidates SET state = 'stale', payload = NULL
WHERE state = 'prepared' AND plan->>'releaseScope' IS DISTINCT FROM 'L2-self-paced-online';

CREATE OR REPLACE FUNCTION public.learn_online_download_binding(p_binding text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.learn_access_bindings b
   WHERE b.id = p_binding AND b.site_state = 'published'
     AND b.delivery_mode = 'self_paced_online' AND b.audience = 'learner'
     AND b.access_scope = 'learner_delivery' AND b.purpose = 'download'
 );
$$;
REVOKE ALL ON FUNCTION public.learn_online_download_binding(text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_download_resource(p_asset text,p_binding text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE resource jsonb; b public.learn_access_bindings; obj public.learn_storage_objects;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner'
    OR p_context->>'kind' IS DISTINCT FROM 'self_paced'
    OR NOT public.learn_online_download_binding(p_binding) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501';
 END IF;
 SELECT * INTO b FROM public.learn_access_bindings
 WHERE id = p_binding AND asset_id = p_asset;
 IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501'; END IF;
 resource := public.learn_resolve_access('object', p_asset, 'download',
   p_context || jsonb_build_object('bindingId', p_binding));
 SELECT * INTO obj FROM public.learn_storage_objects WHERE object_key = resource->>'objectKey';
 RETURN resource || jsonb_build_object('size', obj.size, 'bindingId', b.id);
END $$;

CREATE OR REPLACE FUNCTION public.learn_resolve_access(p_kind text,p_resource text,p_action text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE subject text;
BEGIN
 IF p_context->>'kind' = 'cohort' OR current_setting('learn.surface',true) IN ('teacher','projection') THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501';
 END IF;
 IF p_kind = 'content' THEN SELECT subject_id INTO subject FROM public.learn_content_items WHERE id = p_resource;
 ELSIF p_kind = 'object' THEN SELECT subject_id INTO subject FROM public.learn_assets WHERE id = p_resource;
 END IF;
 IF subject IS NOT NULL AND NOT coalesce(public.learn_controlled_allowed(subject),false) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501';
 END IF;
 RETURN public.learn_resolve_access_before_controlled(p_kind,p_resource,p_action,p_context);
END $$;

CREATE OR REPLACE FUNCTION public.learn_read_current_course(p_subject text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner'
    OR p_context->>'kind' IS DISTINCT FROM 'self_paced'
    OR NOT coalesce(public.learn_controlled_allowed(p_subject),false) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501';
 END IF;
 RETURN public.learn_read_current_course_before_controlled(p_subject,p_context);
END $$;

-- Current-file review remains bound to the exact registered bytes, visible
-- node, classification, usage and generation. Only online uses can enter it.
CREATE OR REPLACE FUNCTION public.learn_file_use_valid(p_binding text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.learn_access_bindings b
   JOIN public.learn_assets a ON a.id = b.asset_id
   JOIN public.learn_storage_objects o ON o.object_key = a.object_key
   WHERE b.id = p_binding AND public.learn_online_download_binding(b.id)
     AND a.classification = 'learner' AND o.state = 'ready'
     AND public.learn_course_object_owned(o.object_key,b.subject_id,a.classification)
     AND o.sha256 = a.current_sha256
     AND a.mime IN ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document')
     AND EXISTS (
       WITH RECURSIVE path AS (
         SELECT n.*, ARRAY[n.id] seen, false cycle FROM public.learn_nodes n WHERE n.id = b.node_id
         UNION ALL
         SELECT n.*, p.seen || n.id, n.id = ANY(p.seen)
         FROM public.learn_nodes n JOIN path p ON p.parent_id = n.id WHERE NOT p.cycle
       )
       SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle) AND bool_or(parent_id IS NULL)
     )
 );
$$;

CREATE OR REPLACE FUNCTION public.learn_file_review_index(p_subject text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); result jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT public.learn_file_reviewer(p_subject,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT jsonb_build_object('subjectId',s.id,'subjectTitle',s.title,
 'bindings',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'assetId',a.id,'mime',a.mime,'fileSha256',a.current_sha256,'conditionDigest',b.condition_digest,'audience',b.audience,'purpose',b.purpose,'deliveryMethod',CASE WHEN b.purpose='download' THEN 'original_file' WHEN b.purpose='play' THEN 'media_stream' ELSE 'safe_preview' END,'fingerprint',public.learn_file_review_fingerprint(b.id),'canReview',public.learn_file_use_valid(b.id)) ORDER BY b.id),'[]') FROM public.learn_access_bindings b JOIN public.learn_assets a ON a.id=b.asset_id WHERE b.subject_id=s.id AND public.learn_online_download_binding(b.id)),
 'reviews',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'bindingId',r.binding_id,'assetId',r.asset_id,'fileSha256',r.file_sha256,'conditionDigest',r.condition_digest,'audience',r.audience,'purpose',r.purpose,'deliveryMethod',r.delivery_method,'fingerprint',r.fingerprint,'approvalNonce',r.approval_nonce,'state',CASE WHEN r.state='failed' THEN 'failed' WHEN NOT public.learn_file_review_current(r.id) THEN 'stale' ELSE r.state END,'previewDigest',r.preview_digest,'pageCount',r.page_count,'createdAt',r.created_at,'preparedBy',r.actor_id,'decidedBy',r.decided_by,'decidedAt',r.decided_at,'note',r.note) ORDER BY r.created_at,r.id),'[]') FROM public.learn_file_review_requests r WHERE r.subject_id=s.id AND public.learn_online_download_binding(r.binding_id))) INTO result FROM public.learn_subjects s WHERE s.id=p_subject;
 RETURN result;
END $$;
-- Preserve retired package and generated-document bytes for the later
-- inventory/retention decision, including output reserved before cutover.
CREATE OR REPLACE FUNCTION public.learn_object_referenced(p_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT public.learn_object_referenced_before_documents(p_key)
     OR EXISTS (SELECT 1 FROM public.learn_document_exports WHERE object_key = p_key)
     OR EXISTS (SELECT 1 FROM public.learn_package_jobs WHERE output_key = p_key)
     OR EXISTS (SELECT 1 FROM public.learn_package_output_attempts WHERE object_key = p_key);
$$;

CREATE OR REPLACE FUNCTION public.learn_offline_attempt_snapshot(
 p_subject text, p_enrollment text, p_session text, p_goal text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
 RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501';
END $$;

-- Revoke legacy runtime RPCs even when a prior application image is running.
-- 001–047 definitions remain to support forward upgrades and stored references.
DO $$
DECLARE fn regprocedure; role_name text;
BEGIN
 FOR fn IN SELECT oid::regprocedure FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND proname = ANY(ARRAY[
     'learn_people_command','learn_people_index','learn_invitation','learn_my_classes',
     'learn_classroom_context','learn_classroom_command','learn_session_materials',
     'learn_record_offline_delivery','learn_record_checkpoint','learn_projection_scope',
     'learn_import_course_sources','learn_prepare_document','learn_document_input',
     'learn_finish_document','learn_fail_document','learn_enqueue_package','learn_cancel_package',
     'learn_package_status','learn_package_download','learn_claim_package','learn_package_input',
     'learn_complete_package','learn_fail_package','learn_reserve_package_output'
   ])
 LOOP
   EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
   FOREACH role_name IN ARRAY ARRAY['learn_web_runtime','learn_worker_runtime','learn_preview_runtime']
   LOOP
     IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
       EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', fn, role_name);
     END IF;
   END LOOP;
 END LOOP;
END $$;

-- Reuse immutable candidates, content checks and independent review with online offerings.
CREATE OR REPLACE FUNCTION public.learn_publish_trial_audience(p_subject text,p_plan jsonb)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
 SELECT jsonb_array_length(p_plan->'trialUsers') > 0
 AND (p_plan->>'trialUntil')::timestamptz > statement_timestamp()
 AND NOT EXISTS (
   SELECT 1 FROM jsonb_array_elements(p_plan->'trialUsers') u
   WHERE u->>'surface' IS DISTINCT FROM 'learner'
   OR NOT EXISTS (
     SELECT 1 FROM public.learn_accounts a
     JOIN public.learn_trial_test_accounts t ON t.user_id = a.user_id
     JOIN public.learn_enrollments e ON e.user_id = a.user_id
     WHERE a.user_id = u->>'userId' AND a.active AND NOT t.revoked
       AND t.expires_at >= (p_plan->>'trialUntil')::timestamptz
       AND e.subject_id = p_subject AND p_plan->'offeringIds' ? e.offering_id
       AND e.mode = 'self_paced_online' AND e.active AND e.class_id IS NULL
       AND e.valid_from <= statement_timestamp() AND e.valid_until > statement_timestamp()
   )
 );
$$;

CREATE OR REPLACE FUNCTION public.learn_make_publish_binding(p_subject text,p_node text,p_lesson text,p_target text,p_asset boolean,p_audience text,p_offering text,p_release text,p_purpose text,p_stage text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; binding text; condition text; nonce text;
BEGIN
 binding:='pub.'||public.learn_publish_hash(jsonb_build_array(p_subject,p_node,p_target,p_asset,p_audience,p_offering,p_purpose));
 result:=jsonb_build_object('id',binding,'subjectId',p_subject,'nodeId',p_node,'lessonId',p_lesson,'targetId',p_target,'isAsset',p_asset,'audience',p_audience,'offeringId',p_offering,'releaseMode','self_paced_prerequisite','purpose',p_purpose,'stageKey',NULL);
 condition:=public.learn_publish_hash(result);
 SELECT release_nonce INTO nonce FROM public.learn_access_bindings WHERE id=binding AND condition_digest=condition AND site_state='published';
 RETURN result||jsonb_build_object('conditionDigest',condition,'releaseNonce',coalesce(nonce,gen_random_uuid()::text));
END $$;

CREATE OR REPLACE FUNCTION public.learn_prepare_publish(p_subject text,p_expected_draft text,p_expected_current text,p_plan jsonb,p_id text,p_nonce text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d public.learn_subject_drafts; epoch public.learn_publish_epochs; base text; node jsonb; lesson jsonb; block jsonb; artifact jsonb; binding jsonb;
 bindings jsonb:='[]'; targets jsonb:='[]'; manifest jsonb; target jsonb; asset public.learn_assets; obj public.learn_storage_objects; old public.learn_download_targets;
 offering text; reuse boolean; approved boolean; approval_nonce text; condition text; candidate_digest text; target_id text;
BEGIN
 PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject(p_subject));
 IF NOT coalesce(public.learn_publish_capability(p_subject,'prepare'),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT current_digest INTO base FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
 SELECT * INTO d FROM public.learn_subject_drafts WHERE subject_id=p_subject FOR UPDATE;
 SELECT * INTO epoch FROM public.learn_publish_epochs WHERE subject_id=p_subject FOR UPDATE;
 IF d.draft_digest IS DISTINCT FROM p_expected_draft OR base IS DISTINCT FROM p_expected_current OR d.payload->>'editorialState'<>'review_ready' THEN RAISE EXCEPTION 'DRAFT_OR_CURRENT_CHANGED' USING ERRCODE='23505'; END IF;
 IF jsonb_typeof(p_plan) IS DISTINCT FROM 'object' OR p_plan->>'target' IS NULL OR jsonb_typeof(p_plan->'offeringIds') IS DISTINCT FROM 'array' OR jsonb_typeof(p_plan->'trialUsers') IS DISTINCT FROM 'array' OR jsonb_typeof(p_plan->'artifacts') IS DISTINCT FROM 'array' OR p_plan->>'target' NOT IN ('trial','formal') OR p_plan->>'releaseScope' IS DISTINCT FROM 'L2-self-paced-online' OR jsonb_array_length(p_plan->'offeringIds')=0 THEN RAISE EXCEPTION 'INVALID_PLAN' USING ERRCODE='22023'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a
   WHERE a->>'audience' IS DISTINCT FROM 'learner' OR a->>'release' IS DISTINCT FROM 'lesson'
     OR a->>'stageKey' IS NOT NULL OR a->>'purpose' NOT IN ('download','play')
     OR NOT coalesce(p_plan->'offeringIds' ? (a->>'offeringId'),false))
   OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_plan->'trialUsers') u WHERE u->>'surface' IS DISTINCT FROM 'learner')
   OR (p_plan->>'target' = 'formal' AND jsonb_array_length(p_plan->'trialUsers') > 0) THEN
  RAISE EXCEPTION 'INVALID_PLAN' USING ERRCODE='22023';
 END IF;
 FOR offering IN SELECT jsonb_array_elements_text(p_plan->'offeringIds') LOOP
  IF NOT EXISTS(SELECT 1 FROM public.learn_offerings WHERE id=offering AND subject_id=p_subject AND mode='self_paced_online') OR NOT(d.payload->'subject'->'deliveryModes'?'self_paced') THEN RAISE EXCEPTION 'INVALID_OFFERING' USING ERRCODE='23514'; END IF;
 END LOOP;
 PERFORM public.learn_check_course_requirements(d.payload,p_plan);
 IF p_plan->>'target'='trial' AND NOT coalesce(public.learn_publish_trial_audience(p_subject,p_plan),false) THEN RAISE EXCEPTION 'INVALID_TRIAL_AUDIENCE' USING ERRCODE='23514'; END IF;
 FOR node IN SELECT value FROM jsonb_array_elements(d.payload->'nodes') LOOP
  IF NOT public.learn_candidate_node_visible(d.payload,node->>'id',false) THEN CONTINUE; END IF;
  SELECT value INTO lesson FROM jsonb_array_elements(d.payload->'lessons') WHERE value->>'id'=node->>'lessonId';
  IF lesson IS NULL THEN CONTINUE; END IF;
  FOR block IN SELECT value FROM jsonb_array_elements(lesson->'blocks') LOOP
   IF node->>'audience'<>'learner' OR block->>'audience'<>'learner' THEN CONTINUE; END IF;
   IF block->>'release' IS DISTINCT FROM 'lesson' THEN RAISE EXCEPTION 'INVALID_PLAN' USING ERRCODE='22023'; END IF;
   FOR offering IN SELECT jsonb_array_elements_text(p_plan->'offeringIds') LOOP
     bindings:=bindings||jsonb_build_array(public.learn_make_publish_binding(p_subject,node->>'id',lesson->>'id',block->>'id',false,'learner',offering,block->>'release','read',coalesce(block->>'stageKey',block->>'assetId',block->>'id')));
   END LOOP;
   IF block->>'kind'<>'text' THEN
    IF NOT EXISTS(SELECT 1 FROM public.learn_assets WHERE id=block->>'assetId' AND subject_id=p_subject AND
     ((block->>'kind'='video' AND mime LIKE 'video/%') OR (block->>'kind'='caption' AND mime='text/vtt'))) THEN RAISE EXCEPTION 'INVALID_MEDIA_TYPE' USING ERRCODE='23514'; END IF;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_plan->'offeringIds') o
     WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a
       WHERE a->>'assetId'=block->>'assetId' AND a->>'nodeId'=node->>'id'
         AND a->>'purpose'='play' AND a->>'offeringId'=o))
    THEN RAISE EXCEPTION 'MISSING_OR_WIDER_MEDIA_BINDING' USING ERRCODE='23514'; END IF;
   END IF;
  END LOOP;
 END LOOP;
 FOR artifact IN SELECT value FROM jsonb_array_elements(p_plan->'artifacts') LOOP
  SELECT value INTO node FROM jsonb_array_elements(d.payload->'nodes') WHERE value->>'id'=artifact->>'nodeId' AND value->>'lessonId' IS NOT NULL;
  IF node IS NULL THEN RAISE EXCEPTION 'INVALID_ARTIFACT_NODE' USING ERRCODE='23514'; END IF;
  IF NOT public.learn_candidate_node_visible(d.payload,node->>'id',false) THEN CONTINUE; END IF;
  SELECT * INTO asset FROM public.learn_assets WHERE id=artifact->>'assetId' AND subject_id=p_subject FOR UPDATE;
  IF asset.id IS NULL OR asset.classification<>'learner' OR node->>'audience'<>'learner' THEN
   RAISE EXCEPTION 'INVALID_ARTIFACT_SCOPE' USING ERRCODE='23514';
  END IF;
  SELECT * INTO obj FROM public.learn_storage_objects WHERE object_key=asset.object_key AND public.learn_course_object_owned(object_key,p_subject,asset.classification) AND state='ready' AND sha256=asset.current_sha256 FOR UPDATE;
  IF NOT FOUND OR (artifact->>'purpose'='play' AND NOT asset.play_ready) THEN RAISE EXCEPTION 'ARTIFACT_NOT_READY' USING ERRCODE='23514'; END IF;
  IF NOT public.learn_artifact_matches(asset.id,d.payload,'{}') THEN RAISE EXCEPTION 'STALE_ARTIFACT_GENERATION' USING ERRCODE='23514'; END IF;
  binding:=public.learn_make_publish_binding(p_subject,node->>'id',node->>'lessonId',asset.id,true,artifact->>'audience',artifact->>'offeringId',artifact->>'release',artifact->>'purpose',artifact->>'stageKey');
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(bindings) b WHERE b->>'id'=binding->>'id') THEN RAISE EXCEPTION 'DUPLICATE_BINDING' USING ERRCODE='23514'; END IF;
  bindings:=bindings||jsonb_build_array(binding);
  condition:=binding->>'conditionDigest';
  SELECT t.* INTO old FROM public.learn_download_targets t JOIN public.learn_download_approvals a ON a.target_id=t.id AND a.approval_nonce=t.approval_nonce AND a.approved
   WHERE t.binding_id=binding->>'id' AND t.asset_id=asset.id AND t.file_sha256=asset.current_sha256 AND t.condition_digest=condition AND t.active;
  reuse:=FOUND AND artifact->>'purpose'='download' AND public.learn_file_approval_current(old.id); approved:=reuse;
  approval_nonce:=CASE WHEN reuse THEN old.approval_nonce ELSE gen_random_uuid()::text END;
  SELECT id INTO target_id FROM public.learn_download_targets WHERE binding_id=binding->>'id';
  target_id:=coalesce(target_id,'target.'||public.learn_publish_hash(to_jsonb(binding->>'id')));
  target:=jsonb_build_object('id',target_id,'assetId',asset.id,'bindingId',binding->>'id','nodeId',node->>'id','lessonId',node->>'lessonId','fileSha256',asset.current_sha256,'conditionDigest',condition,'approvalNonce',approval_nonce,'audience',artifact->>'audience','purpose',artifact->>'purpose','required',(artifact->>'required')::boolean,'reuse',reuse);
  target:=target||jsonb_build_object('fingerprint',public.learn_publish_hash(jsonb_build_array(asset.id,binding->>'id',asset.current_sha256,p_subject,artifact->>'audience',artifact->>'purpose',condition,approval_nonce)));
  targets:=targets||jsonb_build_array(target||jsonb_build_object('approved',approved));
 END LOOP;
 manifest:=jsonb_build_object('bindings',bindings,'targets',targets);
 candidate_digest:=public.learn_publish_hash(jsonb_build_object('payload',d.payload,'plan',p_plan,'manifest',manifest,'draftDigest',d.draft_digest,'baseDigest',base,'draftRevision',epoch.draft_revision,'policyRevision',epoch.policy_revision,'publishNonce',p_nonce));
 UPDATE public.learn_publish_candidates SET state='stale',payload=NULL WHERE subject_id=p_subject AND state='prepared';
 INSERT INTO public.learn_publish_candidates(id,subject_id,draft_digest,base_digest,draft_revision,policy_revision,payload,plan,manifest,candidate_digest,publish_nonce,prepared_by)
 VALUES(p_id,p_subject,d.draft_digest,base,epoch.draft_revision,epoch.policy_revision,d.payload,p_plan,manifest,candidate_digest,p_nonce,current_setting('learn.actor_id',true));
 FOR target IN SELECT value FROM jsonb_array_elements(targets) LOOP
  INSERT INTO public.learn_publish_artifact_targets(candidate_id,id,data,approved) VALUES(p_id,target->>'id',target,(target->>'approved')::boolean);
 END LOOP;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(current_setting('learn.actor_id',true),'course.publish.prepare',p_id);
 RETURN candidate_digest;
END $$;

CREATE OR REPLACE FUNCTION public.learn_publish_subject(p_id text,p_digest text,p_nonce text,p_expected_draft text,p_expected_current text,p_review_revision bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.learn_publish_candidates; node jsonb; lesson jsonb; block jsonb; b jsonb; t public.learn_publish_artifact_targets; item_state text; payload jsonb; actor text:=current_setting('learn.actor_id',true);
BEGIN
 PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject(
  (SELECT subject_id FROM public.learn_publish_candidates WHERE id=p_id)));
 c:=public.learn_assert_publish_candidate(p_id,p_digest);
 IF c.plan->>'releaseScope' IS DISTINCT FROM 'L2-self-paced-online' THEN
   RAISE EXCEPTION 'INVALID_PLAN' USING ERRCODE='22023';
 END IF;
 IF NOT coalesce(public.learn_publish_capability(c.subject_id,'publish'),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF p_nonce IS DISTINCT FROM c.publish_nonce OR p_expected_draft IS DISTINCT FROM c.draft_digest OR p_expected_current IS DISTINCT FROM c.base_digest OR p_review_revision IS DISTINCT FROM c.review_revision THEN RAISE EXCEPTION 'PUBLISH_EXPECTATION_CHANGED' USING ERRCODE='23505'; END IF;
 IF EXISTS(SELECT 1 FROM (VALUES('content'),('safety')) AS required(kind) WHERE NOT EXISTS(SELECT 1 FROM public.learn_publish_reviews r WHERE r.candidate_id=c.id AND r.kind=required.kind AND r.approved)) OR
 EXISTS(SELECT 1 FROM public.learn_publish_artifact_targets WHERE candidate_id=c.id AND (data->>'required')::boolean AND NOT approved) THEN RAISE EXCEPTION 'REVIEW_REQUIRED' USING ERRCODE='23514'; END IF;
 IF c.plan->>'target'='trial' THEN
  IF NOT coalesce(public.learn_publish_trial_audience(c.subject_id,c.plan),false) THEN RAISE EXCEPTION 'TRIAL_AUDIENCE_CHANGED' USING ERRCODE='23505'; END IF;
 ELSE
  PERFORM 1 FROM public.learn_publish_formal_admissions WHERE candidate_id=c.id FOR UPDATE;
  IF c.payload->'subject'->>'contentStatus'<>'authored' OR NOT public.learn_publish_formal_admitted(c) OR
   NOT EXISTS(SELECT 1 FROM public.learn_publish_reviews WHERE candidate_id=c.id AND kind='teaching' AND approved) THEN RAISE EXCEPTION 'FORMAL_NOT_ADMITTED' USING ERRCODE='23514'; END IF;
 END IF;
 -- The locked monotonic policy generation protects every captured object,
 -- condition, approval and role. Statements below use this same DB snapshot.
 item_state:=CASE WHEN c.plan->>'target'='trial' THEN 'trial' ELSE 'published' END;
 payload:=jsonb_set(c.payload,'{teachingCheck}',coalesce((SELECT jsonb_build_object('state','verified','evidence',jsonb_build_array(evidence)) FROM public.learn_publish_reviews WHERE candidate_id=c.id AND kind='teaching' AND approved),'{"state":"NOT_RUN","evidence":[]}'::jsonb));
 FOR lesson IN SELECT value FROM jsonb_array_elements(payload->'lessons') LOOP
  INSERT INTO public.learn_lessons VALUES(lesson->>'id',c.subject_id) ON CONFLICT(id) DO NOTHING;
  FOR block IN SELECT value FROM jsonb_array_elements(lesson->'blocks') LOOP
   INSERT INTO public.learn_content_items(id,subject_id,classification,body,body_digest,site_state,deleted)
   VALUES(block->>'id',c.subject_id,CASE WHEN block->>'audience'='learner' THEN 'learner' ELSE 'teacher' END,block->>'markdown',encode(sha256(convert_to(block->>'markdown','UTF8')),'hex'),item_state,false)
   ON CONFLICT(id) DO UPDATE SET classification=EXCLUDED.classification,body=EXCLUDED.body,body_digest=EXCLUDED.body_digest,site_state=EXCLUDED.site_state,deleted=false;
  END LOOP;
 END LOOP;
 FOR node IN SELECT value FROM jsonb_array_elements(payload->'nodes') LOOP
  INSERT INTO public.learn_nodes(id,subject_id,parent_id,hidden) VALUES(node->>'id',c.subject_id,NULL,(node->>'hidden')::boolean) ON CONFLICT(id) DO UPDATE SET hidden=EXCLUDED.hidden;
 END LOOP;
 FOR node IN SELECT value FROM jsonb_array_elements(payload->'nodes') LOOP
  UPDATE public.learn_nodes SET parent_id=node->>'parentId' WHERE id=node->>'id' AND subject_id=c.subject_id;
 END LOOP;
 UPDATE public.learn_nodes SET hidden=true WHERE subject_id=c.subject_id AND id NOT IN (SELECT n->>'id' FROM jsonb_array_elements(payload->'nodes') n);
 UPDATE public.learn_content_items SET site_state='withdrawn',deleted=true WHERE subject_id=c.subject_id AND id NOT IN(SELECT bl->>'id' FROM jsonb_array_elements(payload->'lessons') ls CROSS JOIN LATERAL jsonb_array_elements(ls->'blocks') bl);
 UPDATE public.learn_access_bindings SET site_state='withdrawn' WHERE subject_id=c.subject_id AND id NOT IN(SELECT x->>'id' FROM jsonb_array_elements(c.manifest->'bindings') x) AND site_state<>'withdrawn';
 FOR b IN SELECT value FROM jsonb_array_elements(c.manifest->'bindings') LOOP
  INSERT INTO public.learn_access_bindings(id,subject_id,site_state,content_id,asset_id,node_id,lesson_id,access_scope,offering_id,delivery_mode,audience,purpose,release_mode,condition_digest,release_nonce,stage_key)
  VALUES(b->>'id',c.subject_id,'published',CASE WHEN NOT (b->>'isAsset')::boolean THEN b->>'targetId' END,CASE WHEN (b->>'isAsset')::boolean THEN b->>'targetId' END,b->>'nodeId',b->>'lessonId','learner_delivery',b->>'offeringId','self_paced_online',b->>'audience',b->>'purpose',b->>'releaseMode',b->>'conditionDigest',b->>'releaseNonce',b->>'stageKey')
  ON CONFLICT(id) DO UPDATE SET site_state='published',content_id=EXCLUDED.content_id,asset_id=EXCLUDED.asset_id,node_id=EXCLUDED.node_id,lesson_id=EXCLUDED.lesson_id,access_scope=EXCLUDED.access_scope,offering_id=EXCLUDED.offering_id,delivery_mode=EXCLUDED.delivery_mode,audience=EXCLUDED.audience,purpose=EXCLUDED.purpose,release_mode=EXCLUDED.release_mode,condition_digest=EXCLUDED.condition_digest,release_nonce=EXCLUDED.release_nonce,stage_key=EXCLUDED.stage_key;
 END LOOP;
 FOR t IN SELECT * FROM public.learn_publish_artifact_targets WHERE candidate_id=c.id LOOP
  IF t.data->>'purpose'<>'download' THEN CONTINUE; END IF;
  INSERT INTO public.learn_download_targets(id,binding_id,asset_id,file_sha256,condition_digest,approval_nonce,active)
  VALUES(t.id,t.data->>'bindingId',t.data->>'assetId',t.data->>'fileSha256',t.data->>'conditionDigest',t.data->>'approvalNonce',t.approved)
  ON CONFLICT(id) DO UPDATE SET asset_id=EXCLUDED.asset_id,file_sha256=EXCLUDED.file_sha256,condition_digest=EXCLUDED.condition_digest,approval_nonce=EXCLUDED.approval_nonce,active=EXCLUDED.active;
  INSERT INTO public.learn_download_approvals VALUES(t.id,t.data->>'approvalNonce',t.approved) ON CONFLICT(target_id,approval_nonce) DO UPDATE SET approved=EXCLUDED.approved;
 END LOOP;
 DELETE FROM public.learn_subject_grants WHERE subject_id=c.subject_id AND capability='trial_access';
 IF c.plan->>'target'='trial' THEN
  INSERT INTO public.learn_subject_grants(user_id,subject_id,surface,capability,expires_at)
  SELECT u->>'userId',c.subject_id,u->>'surface','trial_access',(c.plan->>'trialUntil')::timestamptz FROM jsonb_array_elements(c.plan->'trialUsers') u;
 END IF;
 INSERT INTO public.learn_current_courses VALUES(c.subject_id,payload,c.candidate_digest) ON CONFLICT(subject_id) DO UPDATE SET payload=EXCLUDED.payload,content_digest=EXCLUDED.content_digest;
 UPDATE public.learn_subjects SET title=payload->'subject'->>'title',current_digest=c.candidate_digest WHERE id=c.subject_id;
 INSERT INTO public.learn_course_publications VALUES(c.subject_id,c.id,c.publish_nonce,c.plan->>'target',c.plan->>'releaseScope') ON CONFLICT(subject_id) DO UPDATE SET candidate_id=EXCLUDED.candidate_id,publish_nonce=EXCLUDED.publish_nonce,site_state=EXCLUDED.site_state,release_scope=EXCLUDED.release_scope;
 INSERT INTO public.learn_publication_outbox(subject_id,candidate_id,kind) VALUES(c.subject_id,c.id,'content_changed'),(c.subject_id,c.id,'cleanup_check');
 UPDATE public.learn_publish_candidates SET state=CASE WHEN id=c.id THEN 'published' ELSE 'stale' END,payload=NULL WHERE subject_id=c.subject_id AND state='prepared';
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'course.publish.'||(c.plan->>'target'),c.id);
 RETURN jsonb_build_object('subjectId',c.subject_id,'currentDigest',c.candidate_digest,'siteState',c.plan->>'target','publishNonce',c.publish_nonce);
END $$;

COMMIT;
