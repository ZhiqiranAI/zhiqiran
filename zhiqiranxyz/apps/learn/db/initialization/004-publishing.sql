-- Explicit new-L1 database initialization. No real Web/Push DDL or history table.
BEGIN;
CREATE TABLE public.learn_publish_grants (
 user_id text NOT NULL REFERENCES public.learn_accounts(user_id), subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 capability text NOT NULL CHECK(capability IN ('content_review','safety_review','teaching_review','artifact_review','publish')),
 expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false, PRIMARY KEY(user_id,subject_id,capability)
);
CREATE TABLE public.learn_publish_epochs (
 subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id), draft_revision bigint NOT NULL DEFAULT 0, policy_revision bigint NOT NULL DEFAULT 0
);
INSERT INTO public.learn_publish_epochs(subject_id) SELECT id FROM public.learn_subjects;
CREATE TABLE public.learn_trial_test_accounts (
 user_id text PRIMARY KEY REFERENCES public.learn_accounts(user_id), expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE public.learn_publish_candidates (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 draft_digest text NOT NULL, base_digest text NOT NULL, draft_revision bigint NOT NULL, policy_revision bigint NOT NULL,
 payload jsonb, plan jsonb NOT NULL, manifest jsonb NOT NULL, candidate_digest text NOT NULL, publish_nonce text NOT NULL UNIQUE,
 state text NOT NULL DEFAULT 'prepared' CHECK(state IN ('prepared','published','stale')),
 review_revision bigint NOT NULL DEFAULT 0, prepared_by text NOT NULL REFERENCES public.learn_accounts(user_id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.learn_publish_reviews (
 candidate_id text NOT NULL REFERENCES public.learn_publish_candidates(id), kind text NOT NULL CHECK(kind IN ('content','safety','teaching')),
 approved boolean NOT NULL, evidence text NOT NULL CHECK(length(evidence)>0), reviewer text NOT NULL REFERENCES public.learn_accounts(user_id),
 PRIMARY KEY(candidate_id,kind)
);
CREATE TABLE public.learn_publish_artifact_targets (
 candidate_id text NOT NULL REFERENCES public.learn_publish_candidates(id), id text NOT NULL,
 data jsonb NOT NULL, approved boolean NOT NULL DEFAULT false, reviewer text REFERENCES public.learn_accounts(user_id), evidence text,
 PRIMARY KEY(candidate_id,id)
);
CREATE TABLE public.learn_publish_preview_receipts (
 candidate_id text NOT NULL REFERENCES public.learn_publish_candidates(id), user_id text NOT NULL REFERENCES public.learn_accounts(user_id),
 candidate_digest text NOT NULL, view text NOT NULL, PRIMARY KEY(candidate_id,user_id,view)
);
CREATE TABLE public.learn_publish_formal_admissions (
 candidate_id text PRIMARY KEY REFERENCES public.learn_publish_candidates(id), candidate_digest text NOT NULL, publish_nonce text NOT NULL,
 release_scope text NOT NULL, teaching_evidence text NOT NULL CHECK(length(teaching_evidence)>0),
 function_evidence text NOT NULL CHECK(length(function_evidence)>0), capacity_evidence text NOT NULL CHECK(length(capacity_evidence)>0),
 pilot_evidence text NOT NULL CHECK(length(pilot_evidence)>0), confirmed_by text NOT NULL, expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE public.learn_course_publications (
 subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id), candidate_id text NOT NULL REFERENCES public.learn_publish_candidates(id),
 publish_nonce text NOT NULL, site_state text NOT NULL CHECK(site_state IN ('trial','formal')), release_scope text NOT NULL
);
-- Outbox insertion belongs to the publication transaction. Notification/cleanup
-- delivery can fail independently; neither participates in read authorization.
CREATE TABLE public.learn_publication_outbox (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id), candidate_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('content_changed','cleanup_check')), delivered boolean NOT NULL DEFAULT false
);
CREATE FUNCTION public.learn_publish_hash(value jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$ SELECT encode(sha256(convert_to(value::text,'UTF8')),'hex') $$;
CREATE FUNCTION public.learn_publish_capability(p_subject text,p_capability text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT current_setting('learn.surface',true)='management' AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true) AND active) AND
 CASE WHEN p_capability='prepare' THEN EXISTS(SELECT 1 FROM public.learn_course_editors WHERE user_id=current_setting('learn.actor_id',true) AND subject_id=p_subject AND NOT revoked AND expires_at>statement_timestamp())
 ELSE EXISTS(SELECT 1 FROM public.learn_publish_grants WHERE user_id=current_setting('learn.actor_id',true) AND subject_id=p_subject AND capability=p_capability AND NOT revoked AND expires_at>statement_timestamp()) END
$$;
CREATE FUNCTION public.learn_publish_can_read(p_subject text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_publish_capability(p_subject,'prepare') OR EXISTS(SELECT 1 FROM public.learn_publish_grants g JOIN public.learn_accounts a ON a.user_id=g.user_id AND a.active
 WHERE g.user_id=current_setting('learn.actor_id',true) AND current_setting('learn.surface',true)='management' AND g.subject_id=p_subject AND NOT g.revoked AND g.expires_at>statement_timestamp())
$$;
-- Policy generations are monotonic: a value changing A -> B -> A cannot restore
-- an old prepared candidate. Ordinary draft edits do not touch current content.
CREATE FUNCTION public.learn_publish_epoch_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE subject text; data jsonb:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
BEGIN
 IF TG_TABLE_NAME='learn_subjects' THEN
  INSERT INTO public.learn_publish_epochs(subject_id) VALUES(data->>'id') ON CONFLICT DO NOTHING;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND to_jsonb(OLD)=to_jsonb(NEW) THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME IN ('learn_accounts','learn_trial_test_accounts') THEN
  UPDATE public.learn_publish_epochs SET policy_revision=policy_revision+1 WHERE subject_id IN (
    SELECT subject_id FROM public.learn_publish_grants WHERE user_id=data->>'user_id'
    UNION SELECT subject_id FROM public.learn_course_editors WHERE user_id=data->>'user_id'
    UNION SELECT subject_id FROM public.learn_subject_grants WHERE user_id=data->>'user_id'
    UNION SELECT subject_id FROM public.learn_enrollments WHERE user_id=data->>'user_id'
    UNION SELECT subject_id FROM public.learn_publish_candidates WHERE prepared_by=data->>'user_id');
  RETURN NEW;
 END IF;
 subject:=data->>'subject_id';
 IF TG_TABLE_NAME='learn_memberships' THEN SELECT subject_id INTO subject FROM public.learn_classes WHERE id=data->>'class_id'; END IF;
 IF TG_TABLE_NAME='learn_download_targets' THEN
  SELECT subject_id INTO subject FROM public.learn_access_bindings WHERE id=data->>'binding_id';
 ELSIF TG_TABLE_NAME='learn_download_approvals' THEN
  SELECT b.subject_id INTO subject FROM public.learn_access_bindings b JOIN public.learn_download_targets t ON t.binding_id=b.id WHERE t.id=data->>'target_id';
 END IF;
 IF TG_TABLE_NAME='learn_artifact_dependencies' THEN SELECT subject_id INTO subject FROM public.learn_assets WHERE id=data->>'output_asset_id'; END IF;
 IF TG_TABLE_NAME='learn_storage_objects' THEN subject:=CASE WHEN data->>'owner_scope'='course' THEN data->>'owner_id' ELSE NULL END; END IF;
 IF subject IS NOT NULL THEN
  IF TG_TABLE_NAME='learn_subject_drafts' THEN
   UPDATE public.learn_publish_epochs SET draft_revision=draft_revision+1 WHERE subject_id=subject;
   UPDATE public.learn_publish_candidates SET state='stale',payload=NULL WHERE subject_id=subject AND state='prepared';
  ELSE UPDATE public.learn_publish_epochs SET policy_revision=policy_revision+1 WHERE subject_id=subject;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_subject_publish_epoch AFTER INSERT ON public.learn_subjects FOR EACH ROW EXECUTE FUNCTION public.learn_publish_epoch_trigger();
CREATE TRIGGER learn_draft_publish_epoch AFTER INSERT OR UPDATE ON public.learn_subject_drafts FOR EACH ROW EXECUTE FUNCTION public.learn_publish_epoch_trigger();
DO $$ DECLARE name text; BEGIN
 FOREACH name IN ARRAY ARRAY['learn_accounts','learn_trial_test_accounts','learn_publish_grants','learn_course_editors','learn_subject_grants','learn_enrollments','learn_classes','learn_memberships','learn_offerings','learn_assets','learn_storage_objects','learn_access_bindings','learn_download_targets','learn_download_approvals','learn_artifact_dependencies','learn_content_items','learn_nodes'] LOOP
  EXECUTE format('CREATE TRIGGER learn_publish_policy_epoch AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_publish_epoch_trigger()',name);
 END LOOP;
END $$;
-- Retire current permissions on relevant changes. No trigger ever reactivates
-- them when old bytes/conditions reappear. Scope is the asset or one binding.
CREATE FUNCTION public.learn_retire_trial_test_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  UPDATE public.learn_subject_grants SET revoked=true WHERE user_id=OLD.user_id AND capability='trial_access';
 ELSE
  UPDATE public.learn_subject_grants SET revoked=revoked OR NEW.revoked,expires_at=least(expires_at,NEW.expires_at) WHERE user_id=NEW.user_id AND capability='trial_access';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_retire_trial_access AFTER UPDATE OR DELETE ON public.learn_trial_test_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_retire_trial_test_access();
CREATE FUNCTION public.learn_publish_retire_permissions() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='learn_assets' THEN
  IF (NEW.current_sha256,NEW.classification,NEW.object_key,NEW.mime) IS DISTINCT FROM (OLD.current_sha256,OLD.classification,OLD.object_key,OLD.mime) THEN
   UPDATE public.learn_download_targets SET active=false WHERE asset_id=OLD.id AND active;
  END IF;
 ELSIF TG_TABLE_NAME='learn_access_bindings' THEN
  IF (NEW.condition_digest,NEW.release_nonce,NEW.audience,NEW.purpose,NEW.release_mode,NEW.personal_condition,NEW.site_state) IS DISTINCT FROM (OLD.condition_digest,OLD.release_nonce,OLD.audience,OLD.purpose,OLD.release_mode,OLD.personal_condition,OLD.site_state) THEN
  UPDATE public.learn_download_targets SET active=false WHERE binding_id=OLD.id AND active;
  UPDATE public.learn_releases SET active=false WHERE binding_id=OLD.id AND active;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_asset_retire_permissions AFTER UPDATE ON public.learn_assets FOR EACH ROW EXECUTE FUNCTION public.learn_publish_retire_permissions();
CREATE TRIGGER learn_binding_retire_permissions AFTER UPDATE ON public.learn_access_bindings FOR EACH ROW EXECUTE FUNCTION public.learn_publish_retire_permissions();
CREATE FUNCTION public.learn_retire_download_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  UPDATE public.learn_download_targets SET active=false WHERE id=OLD.target_id AND approval_nonce=OLD.approval_nonce AND active;
 ELSIF OLD.approved AND NOT NEW.approved THEN
  UPDATE public.learn_download_targets SET active=false WHERE id=OLD.target_id AND approval_nonce=OLD.approval_nonce AND active;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_retire_download_approval AFTER UPDATE OR DELETE ON public.learn_download_approvals FOR EACH ROW EXECUTE FUNCTION public.learn_retire_download_approval();
CREATE FUNCTION public.learn_retire_unready_object() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.state<>'ready' OR NEW.sha256<>OLD.sha256 OR NEW.owner_id<>OLD.owner_id THEN
  UPDATE public.learn_download_targets SET active=false WHERE asset_id IN (SELECT id FROM public.learn_assets WHERE object_key=OLD.object_key) AND active;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER learn_retire_unready_object AFTER UPDATE ON public.learn_storage_objects FOR EACH ROW EXECUTE FUNCTION public.learn_retire_unready_object();
CREATE FUNCTION public.learn_assert_publish_candidate(p_id text,p_digest text) RETURNS public.learn_publish_candidates
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.learn_publish_candidates; e public.learn_publish_epochs;
BEGIN
 SELECT * INTO c FROM public.learn_publish_candidates WHERE id=p_id;
 IF NOT FOUND OR NOT coalesce(public.learn_publish_can_read(c.subject_id),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.learn_subjects WHERE id=c.subject_id FOR UPDATE;
 SELECT * INTO c FROM public.learn_publish_candidates WHERE id=p_id FOR UPDATE;
 SELECT * INTO e FROM public.learn_publish_epochs WHERE subject_id=c.subject_id FOR UPDATE;
 IF c.state<>'prepared' OR c.payload IS NULL OR c.candidate_digest IS DISTINCT FROM p_digest OR e.draft_revision<>c.draft_revision OR e.policy_revision<>c.policy_revision OR
 NOT EXISTS(SELECT 1 FROM public.learn_subject_drafts WHERE subject_id=c.subject_id AND draft_digest=c.draft_digest) OR
 NOT EXISTS(SELECT 1 FROM public.learn_subjects WHERE id=c.subject_id AND current_digest=c.base_digest) THEN
 RAISE EXCEPTION 'CANDIDATE_CHANGED' USING ERRCODE='23505'; END IF;
 RETURN c;
END $$;
-- Internal audience must already have legitimate rights. A test-account marker
-- never creates an enrollment or a teacher assignment and expires independently.
CREATE FUNCTION public.learn_publish_trial_audience(p_subject text,p_plan jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_array_length(p_plan->'trialUsers')>0 AND (p_plan->>'trialUntil')::timestamptz>statement_timestamp() AND NOT EXISTS(
 SELECT 1 FROM jsonb_array_elements(p_plan->'trialUsers') u WHERE
 NOT EXISTS(SELECT 1 FROM public.learn_accounts a JOIN public.learn_trial_test_accounts t ON t.user_id=a.user_id WHERE a.user_id=u->>'userId' AND a.active AND NOT t.revoked AND t.expires_at>=(p_plan->>'trialUntil')::timestamptz) OR
 ((u->>'surface')='teacher' AND NOT EXISTS(SELECT 1 FROM public.learn_subject_grants WHERE user_id=u->>'userId' AND subject_id=p_subject AND surface='teacher' AND capability='read' AND NOT revoked AND expires_at>statement_timestamp())) OR
 ((u->>'surface')='learner' AND NOT EXISTS(SELECT 1 FROM public.learn_enrollments e JOIN public.learn_classes cl ON cl.id=e.class_id JOIN public.learn_memberships m ON m.class_id=cl.id AND m.user_id=e.user_id
 WHERE e.user_id=u->>'userId' AND e.subject_id=p_subject AND e.offering_id IN (SELECT jsonb_array_elements_text(p_plan->'offeringIds')) AND e.mode='offline_cohort' AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp() AND cl.access_until>statement_timestamp() AND (cl.state='active' OR cl.alumni_access_enabled))) OR u->>'surface' NOT IN ('learner','teacher'))
$$;
CREATE FUNCTION public.learn_make_publish_binding(p_subject text,p_node text,p_lesson text,p_target text,p_asset boolean,p_audience text,p_offering text,p_release text,p_purpose text,p_stage text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb; binding text; condition text; nonce text;
BEGIN
 binding:='pub.'||public.learn_publish_hash(jsonb_build_array(p_subject,p_node,p_target,p_asset,p_audience,p_offering,p_purpose));
 result:=jsonb_build_object('id',binding,'subjectId',p_subject,'nodeId',p_node,'lessonId',p_lesson,'targetId',p_target,'isAsset',p_asset,'audience',p_audience,'offeringId',p_offering,'releaseMode',CASE WHEN p_audience='teacher' THEN 'course_role' WHEN p_release='manual_stage' THEN 'manual_stage' ELSE 'inherit_lesson' END,'purpose',p_purpose,'stageKey',CASE WHEN p_release='manual_stage' AND p_audience='learner' THEN coalesce(p_stage,p_target) ELSE NULL END);
 condition:=public.learn_publish_hash(result);
 SELECT release_nonce INTO nonce FROM public.learn_access_bindings WHERE id=binding AND condition_digest=condition AND site_state='published';
 RETURN result||jsonb_build_object('conditionDigest',condition,'releaseNonce',coalesce(nonce,gen_random_uuid()::text));
END $$;
CREATE FUNCTION public.learn_prepare_publish(p_subject text,p_expected_draft text,p_expected_current text,p_plan jsonb,p_id text,p_nonce text) RETURNS text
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
 IF p_plan->>'target'='trial' AND NOT coalesce(public.learn_publish_trial_audience(p_subject,p_plan),false) THEN RAISE EXCEPTION 'INVALID_TRIAL_AUDIENCE' USING ERRCODE='23514'; END IF;
 FOR node IN SELECT value FROM jsonb_array_elements(d.payload->'nodes') LOOP
  SELECT value INTO lesson FROM jsonb_array_elements(d.payload->'lessons') WHERE value->>'id'=node->>'lessonId';
  IF lesson IS NULL THEN CONTINUE; END IF;
  FOR block IN SELECT value FROM jsonb_array_elements(lesson->'blocks') LOOP
   IF node->>'audience'='learner' AND block->>'audience'='learner' THEN
    FOR offering IN SELECT jsonb_array_elements_text(p_plan->'offeringIds') LOOP
     bindings:=bindings||jsonb_build_array(public.learn_make_publish_binding(p_subject,node->>'id',lesson->>'id',block->>'id',false,'learner',offering,block->>'release','read'));
    END LOOP;
   END IF;
   bindings:=bindings||jsonb_build_array(public.learn_make_publish_binding(p_subject,node->>'id',lesson->>'id',block->>'id',false,'teacher',NULL,'lesson','read'));
   IF block->>'kind'<>'text' THEN
    IF NOT EXISTS(SELECT 1 FROM public.learn_assets WHERE id=block->>'assetId' AND subject_id=p_subject AND
     ((block->>'kind'='video' AND mime LIKE 'video/%') OR (block->>'kind'='caption' AND mime='text/vtt'))) THEN RAISE EXCEPTION 'INVALID_MEDIA_TYPE' USING ERRCODE='23514'; END IF;
    IF node->>'audience'='learner' AND block->>'audience'='learner' THEN
     IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(p_plan->'offeringIds') o WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a WHERE a->>'assetId'=block->>'assetId' AND a->>'nodeId'=node->>'id' AND a->>'purpose'='play' AND a->>'audience'='learner' AND a->>'offeringId'=o AND a->>'release'=block->>'release')) THEN RAISE EXCEPTION 'MISSING_OR_WIDER_MEDIA_BINDING' USING ERRCODE='23514'; END IF;
    ELSIF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') a WHERE a->>'assetId'=block->>'assetId' AND a->>'nodeId'=node->>'id' AND a->>'purpose'='play' AND a->>'audience'='teacher' AND a->>'offeringId' IS NULL) THEN RAISE EXCEPTION 'MISSING_TEACHER_MEDIA' USING ERRCODE='23514'; END IF;
   END IF;
  END LOOP;
 END LOOP;
 FOR artifact IN SELECT value FROM jsonb_array_elements(p_plan->'artifacts') LOOP
  SELECT value INTO node FROM jsonb_array_elements(d.payload->'nodes') WHERE value->>'id'=artifact->>'nodeId' AND value->>'lessonId' IS NOT NULL;
  SELECT * INTO asset FROM public.learn_assets WHERE id=artifact->>'assetId' AND subject_id=p_subject FOR UPDATE;
  IF node IS NULL OR asset.id IS NULL OR (artifact->>'audience'='learner' AND (asset.classification<>'learner' OR node->>'audience'<>'learner')) OR
   (artifact->>'audience'='learner' AND NOT(p_plan->'offeringIds'? (artifact->>'offeringId'))) OR
   (artifact->>'audience'='teacher' AND artifact->>'offeringId' IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_ARTIFACT_SCOPE' USING ERRCODE='23514'; END IF;
  SELECT * INTO obj FROM public.learn_storage_objects WHERE object_key=asset.object_key AND public.learn_course_object_owned(object_key,p_subject,asset.classification) AND state='ready' AND sha256=asset.current_sha256 FOR UPDATE;
  IF NOT FOUND OR (artifact->>'purpose'='play' AND NOT asset.play_ready) THEN RAISE EXCEPTION 'ARTIFACT_NOT_READY' USING ERRCODE='23514'; END IF;
  -- Fixed registered outputs must match candidate source dependencies too.
  IF EXISTS(SELECT 1 FROM public.learn_artifact_dependencies dep WHERE dep.output_asset_id=asset.id AND (dep.source_kind<>'content' OR NOT EXISTS(
   SELECT 1 FROM jsonb_array_elements(d.payload->'lessons') ls CROSS JOIN LATERAL jsonb_array_elements(ls->'blocks') bl
   WHERE bl->>'id'=dep.source_id AND encode(sha256(convert_to(bl->>'markdown','UTF8')),'hex')=dep.source_digest))) THEN
   RAISE EXCEPTION 'STALE_ARTIFACT' USING ERRCODE='23514'; END IF;
  binding:=public.learn_make_publish_binding(p_subject,node->>'id',node->>'lessonId',asset.id,true,artifact->>'audience',artifact->>'offeringId',artifact->>'release',artifact->>'purpose');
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
CREATE FUNCTION public.learn_review_publish(p_id text,p_digest text,p_kind text,p_target text,p_fingerprint text,p_approved boolean,p_evidence text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.learn_publish_candidates; actor text:=current_setting('learn.actor_id',true);
BEGIN
 c:=public.learn_assert_publish_candidate(p_id,p_digest);
 IF NOT coalesce(public.learn_publish_capability(c.subject_id,CASE WHEN p_kind='artifact' THEN 'artifact_review' ELSE p_kind||'_review' END),false) OR p_kind NOT IN ('content','safety','teaching','artifact') THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF p_approved IS NULL OR p_evidence IS NULL OR length(trim(p_evidence))=0 THEN RAISE EXCEPTION 'MISSING_REVIEW_EVIDENCE' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.learn_publish_preview_receipts WHERE candidate_id=c.id AND user_id=actor AND candidate_digest=c.candidate_digest AND view='management') THEN RAISE EXCEPTION 'FIXED_PREVIEW_REQUIRED' USING ERRCODE='23514'; END IF;
 IF p_kind='artifact' THEN
  UPDATE public.learn_publish_artifact_targets SET approved=p_approved,reviewer=actor,evidence=p_evidence WHERE candidate_id=p_id AND id=p_target AND data->>'fingerprint'=p_fingerprint;
  IF NOT FOUND THEN RAISE EXCEPTION 'ARTIFACT_FINGERPRINT_CHANGED' USING ERRCODE='23505'; END IF;
 ELSE
  INSERT INTO public.learn_publish_reviews VALUES(p_id,p_kind,p_approved,p_evidence,actor) ON CONFLICT(candidate_id,kind) DO UPDATE SET approved=EXCLUDED.approved,evidence=EXCLUDED.evidence,reviewer=EXCLUDED.reviewer;
 END IF;
 UPDATE public.learn_publish_candidates SET review_revision=review_revision+1 WHERE id=p_id;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'course.publish.review.'||p_kind,p_id);
END $$;
CREATE FUNCTION public.learn_publish_formal_admitted(c public.learn_publish_candidates) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_publish_formal_admissions a WHERE a.candidate_id=c.id AND a.candidate_digest=c.candidate_digest AND a.publish_nonce=c.publish_nonce AND a.release_scope=c.plan->>'releaseScope' AND NOT a.revoked AND a.expires_at>statement_timestamp())
$$;
CREATE FUNCTION public.learn_publish_subject(p_id text,p_digest text,p_nonce text,p_expected_draft text,p_expected_current text,p_review_revision bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.learn_publish_candidates; node jsonb; lesson jsonb; block jsonb; b jsonb; t public.learn_publish_artifact_targets; item_state text; payload jsonb; actor text:=current_setting('learn.actor_id',true);
BEGIN
 c:=public.learn_assert_publish_candidate(p_id,p_digest);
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
  VALUES(b->>'id',c.subject_id,'published',CASE WHEN NOT (b->>'isAsset')::boolean THEN b->>'targetId' END,CASE WHEN (b->>'isAsset')::boolean THEN b->>'targetId' END,b->>'nodeId',b->>'lessonId',CASE WHEN b->>'audience'='teacher' THEN 'course_role' ELSE 'learner_delivery' END,b->>'offeringId',CASE WHEN b->>'audience'='learner' THEN 'offline_cohort' END,b->>'audience',b->>'purpose',b->>'releaseMode',b->>'conditionDigest',b->>'releaseNonce',b->>'stageKey')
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
CREATE FUNCTION public.learn_publication_context(p_subject text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF NOT coalesce(public.learn_publish_can_read(p_subject),false) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('subjectId',s.id,'currentDigest',s.current_digest,'siteState',coalesce(p.site_state,'draft'),
 'canPrepare',public.learn_publish_capability(s.id,'prepare'),
 'capabilities',coalesce((SELECT jsonb_agg(capability) FROM public.learn_publish_grants WHERE user_id=current_setting('learn.actor_id',true) AND subject_id=s.id AND NOT revoked AND expires_at>statement_timestamp()),'[]'),
 'offerings',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'mode',mode) ORDER BY id) FROM public.learn_offerings WHERE subject_id=s.id),'[]'),
 'assets',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'mime',mime,'classification',classification,'sha256',current_sha256) ORDER BY id) FROM public.learn_assets WHERE subject_id=s.id),'[]'),
 'candidates',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'subjectId',c.subject_id,'candidateDigest',c.candidate_digest,'publishNonce',c.publish_nonce,'draftDigest',c.draft_digest,'baseDigest',c.base_digest,'state',CASE WHEN c.state='prepared' AND (c.policy_revision<>ep.policy_revision OR c.draft_revision<>ep.draft_revision) THEN 'stale' ELSE c.state END,'reviewRevision',c.review_revision,'plan',c.plan,'formalAdmitted',public.learn_publish_formal_admitted(c),
 'targets',coalesce((SELECT jsonb_agg(t.data||jsonb_build_object('approved',t.approved) ORDER BY t.id) FROM public.learn_publish_artifact_targets t WHERE t.candidate_id=c.id),'[]'),
 'reviews',coalesce((SELECT jsonb_agg(jsonb_build_object('kind',kind,'approved',approved,'evidence',evidence,'reviewer',reviewer)) FROM public.learn_publish_reviews WHERE candidate_id=c.id),'[]')) ORDER BY c.created_at DESC,c.id)
 FROM public.learn_publish_candidates c JOIN public.learn_publish_epochs ep ON ep.subject_id=c.subject_id WHERE c.subject_id=s.id),'[]')) INTO result
 FROM public.learn_subjects s LEFT JOIN public.learn_course_publications p ON p.subject_id=s.id WHERE s.id=p_subject;
 RETURN result;
