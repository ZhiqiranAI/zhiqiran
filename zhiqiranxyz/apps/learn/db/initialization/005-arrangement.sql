-- Explicit pre-release L1 schema step. Never run by real Web startup/Push.
BEGIN;
CREATE TABLE public.learn_artifact_versions (
 asset_id text PRIMARY KEY REFERENCES public.learn_assets(id), generation bigint NOT NULL DEFAULT 1,
 byte_sha256 text NOT NULL, dependency_digest text NOT NULL, valid boolean NOT NULL DEFAULT true
);
CREATE TABLE public.learn_artifact_use_dependencies (
 output_asset_id text NOT NULL REFERENCES public.learn_assets(id), binding_id text NOT NULL REFERENCES public.learn_access_bindings(id),
 condition_digest text NOT NULL, release_nonce text NOT NULL, PRIMARY KEY(output_asset_id,binding_id)
);
CREATE FUNCTION public.learn_artifact_dependency_digest(p_asset text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_publish_hash(jsonb_build_object(
 'sources',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY source_kind,source_id,source_digest) FROM public.learn_artifact_dependencies d WHERE output_asset_id=p_asset),'[]'),
 'uses',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY binding_id) FROM public.learn_artifact_use_dependencies d WHERE output_asset_id=p_asset),'[]')))
