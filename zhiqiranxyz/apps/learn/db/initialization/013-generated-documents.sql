-- Independent trusted generation step. No Web execution or automatic approval.
BEGIN;
ALTER TABLE public.learn_storage_objects DROP CONSTRAINT learn_storage_objects_state_check;
ALTER TABLE public.learn_storage_objects ADD CHECK(state IN('writing','ready','deleted','deleting'));
CREATE TABLE public.learn_document_exports(
 id text PRIMARY KEY,subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 request jsonb NOT NULL,source_current_digest text NOT NULL,model jsonb NOT NULL,recipe_digest text NOT NULL,
 asset_id text NOT NULL UNIQUE,object_key text NOT NULL UNIQUE REFERENCES public.learn_storage_objects(object_key),
 mime text NOT NULL,state text NOT NULL DEFAULT 'prepared' CHECK(state IN('prepared','registered','failed')),
 expires_at timestamptz NOT NULL DEFAULT statement_timestamp()+interval '10 minutes',
 created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
ALTER TABLE public.learn_document_exports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_document_exports FROM PUBLIC;
CREATE FUNCTION public.learn_document_model(p_course jsonb,p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE node jsonb; lesson jsonb; block jsonb; section jsonb; sections jsonb:='[]'; source_id text; audience text; seen text[]:='{}';
BEGIN
 IF p IS NULL OR jsonb_typeof(p)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>4 OR NOT(p ?& ARRAY['subjectId','nodeId','kind','blockIds']) OR p->>'kind' IS NULL OR p->>'kind' NOT IN('slides_pdf','guide_pdf','template_docx','handout_pdf') OR jsonb_typeof(p->'blockIds')<>'array' OR jsonb_array_length(p->'blockIds') NOT BETWEEN 1 AND 30 OR p_course->'subject'->>'id' IS DISTINCT FROM p->>'subjectId' THEN RAISE EXCEPTION 'INVALID_DOCUMENT' USING ERRCODE='22023';END IF;
 audience:=CASE WHEN p->>'kind'='handout_pdf' THEN 'teacher' ELSE 'learner' END;
 SELECT n INTO node FROM jsonb_array_elements(p_course->'nodes') n WHERE n->>'id'=p->>'nodeId' AND public.learn_candidate_node_visible(p_course,n->>'id',audience='learner');
 SELECT l INTO lesson FROM jsonb_array_elements(p_course->'lessons') l WHERE l->>'id'=node->>'lessonId';
 IF node IS NULL OR lesson IS NULL THEN RAISE EXCEPTION 'INVALID_DOCUMENT_SOURCE' USING ERRCODE='23514';END IF;
 FOR source_id IN SELECT jsonb_array_elements_text(p->'blockIds') LOOP
  IF source_id IS NULL OR source_id=ANY(seen) THEN RAISE EXCEPTION 'INVALID_DOCUMENT_SOURCE' USING ERRCODE='23514';END IF;seen:=seen||source_id;
  SELECT b INTO block FROM jsonb_array_elements(lesson->'blocks') b WHERE b->>'id'=source_id AND b->>'kind'='text' AND (audience='teacher' OR b->>'audience'='learner');
  IF block IS NULL OR length(block->>'markdown')>20000 THEN RAISE EXCEPTION 'INVALID_DOCUMENT_SOURCE' USING ERRCODE='23514';END IF;
  section:=jsonb_build_object('id',source_id,'title',block->>'title','markdown',block->>'markdown','digest',encode(sha256(convert_to(block->>'markdown','UTF8')),'hex'),'release',block->>'release','stageKey',CASE WHEN block->>'release'='manual_stage' THEN coalesce(block->>'stageKey',block->>'assetId',block->>'id') ELSE NULL END);
  sections:=sections||jsonb_build_array(section);
 END LOOP;
 RETURN jsonb_build_object('version',1,'subjectId',p->>'subjectId','nodeId',node->>'id','lessonId',lesson->>'id','title',(p_course->'subject'->>'title')||' '||(lesson->>'title'),'kind',p->>'kind','audience',audience,'sections',sections);
END $$;
CREATE FUNCTION public.learn_prepare_document(p jsonb,p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE course jsonb; model jsonb; current_digest text; mime text; key text; asset text;
BEGIN
 IF p_id IS NULL OR p_id !~ '^[a-f0-9-]{36}$' THEN RAISE EXCEPTION 'INVALID_DOCUMENT' USING ERRCODE='22023';END IF;
 SELECT c.payload,s.current_digest INTO course,current_digest FROM public.learn_current_courses c JOIN public.learn_subjects s ON s.id=c.subject_id WHERE c.subject_id=p->>'subjectId' FOR UPDATE OF s;
 IF course IS NULL THEN RAISE EXCEPTION 'INVALID_DOCUMENT_SOURCE' USING ERRCODE='23514';END IF;
 model:=public.learn_document_model(course,p);
 mime:=CASE WHEN p->>'kind'='template_docx' THEN 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ELSE 'application/pdf' END;
 key:='learn/documents/'||p_id||'/source.'||CASE WHEN p->>'kind'='template_docx' THEN 'docx' ELSE 'pdf' END;asset:='document.'||p_id;
 INSERT INTO public.learn_storage_objects VALUES(key,'course',p->>'subjectId',repeat('0',64),0,'writing');
 INSERT INTO public.learn_document_exports(id,subject_id,request,source_current_digest,model,recipe_digest,asset_id,object_key,mime) VALUES(p_id,p->>'subjectId',p,current_digest,model,public.learn_publish_hash(model),asset,key,mime);
 RETURN jsonb_build_object('id',p_id,'objectKey',key,'assetId',asset,'mime',mime,'model',model,'recipeDigest',public.learn_publish_hash(model));
END $$;
CREATE FUNCTION public.learn_document_input(p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_document_exports;
BEGIN
 PERFORM 1 FROM public.learn_subjects s JOIN public.learn_document_exports e ON e.subject_id=s.id WHERE e.id=p_id FOR UPDATE OF s;
 SELECT * INTO r FROM public.learn_document_exports WHERE id=p_id FOR UPDATE;
 PERFORM public.learn_touch_object_reference(r.object_key);
 IF r.id IS NULL OR r.state<>'prepared' OR r.expires_at<=statement_timestamp() OR NOT EXISTS(SELECT 1 FROM public.learn_subjects WHERE id=r.subject_id AND current_digest=r.source_current_digest) OR EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=r.object_key AND state<>'writing') THEN RAISE EXCEPTION 'DOCUMENT_CHANGED' USING ERRCODE='23514';END IF;
 RETURN jsonb_build_object('id',r.id,'objectKey',r.object_key,'assetId',r.asset_id,'mime',r.mime,'model',r.model,'recipeDigest',r.recipe_digest);
END $$;
CREATE FUNCTION public.learn_document_metadata(p jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT jsonb_set(p,'{sections}',coalesce((SELECT jsonb_agg(v-'markdown') FROM jsonb_array_elements(p->'sections') v),'[]'))
$$;
REVOKE ALL ON FUNCTION public.learn_document_metadata(jsonb) FROM PUBLIC;
CREATE FUNCTION public.learn_finish_document(p_id text,p_sha text,p_size bigint,p_renderer text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_document_exports; source jsonb; generation bigint;
BEGIN
 PERFORM public.learn_document_input(p_id);
 SELECT * INTO r FROM public.learn_document_exports WHERE id=p_id FOR UPDATE;
 IF p_sha IS NULL OR p_sha !~ '^[a-f0-9]{64}$' OR p_size IS NULL OR p_size NOT BETWEEN 1 AND 5242880 OR p_renderer IS DISTINCT FROM 'course-document-v1' THEN RAISE EXCEPTION 'INVALID_DOCUMENT_OUTPUT' USING ERRCODE='23514';END IF;
 UPDATE public.learn_storage_objects SET sha256=p_sha,size=p_size,state='ready' WHERE object_key=r.object_key;
 INSERT INTO public.learn_assets(id,subject_id,object_key,current_sha256,mime,classification) VALUES(r.asset_id,r.subject_id,r.object_key,p_sha,r.mime,r.model->>'audience');
 FOR source IN SELECT value FROM jsonb_array_elements(r.model->'sections') LOOP
  INSERT INTO public.learn_artifact_dependencies VALUES(r.asset_id,'content',source->>'id',source->>'digest');
 END LOOP;
 generation:=public.learn_register_artifact_generation(r.asset_id,p_sha);
 UPDATE public.learn_document_exports SET state='registered',model=public.learn_document_metadata(model) WHERE id=p_id;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES('service:document-generator','document.registered',r.asset_id);
 RETURN jsonb_build_object('assetId',r.asset_id,'subjectId',r.subject_id,'nodeId',r.request->>'nodeId','kind',r.request->>'kind','audience',r.model->>'audience','mime',r.mime,'sha256',p_sha,'size',p_size,'generation',generation,'recipeDigest',r.recipe_digest,'sources',(SELECT jsonb_agg(v-'markdown') FROM jsonb_array_elements(r.model->'sections') v),'requiresIndependentApproval',true);
END $$;
CREATE FUNCTION public.learn_fail_document(p_id text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ UPDATE public.learn_document_exports SET state='failed',model=public.learn_document_metadata(model) WHERE id=p_id AND state='prepared' $$;
ALTER FUNCTION public.learn_review_publish(text,text,text,text,text,boolean,text) RENAME TO learn_review_publish_before_documents;
CREATE FUNCTION public.learn_review_publish(p_id text,p_digest text,p_kind text,p_target text,p_fp text,p_approved boolean,p_evidence text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_kind='artifact' AND EXISTS(SELECT 1 FROM public.learn_publish_artifact_targets t JOIN public.learn_document_exports d ON d.asset_id=t.data->>'assetId' WHERE t.candidate_id=p_id AND t.id=p_target) THEN RAISE EXCEPTION 'CURRENT_FILE_REVIEW_REQUIRED' USING ERRCODE='23514';END IF;
 PERFORM public.learn_review_publish_before_documents(p_id,p_digest,p_kind,p_target,p_fp,p_approved,p_evidence);
END $$;
REVOKE ALL ON FUNCTION public.learn_review_publish(text,text,text,text,text,boolean,text),public.learn_review_publish_before_documents(text,text,text,text,text,boolean,text) FROM PUBLIC;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN
 REVOKE ALL ON FUNCTION public.learn_review_publish_before_documents(text,text,text,text,text,boolean,text) FROM learn_web_runtime;
END IF;END $$;
ALTER FUNCTION public.learn_artifact_matches(text,jsonb,text[]) RENAME TO learn_artifact_matches_before_documents;
CREATE FUNCTION public.learn_artifact_matches(p_asset text,p_course jsonb,p_seen text[]) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_document_exports;
BEGIN
 SELECT * INTO r FROM public.learn_document_exports WHERE asset_id=p_asset;
 IF FOUND THEN
  IF r.state<>'registered' THEN RETURN false;END IF;
  BEGIN IF public.learn_publish_hash(public.learn_document_model(p_course,r.request)) IS DISTINCT FROM r.recipe_digest THEN RETURN false;END IF;EXCEPTION WHEN OTHERS THEN RETURN false;END;
 END IF;
 RETURN public.learn_artifact_matches_before_documents(p_asset,p_course,p_seen);
END $$;
CREATE FUNCTION public.learn_invalidate_document_recipes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.learn_document_exports; stale boolean;
BEGIN
 FOR r IN SELECT * FROM public.learn_document_exports WHERE subject_id=NEW.subject_id AND state='registered' LOOP
  stale:=false;BEGIN stale:=public.learn_publish_hash(public.learn_document_model(NEW.payload,r.request)) IS DISTINCT FROM r.recipe_digest;EXCEPTION WHEN OTHERS THEN stale:=true;END;
  IF stale THEN PERFORM public.learn_invalidate_artifacts(ARRAY[r.asset_id]);END IF;
 END LOOP;RETURN NEW;
END $$;
CREATE TRIGGER learn_document_recipe_changed AFTER INSERT OR UPDATE ON public.learn_current_courses FOR EACH ROW EXECUTE FUNCTION public.learn_invalidate_document_recipes();
ALTER FUNCTION public.learn_object_referenced(text) RENAME TO learn_object_referenced_before_documents;
CREATE FUNCTION public.learn_object_referenced(p_key text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_object_referenced_before_documents(p_key) OR EXISTS(SELECT 1 FROM public.learn_document_exports WHERE object_key=p_key AND state='prepared' AND expires_at>statement_timestamp())
$$;
ALTER FUNCTION public.learn_package_input(text,text,bigint) RENAME TO learn_package_input_before_documents;
CREATE FUNCTION public.learn_package_input(p_id text,p_worker text,p_generation bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE items jsonb; item jsonb; result jsonb:='[]'; b public.learn_access_bindings; a public.learn_assets; role text;
BEGIN
 items:=public.learn_package_input_before_documents(p_id,p_worker,p_generation);
 SELECT surface INTO role FROM public.learn_package_jobs WHERE id=p_id;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  SELECT * INTO b FROM public.learn_access_bindings WHERE id=item->>'bindingId';
  SELECT * INTO a FROM public.learn_assets WHERE id=item->>'id';
  result:=result||jsonb_build_array(item||jsonb_build_object('distribution',jsonb_build_object('audience',role,'classification',a.classification,'mayDistributeToLearner',role='learner','lessonId',b.lesson_id,'releaseMode',b.release_mode,'stageKey',b.stage_key,'bindingId',b.id,'notice','教师备课权不代替学员下载批准与当前课次发放；离线文件不自动更新')));
 END LOOP;RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.learn_package_input(text,text,bigint),public.learn_package_input_before_documents(text,text,bigint) FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.learn_next_collection() RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result text;
BEGIN
 UPDATE public.learn_document_exports SET state='failed',model=public.learn_document_metadata(model) WHERE state='prepared' AND expires_at<=statement_timestamp();
 SELECT key INTO result FROM (SELECT object_key AS key FROM public.learn_object_collections WHERE state='deleting' UNION SELECT object_key FROM public.learn_package_output_attempts WHERE not_before<=statement_timestamp() UNION SELECT object_key FROM public.learn_retired_asset_bytes UNION SELECT object_key FROM public.learn_document_exports WHERE state='failed') candidates WHERE NOT public.learn_object_referenced(key) AND NOT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=key AND state='deleted') LIMIT 1;
 RETURN result;
END $$;
DO $$DECLARE f record;BEGIN
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('learn_document_model','learn_prepare_document','learn_document_input','learn_finish_document','learn_fail_document','learn_artifact_matches','learn_object_referenced','learn_invalidate_document_recipes') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);END LOOP;
END $$;
COMMIT;