END $$;
CREATE FUNCTION public.learn_preview_publish_candidate(p_id text,p_digest text,p_view text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.learn_publish_candidates;
BEGIN
 c:=public.learn_assert_publish_candidate(p_id,p_digest);
 IF p_view NOT IN ('management','learner','teacher') THEN RAISE EXCEPTION 'INVALID_PREVIEW' USING ERRCODE='22023'; END IF;
 INSERT INTO public.learn_publish_preview_receipts VALUES(c.id,current_setting('learn.actor_id',true),c.candidate_digest,p_view) ON CONFLICT DO NOTHING;
 RETURN c.payload;
END $$;
-- A management duty permits candidate/draft inspection; it never confers
-- teacher reading, learner rights, object downloads or the editor capability.
CREATE OR REPLACE FUNCTION public.learn_read_course_draft(p_subject text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); result jsonb;
BEGIN
 IF NOT coalesce(public.learn_publish_can_read(p_subject),false) AND NOT (
 current_setting('learn.surface',true) IS NOT DISTINCT FROM 'management' AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) AND
 EXISTS(SELECT 1 FROM public.learn_subject_grants WHERE user_id=actor AND subject_id=p_subject AND surface='management' AND capability='preview' AND NOT revoked AND expires_at>statement_timestamp())) THEN
 RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('payload',payload,'digest',draft_digest) INTO result FROM public.learn_subject_drafts WHERE subject_id=p_subject;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.learn_course_management_index() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); creator boolean; subjects jsonb;
