-- Explicit forward migration; Web never applies DDL to real infrastructure.
BEGIN;
CREATE TABLE public.learn_attempts(
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES public.learn_accounts(user_id), goal_id text NOT NULL REFERENCES public.learn_goals(id), enrollment_id text REFERENCES public.learn_enrollments(id), subject_id text REFERENCES public.learn_subjects(id), task_id text,
 snapshot jsonb NOT NULL, revision bigint NOT NULL DEFAULT 1, state text NOT NULL DEFAULT 'draft' CHECK(state IN('draft','submitted')), text_body text NOT NULL DEFAULT '', links jsonb NOT NULL DEFAULT '[]', assistance jsonb NOT NULL DEFAULT '{"aiUsed":false,"toolsUsed":"","helpNotes":"","elapsedMinutes":null,"sourceKind":"own_work"}',
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(), submitted_at timestamptz, evidence_digest text, submission jsonb,
 CHECK((enrollment_id IS NULL AND subject_id IS NULL AND task_id IS NULL)OR(enrollment_id IS NOT NULL AND subject_id IS NOT NULL AND task_id IS NOT NULL)),CHECK(octet_length(text_body)<=80000), CHECK(jsonb_typeof(links)='array' AND jsonb_array_length(links)<=10));
CREATE INDEX learn_attempt_owner ON public.learn_attempts(user_id,id);
CREATE TABLE public.learn_attempt_files(id text PRIMARY KEY,attempt_id text NOT NULL REFERENCES public.learn_attempts(id),name text NOT NULL,size bigint NOT NULL CHECK(size BETWEEN 1 AND 20971520),sha256 text NOT NULL CHECK(sha256~'^[a-f0-9]{64}$'),mime text NOT NULL,state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','uploading','ready','failed','removed')),lease text,object_key text REFERENCES public.learn_storage_objects(object_key),created_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE TABLE public.learn_attempt_commands(actor_id text NOT NULL,request_id text NOT NULL,digest text NOT NULL,attempt_id text NOT NULL REFERENCES public.learn_attempts(id),response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id));
CREATE FUNCTION public.learn_attempt_owner(p_id text,p_write boolean DEFAULT false) RETURNS public.learn_attempts LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true) NOT IN('learner','account')THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT x.* INTO a FROM public.learn_attempts x JOIN public.learn_goals g ON g.id=x.goal_id WHERE x.id=p_id AND x.user_id=current_setting('learn.actor_id',true)AND g.user_id=x.user_id AND NOT g.deleted;
 IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p_write AND (a.state<>'draft' OR (a.enrollment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learn_enrollments e WHERE e.id=a.enrollment_id AND e.user_id=a.user_id AND e.subject_id=a.subject_id AND e.mode='self_paced_online' AND e.active AND e.valid_from<=statement_timestamp()AND e.valid_until>statement_timestamp())))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN a;