$$;
CREATE FUNCTION public.learn_invalidate_artifacts(p_assets text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE affected text[];
BEGIN
 WITH RECURSIVE changed(id) AS (
 SELECT unnest(p_assets) UNION SELECT d.output_asset_id FROM public.learn_artifact_dependencies d JOIN changed c ON d.source_kind='object' AND d.source_id=c.id)
 SELECT array_agg(id) INTO affected FROM changed;
 INSERT INTO public.learn_artifact_versions(asset_id,byte_sha256,dependency_digest,valid)
 SELECT a.id,a.current_sha256,public.learn_artifact_dependency_digest(a.id),false FROM public.learn_assets a WHERE a.id=ANY(affected) AND a.classification<>'personal'
 ON CONFLICT(asset_id) DO UPDATE SET valid=false;
 UPDATE public.learn_download_targets SET active=false WHERE asset_id=ANY(affected) AND active;
 UPDATE public.learn_publish_epochs SET policy_revision=policy_revision+1 WHERE subject_id IN(SELECT subject_id FROM public.learn_assets WHERE id=ANY(affected));
END $$;
CREATE FUNCTION public.learn_artifact_source_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE affected text[]; record_data jsonb:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END; asset public.learn_assets;
BEGIN
 IF TG_TABLE_NAME IN ('learn_artifact_dependencies','learn_artifact_use_dependencies') THEN
  SELECT * INTO asset FROM public.learn_assets WHERE id=record_data->>'output_asset_id';
  IF asset.classification='personal' THEN RETURN NEW; END IF;
  IF TG_OP='INSERT' AND NOT EXISTS(SELECT 1 FROM public.learn_artifact_versions WHERE asset_id=asset.id) THEN
   INSERT INTO public.learn_artifact_versions(asset_id,byte_sha256,dependency_digest) VALUES(asset.id,asset.current_sha256,public.learn_artifact_dependency_digest(asset.id));
  ELSE PERFORM public.learn_invalidate_artifacts(ARRAY[asset.id]); END IF;
  UPDATE public.learn_publish_epochs SET policy_revision=policy_revision+1 WHERE subject_id=asset.subject_id;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND to_jsonb(OLD)=to_jsonb(NEW) THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='learn_content_items' THEN
  SELECT array_agg(output_asset_id) INTO affected FROM public.learn_artifact_dependencies WHERE source_kind='content' AND source_id=record_data->>'id' AND
   (TG_OP='DELETE' OR (record_data->>'deleted')::boolean OR record_data->>'site_state' NOT IN ('trial','published') OR source_digest IS DISTINCT FROM record_data->>'body_digest');
 ELSIF TG_TABLE_NAME='learn_assets' THEN
  SELECT array_agg(output_asset_id) INTO affected FROM public.learn_artifact_dependencies WHERE source_kind='object' AND source_id=record_data->>'id' AND
   (TG_OP='DELETE' OR source_digest IS DISTINCT FROM record_data->>'current_sha256');
 ELSIF TG_TABLE_NAME='learn_access_bindings' THEN
  SELECT array_agg(output_asset_id) INTO affected FROM public.learn_artifact_use_dependencies WHERE binding_id=record_data->>'id' AND
   (TG_OP='DELETE' OR record_data->>'site_state'<>'published' OR condition_digest IS DISTINCT FROM record_data->>'condition_digest' OR release_nonce IS DISTINCT FROM record_data->>'release_nonce');
 END IF;
 IF affected IS NOT NULL THEN PERFORM public.learn_invalidate_artifacts(affected); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_content_artifact_invalidation AFTER UPDATE OR DELETE ON public.learn_content_items FOR EACH ROW EXECUTE FUNCTION public.learn_artifact_source_changed();
CREATE TRIGGER learn_object_artifact_invalidation AFTER UPDATE OR DELETE ON public.learn_assets FOR EACH ROW EXECUTE FUNCTION public.learn_artifact_source_changed();
CREATE TRIGGER learn_binding_artifact_invalidation AFTER UPDATE OR DELETE ON public.learn_access_bindings FOR EACH ROW EXECUTE FUNCTION public.learn_artifact_source_changed();
CREATE TRIGGER learn_artifact_dependency_registration AFTER INSERT OR UPDATE OR DELETE ON public.learn_artifact_dependencies FOR EACH ROW EXECUTE FUNCTION public.learn_artifact_source_changed();
CREATE TRIGGER learn_artifact_use_registration AFTER INSERT OR UPDATE OR DELETE ON public.learn_artifact_use_dependencies FOR EACH ROW EXECUTE FUNCTION public.learn_artifact_source_changed();
-- Trusted generation registration is deliberately NOT granted to Web. A
-- converter/worker integration may receive a narrower delegated port in F05.
CREATE FUNCTION public.learn_register_artifact_generation(p_asset text,p_sha text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE asset public.learn_assets; generation bigint;
BEGIN
 SELECT * INTO asset FROM public.learn_assets WHERE id=p_asset AND classification<>'personal' FOR UPDATE;
 IF NOT FOUND OR asset.current_sha256 IS DISTINCT FROM p_sha OR NOT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=asset.object_key AND sha256=p_sha AND state='ready' AND public.learn_course_object_owned(object_key,asset.subject_id,asset.classification)) OR
 NOT EXISTS(SELECT 1 FROM public.learn_artifact_dependencies WHERE output_asset_id=p_asset) THEN RAISE EXCEPTION 'INVALID_ARTIFACT_GENERATION' USING ERRCODE='23514'; END IF;
 PERFORM public.learn_invalidate_artifacts(ARRAY[p_asset]);
 INSERT INTO public.learn_artifact_versions(asset_id,byte_sha256,dependency_digest,valid) VALUES(p_asset,p_sha,public.learn_artifact_dependency_digest(p_asset),true)
 ON CONFLICT(asset_id) DO UPDATE SET generation=public.learn_artifact_versions.generation+1,byte_sha256=EXCLUDED.byte_sha256,dependency_digest=EXCLUDED.dependency_digest,valid=true
 RETURNING learn_artifact_versions.generation INTO generation;
 RETURN generation;
END $$;
CREATE FUNCTION public.learn_candidate_node_visible(p_course jsonb,p_node text,p_learner boolean) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 WITH RECURSIVE path(node,seen,cycle) AS (
 SELECT n,ARRAY[n->>'id'],false FROM jsonb_array_elements(p_course->'nodes') n WHERE n->>'id'=p_node
 UNION ALL SELECT n,p.seen||(n->>'id'),(n->>'id')=ANY(p.seen) FROM jsonb_array_elements(p_course->'nodes') n JOIN path p ON p.node->>'parentId'=n->>'id' WHERE NOT p.cycle)
 SELECT coalesce(bool_and(NOT coalesce((node->>'hidden')::boolean,true) AND NOT cycle AND (NOT p_learner OR node->>'audience'='learner')) AND bool_or(node->>'parentId' IS NULL),false) FROM path
$$;
CREATE FUNCTION public.learn_artifact_matches(p_asset text,p_course jsonb,p_seen text[]) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_assets; v public.learn_artifact_versions; d public.learn_artifact_dependencies;
BEGIN
 IF p_asset=ANY(p_seen) THEN RETURN false; END IF;
 SELECT * INTO a FROM public.learn_assets WHERE id=p_asset AND classification<>'personal';
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO v FROM public.learn_artifact_versions WHERE asset_id=p_asset;
 IF FOUND AND (NOT v.valid OR v.byte_sha256<>a.current_sha256 OR v.dependency_digest<>public.learn_artifact_dependency_digest(p_asset)) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.learn_artifact_use_dependencies WHERE output_asset_id=p_asset) AND NOT EXISTS(SELECT 1 FROM public.learn_artifact_dependencies WHERE output_asset_id=p_asset) THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=a.object_key AND sha256=a.current_sha256 AND state='ready' AND public.learn_course_object_owned(object_key,a.subject_id,a.classification)) THEN RETURN false; END IF;
 FOR d IN SELECT * FROM public.learn_artifact_dependencies WHERE output_asset_id=p_asset LOOP
  IF d.source_kind='content' THEN
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_course->'lessons') l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks') b WHERE b->>'id'=d.source_id AND (a.classification<>'learner' OR b->>'audience'='learner') AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_course->'nodes') n WHERE n->>'lessonId'=l->>'id' AND public.learn_candidate_node_visible(p_course,n->>'id',a.classification='learner')) AND encode(sha256(convert_to(b->>'markdown','UTF8')),'hex')=d.source_digest) THEN RETURN false; END IF;
  ELSIF d.source_kind='object' THEN
   IF NOT EXISTS(SELECT 1 FROM public.learn_assets WHERE id=d.source_id AND subject_id=a.subject_id AND current_sha256=d.source_digest AND (a.classification<>'learner' OR classification='learner')) OR NOT public.learn_artifact_matches(d.source_id,p_course,p_seen||p_asset) THEN RETURN false; END IF;
  ELSE RETURN false; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.learn_artifact_use_dependencies use_row LEFT JOIN public.learn_access_bindings bind ON bind.id=use_row.binding_id WHERE use_row.output_asset_id=p_asset AND
 (bind.id IS NULL OR bind.site_state<>'published' OR bind.condition_digest<>use_row.condition_digest OR bind.release_nonce<>use_row.release_nonce OR NOT public.learn_candidate_node_visible(p_course,bind.node_id,a.classification='learner'))) THEN RETURN false; END IF;
 RETURN true;