BEGIN
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.learn_course_creators WHERE user_id=actor AND NOT revoked AND expires_at>statement_timestamp()) INTO creator;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'draftDigest',d.draft_digest,'canEdit',public.learn_publish_capability(s.id,'prepare')) ORDER BY s.id),'[]') INTO subjects
 FROM public.learn_subjects s LEFT JOIN public.learn_subject_drafts d ON d.subject_id=s.id WHERE public.learn_publish_can_read(s.id);
 IF NOT creator AND subjects='[]'::jsonb THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('canCreate',creator,'subjects',subjects);
END $$;
ALTER FUNCTION public.learn_read_current_course(text,jsonb) RENAME TO learn_read_current_course_base;
CREATE FUNCTION public.learn_read_current_course(p_subject text,p_context jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_course_publications WHERE subject_id=p_subject AND site_state='trial') AND NOT EXISTS(
 SELECT 1 FROM public.learn_subject_grants WHERE user_id=current_setting('learn.actor_id',true) AND subject_id=p_subject AND surface=CASE WHEN current_setting('learn.surface',true)='projection' THEN 'teacher' ELSE current_setting('learn.surface',true) END AND capability='trial_access' AND NOT revoked AND expires_at>statement_timestamp()) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN public.learn_read_current_course_base(p_subject,p_context);
END $$;
DO $$ DECLARE name text; f record; BEGIN
 FOREACH name IN ARRAY ARRAY['learn_publish_grants','learn_publish_epochs','learn_trial_test_accounts','learn_publish_candidates','learn_publish_reviews','learn_publish_preview_receipts','learn_publish_artifact_targets','learn_publish_formal_admissions','learn_course_publications','learn_publication_outbox'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',name);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC',name);
 END LOOP;
 FOR f IN SELECT oid::regprocedure AS signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE 'learn_%publish%' OR proname='learn_publication_context' OR proname IN ('learn_read_current_course','learn_read_current_course_base')) LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.signature);
 END LOOP;
END $$;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN REVOKE ALL ON FUNCTION public.learn_read_current_course_base(text,jsonb) FROM learn_web_runtime; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_worker_runtime') THEN REVOKE ALL ON FUNCTION public.learn_read_current_course_base(text,jsonb) FROM learn_worker_runtime; END IF;
END $$;
REVOKE ALL ON FUNCTION public.learn_retire_trial_test_access(),public.learn_retire_download_approval(),public.learn_retire_unready_object() FROM PUBLIC;
COMMIT;