END $$;
CREATE FUNCTION public.learn_attempt_snapshot(p_subject text,p_enrollment text,p_task text,p_goal text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE t jsonb;g public.learn_goals;l jsonb;BEGIN
 t:=public.learn_prerequisite_task(p_subject,p_task,jsonb_build_object('kind','self_paced','enrollmentId',p_enrollment));
 IF NOT EXISTS(SELECT 1 FROM public.learn_prerequisite_graphs pg JOIN public.learn_enrollments e ON e.offering_id=pg.offering_id WHERE e.id=p_enrollment AND pg.state='validated' AND pg.source_digest=public.learn_prerequisite_source(p_subject)->>'digest')THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;
 SELECT * INTO g FROM public.learn_goals WHERE id=p_goal AND user_id=current_setting('learn.actor_id',true)AND NOT deleted AND (enrollment_id IS NULL OR enrollment_id=p_enrollment);
 IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT x INTO l FROM public.learn_current_courses c CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons')x WHERE c.subject_id=p_subject AND x->>'id'=t#>>'{task,entryLessonId}';
 RETURN jsonb_build_object('goal',jsonb_build_object('id',g.id,'revision',g.revision,'objective',g.objective),'task',t->'task','instructions',l#>>'{unit,task}','requirements',l#>>'{unit,deliverable}','rubric',l#>>'{unit,rubric}','allowedAssistance',l#>>'{unit,aiAssistance}','graphFingerprint',t->>'graphFingerprint','materialDigests',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'digest',c.body_digest)ORDER BY c.id),'[]')FROM public.learn_content_items c WHERE c.id IN(SELECT jsonb_array_elements_text(t#>'{task,requiredBlockIds}'))));
END $$;
CREATE FUNCTION public.learn_attempt_read(p_id text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;s jsonb;allowed boolean:=false;w boolean:=false;surface text:=current_setting('learn.surface',true);BEGIN
 a:=public.learn_attempt_owner(p_id);IF a.enrollment_id IS NULL THEN allowed:=true;ELSE BEGIN PERFORM set_config('learn.surface','learner',true);s:=public.learn_attempt_snapshot(a.subject_id,a.enrollment_id,a.task_id,a.goal_id);allowed:=(s-'goal')=(a.snapshot-'goal');EXCEPTION WHEN insufficient_privilege OR unique_violation THEN allowed:=false;END;PERFORM set_config('learn.surface',surface,true);END IF;
 BEGIN PERFORM public.learn_attempt_owner(p_id,true);w:=true;EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 RETURN jsonb_build_object('id',a.id,'goalId',a.goal_id,'subjectId',a.subject_id,'enrollmentId',a.enrollment_id,'taskId',a.task_id,'revision',a.revision,'state',a.state,'snapshot',CASE WHEN allowed THEN a.snapshot ELSE NULL END,'snapshotRestricted',NOT allowed,'canWrite',w,'text',a.text_body,'links',a.links,'assistance',a.assistance,'createdAt',a.created_at,'submittedAt',a.submitted_at,'evidenceDigest',a.evidence_digest,'decision',CASE WHEN a.state='draft'THEN'not_submitted'WHEN a.snapshot#>>'{task,kind}'='submission'THEN'submitted'WHEN a.snapshot#>>'{task,kind}'='rule'THEN'pending_rule'ELSE'pending_mentor'END,'files',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'size',size,'sha256',sha256,'mime',mime,'state',state)ORDER BY id),'[]')FROM public.learn_attempt_files WHERE attempt_id=a.id));
END $$;
CREATE FUNCTION public.learn_attempt_index(p_before text DEFAULT NULL)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'learner'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('attempts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'goalId',a.goal_id,'taskId',a.task_id,'state',a.state,'createdAt',a.created_at)ORDER BY a.id DESC),'[]')FROM(SELECT x.* FROM public.learn_attempts x JOIN public.learn_goals g ON g.id=x.goal_id WHERE x.user_id=current_setting('learn.actor_id',true)AND NOT g.deleted AND(p_before IS NULL OR x.id<p_before)ORDER BY x.id DESC LIMIT 50)a));
END $$;
CREATE FUNCTION public.learn_attempt_budget(p_id text,p_text text,p_links jsonb,p_assistance jsonb,p_extra bigint DEFAULT 0)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF octet_length(p_text)+octet_length(p_links::text)+octet_length(p_assistance::text)+p_extra+coalesce((SELECT sum(size)FROM public.learn_attempt_files WHERE attempt_id=p_id AND state<>'removed'),0)>104857600 THEN RAISE EXCEPTION'ATTEMPT_LIMIT' USING ERRCODE='22023';END IF;
END $$;
CREATE FUNCTION public.learn_attempt_command(p_id text,p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;old public.learn_attempt_commands;s jsonb;r jsonb;f text;h text:=public.learn_publish_hash(p);action text:=p->>'action';goal public.learn_goals;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'learner' OR coalesce(p->>'requestId','')!~'^[a-f0-9-]{36}$'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 -- Same global lock order as the existing result producer; REPEATABLE READ detects changed tuples.
 IF action IN('create','create_personal')THEN PERFORM 1 FROM public.learn_subjects WHERE id=p->>'subjectId'FOR UPDATE;ELSE SELECT * INTO a FROM public.learn_attempts WHERE id=p_id;PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;END IF;
 PERFORM 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true)FOR UPDATE;
 SELECT * INTO old FROM public.learn_attempt_commands WHERE actor_id=current_setting('learn.actor_id',true)AND request_id=p->>'requestId';
 IF FOUND THEN PERFORM public.learn_attempt_owner(old.attempt_id);IF old.digest<>h OR(action NOT IN('create','create_personal')AND old.attempt_id IS DISTINCT FROM p_id)THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN old.response||'{"replayed":true}'::jsonb;END IF;
 IF action='create_personal'THEN
  IF p_id IS NOT NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','goalId','instructions','requirements','rubric','allowedAssistance'))OR EXISTS(SELECT 1 FROM unnest(ARRAY['instructions','requirements','rubric','allowedAssistance'])k WHERE length(btrim(coalesce(p->>k,'')))NOT BETWEEN 1 AND 2000)THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
  SELECT * INTO goal FROM public.learn_goals WHERE id=p->>'goalId'AND user_id=current_setting('learn.actor_id',true)AND NOT deleted FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  s:=jsonb_build_object('goal',jsonb_build_object('id',goal.id,'revision',goal.revision,'objective',goal.objective),'task',jsonb_build_object('id','personal.practice','title','本人个人实践','kind','submission','criterion',p->>'rubric'),'instructions',p->>'instructions','requirements',p->>'requirements','rubric',p->>'rubric','allowedAssistance',p->>'allowedAssistance','graphFingerprint',NULL,'materialDigests','[]'::jsonb);
  INSERT INTO public.learn_attempts(id,user_id,goal_id,snapshot)VALUES(gen_random_uuid()::text,current_setting('learn.actor_id',true),goal.id,s)RETURNING * INTO a;
 ELSIF action='create'THEN
  IF p_id IS NOT NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','goalId','enrollmentId','subjectId','taskId','graphFingerprint'))THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
  s:=public.learn_attempt_snapshot(p->>'subjectId',p->>'enrollmentId',p->>'taskId',p->>'goalId');IF s->>'graphFingerprint'IS DISTINCT FROM p->>'graphFingerprint'THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;
  INSERT INTO public.learn_attempts(id,user_id,goal_id,enrollment_id,subject_id,task_id,snapshot)VALUES(gen_random_uuid()::text,current_setting('learn.actor_id',true),p->>'goalId',p->>'enrollmentId',p->>'subjectId',p->>'taskId',s)RETURNING * INTO a;
 ELSE
  a:=public.learn_attempt_owner(p_id,true);PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;SELECT * INTO a FROM public.learn_attempts WHERE id=p_id FOR UPDATE;
  IF a.revision IS DISTINCT FROM(p->>'expectedRevision')::bigint THEN RAISE EXCEPTION'ATTEMPT_CONFLICT' USING ERRCODE='23505';END IF;
  IF action='save'THEN
   IF length(p->>'text')>20000 OR jsonb_typeof(p->'links')IS DISTINCT FROM'array'OR jsonb_array_length(p->'links')>10 OR jsonb_typeof(p->'assistance')IS DISTINCT FROM'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','text','links','assistance'))THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
   PERFORM public.learn_attempt_budget(a.id,p->>'text',p->'links',p->'assistance');UPDATE public.learn_attempts SET text_body=p->>'text',links=p->'links',assistance=p->'assistance'WHERE id=a.id;
  ELSIF action='reserve'THEN
   IF (SELECT count(*)FROM public.learn_attempt_files WHERE attempt_id=a.id AND state<>'removed')>=50 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','file'))THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
   PERFORM public.learn_attempt_budget(a.id,a.text_body,a.links,a.assistance,(p#>>'{file,size}')::bigint);f:=gen_random_uuid()::text;
   INSERT INTO public.learn_attempt_files(id,attempt_id,name,size,sha256,mime)VALUES(f,a.id,p#>>'{file,name}',(p#>>'{file,size}')::bigint,p#>>'{file,sha256}','application/octet-stream');
  ELSIF action IN('reset','remove')THEN
   IF EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','fileId'))THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
   UPDATE public.learn_attempt_files SET state=CASE action WHEN'remove'THEN'removed'ELSE'pending'END,lease=NULL WHERE id=p->>'fileId'AND attempt_id=a.id AND state<>'removed' AND(action='remove'OR state IN('uploading','failed'));
   IF NOT FOUND THEN RAISE EXCEPTION'FILE_CONFLICT' USING ERRCODE='23505';END IF;
   -- Ready bytes remain a private owned original; F05 manages individual asset deletion.
  ELSIF action='submit'THEN
   IF p->>'confirm'IS DISTINCT FROM'SUBMIT_ORIGINAL_EVIDENCE'OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','confirm'))THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
   IF a.enrollment_id IS NOT NULL THEN s:=public.learn_attempt_snapshot(a.subject_id,a.enrollment_id,a.task_id,a.goal_id);IF(s-'goal')IS DISTINCT FROM(a.snapshot-'goal')THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;END IF;
   IF a.assistance->>'elapsedMinutes'IS NULL OR btrim(coalesce(a.assistance->>'toolsUsed',''))=''OR(a.assistance->>'aiUsed'='true'AND btrim(coalesce(a.assistance->>'helpNotes',''))='')THEN RAISE EXCEPTION'ASSISTANCE_INCOMPLETE' USING ERRCODE='23505';END IF;
   IF (btrim(a.text_body)=''AND NOT EXISTS(SELECT 1 FROM public.learn_attempt_files WHERE attempt_id=a.id AND state='ready'))OR EXISTS(SELECT 1 FROM public.learn_attempt_files WHERE attempt_id=a.id AND state NOT IN('ready','removed'))THEN RAISE EXCEPTION'EVIDENCE_INCOMPLETE' USING ERRCODE='23505';END IF;
   PERFORM public.learn_attempt_budget(a.id,a.text_body,a.links,a.assistance);
   s:=jsonb_build_object('snapshot',a.snapshot,'text',a.text_body,'links',a.links,'assistance',a.assistance,'files',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'sha256',sha256,'size',size,'objectKey',object_key)ORDER BY id),'[]')FROM public.learn_attempt_files WHERE attempt_id=a.id AND state='ready'));
   UPDATE public.learn_attempts SET state='submitted',submission=s,evidence_digest=public.learn_publish_hash(s),submitted_at=statement_timestamp()WHERE id=a.id RETURNING * INTO a;
   IF a.enrollment_id IS NOT NULL AND a.snapshot#>>'{task,kind}'='submission'THEN
    PERFORM public.learn_record_submission_result(jsonb_build_object('enrollmentId',a.enrollment_id,'taskId',a.task_id,'graphFingerprint',a.snapshot->>'graphFingerprint','evidenceId',a.id,'evidenceDigest',a.evidence_digest,'requestId',p->>'requestId','result','submitted'));
   END IF;
  ELSE RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
  UPDATE public.learn_attempts SET revision=revision+1 WHERE id=a.id RETURNING * INTO a;
 END IF;
 r:=jsonb_build_object('attemptId',a.id,'revision',a.revision,'state',a.state);IF f IS NOT NULL THEN r:=r||jsonb_build_object('fileId',f);END IF;IF a.evidence_digest IS NOT NULL THEN r:=r||jsonb_build_object('evidenceDigest',a.evidence_digest);END IF;
 INSERT INTO public.learn_attempt_commands VALUES(current_setting('learn.actor_id',true),p->>'requestId',h,a.id,r);RETURN r;
END $$;
-- Unique upload lease gives retries new immutable keys. Never overwrite a known or unknown object.
CREATE FUNCTION public.learn_attempt_file(p_id text,p_file text,p_action text,p_lease text DEFAULT NULL)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;f public.learn_attempt_files;k text;BEGIN
 a:=public.learn_attempt_owner(p_id,p_action<>'read');PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;SELECT * INTO a FROM public.learn_attempts WHERE id=p_id FOR UPDATE;
 SELECT * INTO f FROM public.learn_attempt_files WHERE id=p_file AND attempt_id=p_id FOR UPDATE;IF NOT FOUND OR f.state='removed'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p_action='begin'THEN
  IF f.state<>'pending'THEN RAISE EXCEPTION'FILE_CONFLICT' USING ERRCODE='23505';END IF;
  p_lease:=gen_random_uuid()::text;k:='learn/attempt-uploads/'||f.id||'/'||p_lease||'.bin';
  INSERT INTO public.learn_storage_objects VALUES(k,'personal',a.user_id,f.sha256,f.size,'ready');UPDATE public.learn_attempt_files SET state='uploading',lease=p_lease,object_key=k WHERE id=f.id;
 ELSIF p_action IN('finish','fail')THEN
  IF f.state<>'uploading' OR f.lease IS DISTINCT FROM p_lease THEN RAISE EXCEPTION'FILE_CONFLICT' USING ERRCODE='23505';END IF;
  IF p_action='finish'THEN
   INSERT INTO public.learn_assets(id,user_id,object_key,current_sha256,mime,classification)VALUES(f.id,a.user_id,f.object_key,f.sha256,'application/octet-stream','personal');
   INSERT INTO public.learn_artifact_dependencies VALUES(f.id,'goal',a.goal_id,public.learn_publish_hash(a.snapshot->'goal'));
  END IF;
  UPDATE public.learn_attempt_files SET state=CASE p_action WHEN'finish'THEN'ready'ELSE'failed'END WHERE id=f.id;
 ELSIF p_action<>'read' OR f.state<>'ready'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p_action<>'read'THEN UPDATE public.learn_attempts SET revision=revision+1 WHERE id=a.id;END IF;
 SELECT * INTO f FROM public.learn_attempt_files WHERE id=p_file;
 RETURN jsonb_build_object('id',f.id,'name',f.name,'size',f.size,'sha256',f.sha256,'mime',f.mime,'state',f.state,'lease',f.lease,'objectKey',f.object_key);
END $$;
CREATE FUNCTION public.learn_attempt_export()RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE ids text[];r jsonb:='[]';i text;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'account'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT array_agg(a.id)INTO ids FROM public.learn_attempts a JOIN public.learn_goals g ON g.id=a.goal_id WHERE a.user_id=current_setting('learn.actor_id',true)AND NOT g.deleted;
 FOREACH i IN ARRAY coalesce(ids,ARRAY[]::text[])LOOP r:=r||jsonb_build_array(public.learn_attempt_read(i));END LOOP;RETURN r;
END $$;
CREATE FUNCTION public.learn_attempt_erase()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NEW.user_id IS DISTINCT FROM OLD.user_id OR(NEW.deleted AND NEW.objective='')THEN
  UPDATE public.learn_attempt_files SET name='[erased]',lease=NULL WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_attempt_commands SET digest='',response='{}'WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_attempts SET snapshot='{}',text_body='',links='[]',assistance='{}',submission=NULL,evidence_digest=NULL WHERE goal_id=OLD.id;
 END IF;RETURN NULL;
END $$;
CREATE TRIGGER learn_attempt_erase AFTER UPDATE ON public.learn_goals FOR EACH ROW EXECUTE FUNCTION public.learn_attempt_erase();
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['learn_attempts','learn_attempt_files','learn_attempt_commands']LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);END LOOP;END $$;
REVOKE ALL ON FUNCTION public.learn_attempt_owner(text,boolean),public.learn_attempt_snapshot(text,text,text,text),public.learn_attempt_read(text),public.learn_attempt_index(text),public.learn_attempt_budget(text,text,jsonb,jsonb,bigint),public.learn_attempt_command(text,jsonb),public.learn_attempt_file(text,text,text,text),public.learn_attempt_export(),public.learn_attempt_erase()FROM PUBLIC;
COMMIT;