END $$;
CREATE FUNCTION public.learn_check_course_requirements(p_course jsonb,p_plan jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE lesson jsonb; dependency text; asset text; offering text; visited text[]; cursor_id text; queue text[];
BEGIN
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_course->'nodes') n WHERE n->>'lessonId' IS NOT NULL AND public.learn_candidate_node_visible(p_course,n->>'id',true)) THEN RAISE EXCEPTION 'NO_VISIBLE_LESSON' USING ERRCODE='23514'; END IF;
 FOR lesson IN SELECT lesson_data FROM jsonb_array_elements(p_course->'lessons') AS lessons(lesson_data) WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(p_course->'nodes') n WHERE n->>'lessonId'=lesson_data->>'id' AND public.learn_candidate_node_visible(p_course,n->>'id',true)) LOOP
  -- A path may not lead back to this lesson; shared DAG dependencies are legal.
  queue:=ARRAY[lesson->>'id'];visited:='{}';
  WHILE cardinality(queue)>0 LOOP
   cursor_id:=queue[1];queue:=queue[2:];
   IF cursor_id=ANY(visited) THEN CONTINUE; END IF;visited:=visited||cursor_id;
   FOR dependency IN SELECT jsonb_array_elements_text(coalesce(l->'requirements'->'lessons','[]')) FROM jsonb_array_elements(p_course->'lessons') l WHERE l->>'id'=cursor_id LOOP
    IF dependency=lesson->>'id' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_course->'nodes') n WHERE n->>'lessonId'=dependency AND public.learn_candidate_node_visible(p_course,n->>'id',true)) THEN RAISE EXCEPTION 'REQUIRED_LESSON_MISSING_HIDDEN_OR_CYCLIC' USING ERRCODE='23514'; END IF;
    queue:=queue||dependency;
   END LOOP;
  END LOOP;
  FOR asset IN SELECT jsonb_array_elements_text(coalesce(lesson->'requirements'->'assets','[]')) LOOP
   FOR offering IN SELECT jsonb_array_elements_text(p_plan->'offeringIds') LOOP
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a JOIN jsonb_array_elements(p_course->'nodes') n ON n->>'id'=a->>'nodeId' WHERE a->>'assetId'=asset AND a->>'offeringId'=offering AND a->>'audience'='learner' AND a->>'purpose'='download' AND a->>'release'='lesson' AND (a->>'required')::boolean AND n->>'lessonId'=lesson->>'id' AND public.learn_candidate_node_visible(p_course,n->>'id',true)) THEN RAISE EXCEPTION 'REQUIRED_INPUT_MISSING' USING ERRCODE='23514'; END IF;
   END LOOP;
  END LOOP;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.learn_prepare_publish(p_subject text,p_expected_draft text,p_expected_current text,p_plan jsonb,p_id text,p_nonce text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE d public.learn_subject_drafts; epoch public.learn_publish_epochs; base text; node jsonb; lesson jsonb; block jsonb; artifact jsonb; binding jsonb;
 bindings jsonb:='[]'; targets jsonb:='[]'; manifest jsonb; target jsonb; asset public.learn_assets; obj public.learn_storage_objects; old public.learn_download_targets;
 offering text; reuse boolean; approved boolean; approval_nonce text; condition text; candidate_digest text; target_id text;
BEGIN
 IF NOT coalesce(public.learn_publish_capability(p_subject,'prepare'),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT current_digest INTO base FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
 SELECT * INTO d FROM public.learn_subject_drafts WHERE subject_id=p_subject FOR UPDATE;
 SELECT * INTO epoch FROM public.learn_publish_epochs WHERE subject_id=p_subject FOR UPDATE;
 IF d.draft_digest IS DISTINCT FROM p_expected_draft OR base IS DISTINCT FROM p_expected_current OR d.payload->>'editorialState'<>'review_ready' THEN RAISE EXCEPTION 'DRAFT_OR_CURRENT_CHANGED' USING ERRCODE='23505'; END IF;
 IF jsonb_typeof(p_plan) IS DISTINCT FROM 'object' OR p_plan->>'target' IS NULL OR jsonb_typeof(p_plan->'offeringIds') IS DISTINCT FROM 'array' OR jsonb_typeof(p_plan->'trialUsers') IS DISTINCT FROM 'array' OR jsonb_typeof(p_plan->'artifacts') IS DISTINCT FROM 'array' OR p_plan->>'target' NOT IN ('trial','formal') OR p_plan->>'releaseScope' IS DISTINCT FROM 'L1-offline-teaching' OR jsonb_array_length(p_plan->'offeringIds')=0 THEN RAISE EXCEPTION 'INVALID_PLAN' USING ERRCODE='22023'; END IF;
 FOR offering IN SELECT jsonb_array_elements_text(p_plan->'offeringIds') LOOP
  IF NOT EXISTS(SELECT 1 FROM public.learn_offerings WHERE id=offering AND subject_id=p_subject AND mode='offline_cohort') OR NOT(d.payload->'subject'->'deliveryModes'?'cohort') THEN RAISE EXCEPTION 'INVALID_OFFERING' USING ERRCODE='23514'; END IF;
 END LOOP;
 PERFORM public.learn_check_course_requirements(d.payload,p_plan);
 IF p_plan->>'target'='trial' AND NOT coalesce(public.learn_publish_trial_audience(p_subject,p_plan),false) THEN RAISE EXCEPTION 'INVALID_TRIAL_AUDIENCE' USING ERRCODE='23514'; END IF;
 FOR node IN SELECT value FROM jsonb_array_elements(d.payload->'nodes') LOOP
  IF NOT public.learn_candidate_node_visible(d.payload,node->>'id',false) THEN CONTINUE; END IF;
  SELECT value INTO lesson FROM jsonb_array_elements(d.payload->'lessons') WHERE value->>'id'=node->>'lessonId';
  IF lesson IS NULL THEN CONTINUE; END IF;
  FOR block IN SELECT value FROM jsonb_array_elements(lesson->'blocks') LOOP
   IF node->>'audience'='learner' AND block->>'audience'='learner' THEN
    FOR offering IN SELECT jsonb_array_elements_text(p_plan->'offeringIds') LOOP
     bindings:=bindings||jsonb_build_array(public.learn_make_publish_binding(p_subject,node->>'id',lesson->>'id',block->>'id',false,'learner',offering,block->>'release','read',coalesce(block->>'stageKey',block->>'assetId',block->>'id')));
    END LOOP;
   END IF;
   bindings:=bindings||jsonb_build_array(public.learn_make_publish_binding(p_subject,node->>'id',lesson->>'id',block->>'id',false,'teacher',NULL,'lesson','read'));
   IF block->>'kind'<>'text' THEN
    IF NOT EXISTS(SELECT 1 FROM public.learn_assets WHERE id=block->>'assetId' AND subject_id=p_subject AND
     ((block->>'kind'='video' AND mime LIKE 'video/%') OR (block->>'kind'='caption' AND mime='text/vtt'))) THEN RAISE EXCEPTION 'INVALID_MEDIA_TYPE' USING ERRCODE='23514'; END IF;
    IF node->>'audience'='learner' AND block->>'audience'='learner' THEN
     IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_plan->'offeringIds') o WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a WHERE a->>'assetId'=block->>'assetId' AND a->>'nodeId'=node->>'id' AND a->>'purpose'='play' AND a->>'audience'='learner' AND a->>'offeringId'=o AND a->>'release'=block->>'release' AND (block->>'release'<>'manual_stage' OR coalesce(a->>'stageKey',a->>'assetId')=coalesce(block->>'stageKey',block->>'assetId')))) THEN RAISE EXCEPTION 'MISSING_OR_WIDER_MEDIA_BINDING' USING ERRCODE='23514'; END IF;
    ELSIF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a WHERE a->>'assetId'=block->>'assetId' AND a->>'nodeId'=node->>'id' AND a->>'purpose'='play' AND a->>'audience'='teacher' AND a->>'offeringId' IS NULL) THEN RAISE EXCEPTION 'MISSING_TEACHER_MEDIA' USING ERRCODE='23514'; END IF;
   END IF;
  END LOOP;
 END LOOP;
 FOR artifact IN SELECT value FROM jsonb_array_elements(p_plan->'artifacts') LOOP
  SELECT value INTO node FROM jsonb_array_elements(d.payload->'nodes') WHERE value->>'id'=artifact->>'nodeId' AND value->>'lessonId' IS NOT NULL;
  IF node IS NULL THEN RAISE EXCEPTION 'INVALID_ARTIFACT_NODE' USING ERRCODE='23514'; END IF;
  IF NOT public.learn_candidate_node_visible(d.payload,node->>'id',false) THEN CONTINUE; END IF;
  SELECT * INTO asset FROM public.learn_assets WHERE id=artifact->>'assetId' AND subject_id=p_subject FOR UPDATE;
  IF node IS NULL OR asset.id IS NULL OR (artifact->>'audience'='learner' AND (asset.classification<>'learner' OR node->>'audience'<>'learner')) OR
   (artifact->>'audience'='learner' AND NOT(p_plan->'offeringIds'? (artifact->>'offeringId'))) OR
   (artifact->>'audience'='teacher' AND artifact->>'offeringId' IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_ARTIFACT_SCOPE' USING ERRCODE='23514'; END IF;
  SELECT * INTO obj FROM public.learn_storage_objects WHERE object_key=asset.object_key AND public.learn_course_object_owned(object_key,p_subject,asset.classification) AND state='ready' AND sha256=asset.current_sha256 FOR UPDATE;
  IF NOT FOUND OR (artifact->>'purpose'='play' AND NOT asset.play_ready) THEN RAISE EXCEPTION 'ARTIFACT_NOT_READY' USING ERRCODE='23514'; END IF;
  IF NOT public.learn_artifact_matches(asset.id,d.payload,'{}') THEN RAISE EXCEPTION 'STALE_ARTIFACT_GENERATION' USING ERRCODE='23514'; END IF;
  binding:=public.learn_make_publish_binding(p_subject,node->>'id',node->>'lessonId',asset.id,true,artifact->>'audience',artifact->>'offeringId',artifact->>'release',artifact->>'purpose',artifact->>'stageKey');
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(bindings) b WHERE b->>'id'=binding->>'id') THEN RAISE EXCEPTION 'DUPLICATE_BINDING' USING ERRCODE='23514'; END IF;
  bindings:=bindings||jsonb_build_array(binding);
  condition:=binding->>'conditionDigest';
  SELECT t.* INTO old FROM public.learn_download_targets t JOIN public.learn_download_approvals a ON a.target_id=t.id AND a.approval_nonce=t.approval_nonce AND a.approved
   WHERE t.binding_id=binding->>'id' AND t.asset_id=asset.id AND t.file_sha256=asset.current_sha256 AND t.condition_digest=condition AND t.active;
  reuse:=FOUND AND artifact->>'purpose'='download'; approved:=reuse;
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
ALTER FUNCTION public.learn_resolve_access(text,text,text,jsonb) RENAME TO learn_resolve_access_base;
CREATE FUNCTION public.learn_binding_dependency_available(p_id text,p_context jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b public.learn_access_bindings; e public.learn_enrollments; actor text:=current_setting('learn.actor_id',true); surf text:=current_setting('learn.surface',true);
BEGIN
 SELECT * INTO b FROM public.learn_access_bindings WHERE id=p_id AND site_state='published';
 IF NOT FOUND OR b.audience IS DISTINCT FROM (CASE WHEN surf='projection' THEN 'learner' ELSE surf END) THEN RETURN false; END IF;
 PERFORM public.learn_resolve_access_base(CASE WHEN b.asset_id IS NULL THEN 'content' ELSE 'object' END,coalesce(b.asset_id,b.content_id),b.purpose,jsonb_set(p_context,'{bindingId}',to_jsonb(b.id)));
 IF NOT EXISTS(WITH RECURSIVE path AS (SELECT n.*,ARRAY[n.id] seen,false cycle FROM public.learn_nodes n WHERE id=b.node_id UNION ALL SELECT n.*,p.seen||n.id,n.id=ANY(p.seen) FROM public.learn_nodes n JOIN path p ON p.parent_id=n.id WHERE NOT p.cycle) SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle) AND bool_or(parent_id IS NULL)) THEN RETURN false; END IF;
 IF surf='projection' THEN RETURN b.access_scope='learner_delivery' AND public.learn_delivery_binding_allowed(b.id,p_context);END IF;
 IF surf IN ('teacher','management') THEN RETURN b.access_scope='course_role'; END IF;
 SELECT * INTO e FROM public.learn_enrollments WHERE id=p_context->>'enrollmentId' AND user_id=actor AND subject_id=b.subject_id AND offering_id=b.offering_id AND mode=b.delivery_mode AND active AND valid_from<=statement_timestamp() AND valid_until>statement_timestamp();
 IF NOT FOUND OR b.access_scope<>'learner_delivery' THEN RETURN false; END IF;
 IF p_context->>'kind'='cohort' THEN
  IF NOT EXISTS(SELECT 1 FROM public.learn_sessions WHERE id=p_context->>'teachingSessionId' AND class_id=e.class_id AND lesson_id=b.lesson_id AND opened) OR e.class_id IS DISTINCT FROM p_context->>'classId' OR
  NOT public.learn_delivery_binding_allowed(b.id,p_context) THEN RETURN false; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(b.personal_condition) c WHERE NOT EXISTS(SELECT 1 FROM public.learn_task_outcomes o JOIN public.learn_task_templates t ON t.id=o.task_id WHERE o.enrollment_id=e.id AND t.id=c->>'taskId' AND t.subject_id=b.subject_id AND t.offering_id=b.offering_id AND o.outcome=c->>'outcome')) THEN RETURN false; END IF;
 END IF;
 IF b.purpose='download' AND NOT EXISTS(SELECT 1 FROM public.learn_download_targets t JOIN public.learn_download_approvals a ON a.target_id=t.id AND a.approval_nonce=t.approval_nonce AND a.approved JOIN public.learn_assets asset ON asset.id=t.asset_id AND asset.current_sha256=t.file_sha256 WHERE t.binding_id=b.id AND t.active AND t.condition_digest=b.condition_digest AND public.learn_file_approval_current(t.id)) THEN RETURN false; END IF;
 RETURN true;
EXCEPTION WHEN insufficient_privilege THEN RETURN false;
END $$;
CREATE FUNCTION public.learn_lesson_requirements_ready(p_subject text,p_lesson text,p_context jsonb,p_seen text[]) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE course jsonb; lesson jsonb; dep text; source_context jsonb; block jsonb; readable boolean; session_id text;
BEGIN
 IF p_lesson=ANY(p_seen) THEN RETURN false; END IF;
 SELECT payload INTO course FROM public.learn_current_courses WHERE subject_id=p_subject;
 IF NOT FOUND THEN RETURN true; END IF;
 SELECT l INTO lesson FROM jsonb_array_elements(course->'lessons') l WHERE l->>'id'=p_lesson;
 IF lesson IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(course->'nodes') n WHERE n->>'lessonId'=p_lesson AND public.learn_candidate_node_visible(course,n->>'id',true)) THEN RETURN false; END IF;
 FOR dep IN SELECT jsonb_array_elements_text(coalesce(lesson->'requirements'->'lessons','[]')) LOOP
  source_context:=p_context;
  IF p_context->>'kind'='cohort' THEN
   SELECT id INTO session_id FROM public.learn_sessions WHERE class_id=p_context->>'classId' AND lesson_id=dep AND opened ORDER BY id LIMIT 1;
   IF NOT FOUND THEN RETURN false; END IF;source_context:=jsonb_set(source_context,'{teachingSessionId}',to_jsonb(session_id));
  END IF;
  IF NOT public.learn_lesson_requirements_ready(p_subject,dep,source_context,p_seen||p_lesson) THEN RETURN false; END IF;
  readable:=false;
  FOR block IN SELECT b FROM jsonb_array_elements(course->'lessons') l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks') b WHERE l->>'id'=dep AND b->>'audience'='learner' LOOP
   BEGIN PERFORM public.learn_resolve_access_base('content',block->>'id','read',source_context-'bindingId');readable:=true;EXIT;EXCEPTION WHEN insufficient_privilege THEN CONTINUE;END;
  END LOOP;
  IF NOT readable THEN RETURN false; END IF;
 END LOOP;
 FOR dep IN SELECT jsonb_array_elements_text(coalesce(lesson->'requirements'->'assets','[]')) LOOP
  BEGIN PERFORM public.learn_resolve_current_access('object',dep,'download',p_context-'bindingId','{}');EXCEPTION WHEN insufficient_privilege THEN RETURN false;END;
 END LOOP;
 RETURN true;
END $$;
CREATE FUNCTION public.learn_resolve_current_access(p_kind text,p_id text,p_action text,p_context jsonb,p_seen text[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; asset public.learn_assets; course jsonb; subject text; lesson jsonb; dep public.learn_artifact_dependencies; use_dep public.learn_artifact_use_dependencies; surf text:=current_setting('learn.surface',true);
BEGIN
 IF (p_kind||':'||p_id)=ANY(p_seen) THEN RAISE EXCEPTION 'CYCLIC_ARTIFACT' USING ERRCODE='42501'; END IF;
 result:=public.learn_resolve_access_base(p_kind,p_id,p_action,p_context);
 IF p_kind='object' THEN
  SELECT * INTO asset FROM public.learn_assets WHERE id=p_id;
  IF asset.classification='personal' THEN RETURN result; END IF;subject:=asset.subject_id;
 ELSIF p_kind='content' THEN SELECT subject_id INTO subject FROM public.learn_content_items WHERE id=p_id;
 ELSE RETURN result; END IF;
 IF EXISTS(SELECT 1 FROM public.learn_course_publications WHERE subject_id=subject AND site_state='trial') AND NOT EXISTS(SELECT 1 FROM public.learn_subject_grants WHERE user_id=current_setting('learn.actor_id',true) AND subject_id=subject AND surface=CASE WHEN surf='projection' THEN 'teacher' ELSE surf END AND capability='trial_access' AND NOT revoked AND expires_at>statement_timestamp()) THEN RAISE EXCEPTION 'TRIAL_ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT payload INTO course FROM public.learn_current_courses WHERE subject_id=subject;
 IF p_kind='content' AND surf IN('learner','projection') AND course IS NOT NULL THEN
  SELECT l INTO lesson FROM jsonb_array_elements(course->'lessons') l WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(l->'blocks') b WHERE b->>'id'=p_id);
  IF lesson IS NOT NULL AND NOT public.learn_lesson_requirements_ready(subject,lesson->>'id',p_context-'bindingId','{}') THEN RAISE EXCEPTION 'REQUIRED_INPUT_UNAVAILABLE' USING ERRCODE='42501'; END IF;
 ELSIF p_kind='object' THEN
  IF NOT public.learn_artifact_matches(p_id,course,'{}') THEN RAISE EXCEPTION 'STALE_ARTIFACT' USING ERRCODE='42501'; END IF;
  FOR use_dep IN SELECT * FROM public.learn_artifact_use_dependencies WHERE output_asset_id=p_id LOOP
   IF NOT public.learn_binding_dependency_available(use_dep.binding_id,p_context) THEN RAISE EXCEPTION 'INCLUDED_REFERENCE_UNAVAILABLE' USING ERRCODE='42501'; END IF;
  END LOOP;
  FOR dep IN SELECT * FROM public.learn_artifact_dependencies WHERE output_asset_id=p_id LOOP
   IF dep.source_kind='content' THEN
    -- Constituent permission uses the original content rule, avoiding a false
    -- cycle when a lesson requires its own independently approved worksheet.
    PERFORM public.learn_resolve_access_base('content',dep.source_id,'read',p_context-'bindingId');
   ELSIF dep.source_kind='object' THEN
    PERFORM public.learn_resolve_current_access('object',dep.source_id,'download',p_context-'bindingId',p_seen||(p_kind||':'||p_id));
   ELSE RAISE EXCEPTION 'INVALID_COURSE_DEPENDENCY' USING ERRCODE='42501'; END IF;
  END LOOP;
 END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_resolve_access(p_kind text,p_id text,p_action text,p_context jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN RETURN public.learn_resolve_current_access(p_kind,p_id,p_action,p_context,'{}');END $$;
CREATE FUNCTION public.learn_current_course_snapshot(p_subject text,p_context jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE course jsonb; readiness jsonb:='{}'; lesson jsonb; digest text;
BEGIN
 course:=public.learn_read_current_course(p_subject,p_context);
 IF course IS NULL THEN RETURN NULL; END IF;
 SELECT current_digest INTO digest FROM public.learn_subjects WHERE id=p_subject;
 FOR lesson IN SELECT value FROM jsonb_array_elements(course->'lessons') LOOP
  readiness:=readiness||jsonb_build_object(lesson->>'id',CASE WHEN current_setting('learn.surface',true) IN('learner','projection') THEN public.learn_lesson_requirements_ready(p_subject,lesson->>'id',p_context-'bindingId','{}') ELSE true END);
 END LOOP;
 RETURN jsonb_build_object('course',course,'digest',digest,'readiness',readiness);
END $$;
ALTER TABLE public.learn_artifact_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_artifact_use_dependencies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_artifact_versions,public.learn_artifact_use_dependencies FROM PUBLIC;
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('learn_artifact_dependency_digest','learn_invalidate_artifacts','learn_artifact_source_changed','learn_register_artifact_generation','learn_candidate_node_visible','learn_artifact_matches','learn_check_course_requirements','learn_binding_dependency_available','learn_lesson_requirements_ready','learn_resolve_current_access','learn_resolve_access','learn_resolve_access_base','learn_current_course_snapshot') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.signature);
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN REVOKE ALL ON FUNCTION public.learn_resolve_access_base(text,text,text,jsonb) FROM learn_web_runtime; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN REVOKE ALL ON FUNCTION public.learn_resolve_access_base(text,text,text,jsonb) FROM learn_worker_runtime; END IF;
END $$;
COMMIT;
