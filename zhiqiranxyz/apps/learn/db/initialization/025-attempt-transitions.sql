-- F03-03 forward migration. Apply after SQL024 with the migration role.
BEGIN;

ALTER TABLE public.learn_attempts ADD COLUMN IF NOT EXISTS migrated_from text REFERENCES public.learn_attempts(id);
ALTER TABLE public.learn_attempts ADD COLUMN IF NOT EXISTS evidence_reference text REFERENCES public.learn_attempts(id);
ALTER TABLE public.learn_reviews ADD COLUMN IF NOT EXISTS historical_only boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS learn_attempt_migrated_once
  ON public.learn_attempts(migrated_from) WHERE migrated_from IS NOT NULL;

CREATE OR REPLACE FUNCTION public.learn_offline_attempt_snapshot(
  p_subject text, p_enrollment text, p_session text, p_goal text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  enrollment public.learn_enrollments;
  goal public.learn_goals;
  session_data jsonb;
  lesson jsonb;
  material_digests jsonb;
  context jsonb;
  snapshot jsonb;
BEGIN
  SELECT * INTO enrollment FROM public.learn_enrollments
  WHERE id=p_enrollment AND user_id=current_setting('learn.actor_id',true)
    AND subject_id=p_subject AND mode='offline_cohort';
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  context := jsonb_build_object(
    'kind','cohort','classId',enrollment.class_id,'teachingSessionId',p_session,'enrollmentId',p_enrollment
  );
  session_data := public.learn_session_materials(context);
  PERFORM public.learn_read_current_course(p_subject,context);
  IF NOT public.learn_lesson_requirements_ready(p_subject,session_data->>'lessonId',context,'{}')
  THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT * INTO goal FROM public.learn_goals
  WHERE id=p_goal AND user_id=enrollment.user_id AND NOT deleted
    AND (enrollment_id IS NULL OR enrollment_id=p_enrollment);
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT l INTO lesson FROM public.learn_current_courses c
  CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons') l
  WHERE c.subject_id=p_subject AND l->>'id'=session_data->>'lessonId';
  IF NULLIF(btrim(lesson#>>'{unit,task}'),'') IS NULL
    OR NULLIF(btrim(lesson#>>'{unit,deliverable}'),'') IS NULL
    OR NULLIF(btrim(lesson#>>'{unit,rubric}'),'') IS NULL
    OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(session_data->'materials') m
      WHERE m->>'purpose'='read' AND m->>'kind'='content'
    )
  THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT jsonb_agg(jsonb_build_object(
    'id',m->>'bindingId','digest',public.learn_publish_hash(jsonb_build_array(m->'digest',m->'generation'))
  ) ORDER BY m->>'bindingId') INTO material_digests
  FROM jsonb_array_elements(session_data->'materials') m;
  snapshot := jsonb_build_object(
    'goal',jsonb_build_object('id',goal.id,'revision',goal.revision,'objective',goal.objective),
    'task',jsonb_build_object('id',p_session,'title',session_data->>'sessionTitle',
      'kind','submission','criterion',lesson#>>'{unit,rubric}'),
    'instructions',lesson#>>'{unit,task}','requirements',lesson#>>'{unit,deliverable}',
    'rubric',lesson#>>'{unit,rubric}','allowedAssistance',coalesce(lesson#>>'{unit,aiAssistance}',''),
    'graphFingerprint',NULL,'materialDigests',material_digests,
    'offline',jsonb_build_object('classId',enrollment.class_id,'sessionId',p_session,'lessonId',lesson->>'id')
  );
  RETURN snapshot || jsonb_build_object('offlineFingerprint',public.learn_publish_hash(snapshot));
END $$;

-- A display title and the graph publication revision are not evaluation criteria.
CREATE OR REPLACE FUNCTION public.learn_attempt_conditions(s jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT (s-'goal'-'graphFingerprint'-'offlineFingerprint') #- '{task,title}'
$$;

CREATE OR REPLACE FUNCTION public.learn_attempt_current(a public.learn_attempts) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := current_setting('learn.actor_id',true);
  surface text := current_setting('learn.surface',true);
  current_snapshot jsonb;
BEGIN
  IF a.enrollment_id IS NULL THEN RETURN a.snapshot; END IF;
  BEGIN
    PERFORM set_config('learn.actor_id',a.user_id,true);
    PERFORM set_config('learn.surface','learner',true);
    current_snapshot := public.learn_attempt_snapshot(a.subject_id,a.enrollment_id,a.task_id,a.goal_id);
  EXCEPTION WHEN insufficient_privilege OR unique_violation THEN
    current_snapshot := NULL;
  END;
  PERFORM set_config('learn.actor_id',actor,true);
  PERFORM set_config('learn.surface',surface,true);
  RETURN current_snapshot;
END $$;

CREATE OR REPLACE FUNCTION public.learn_attempt_target_policy(a public.learn_attempts) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT p.config FROM public.learn_review_policies p JOIN public.learn_enrollments e ON e.offering_id=p.offering_id
 WHERE e.id=a.enrollment_id AND p.subject_id=a.subject_id AND p.task_id=a.task_id
$$;

CREATE OR REPLACE FUNCTION public.learn_attempt_target_fingerprint(a public.learn_attempts,s jsonb)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT public.learn_publish_hash(jsonb_build_array(s,public.learn_attempt_target_policy(a)))
$$;

CREATE OR REPLACE FUNCTION public.learn_attempt_held(a public.learn_attempts,s jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT a.enrollment_id IS NOT NULL AND (
   s IS NULL OR public.learn_attempt_conditions(a.snapshot) IS DISTINCT FROM public.learn_attempt_conditions(s)
   OR EXISTS (
     SELECT 1 FROM public.learn_review_contexts c
     LEFT JOIN public.learn_review_policies p ON p.id=c.policy_id
     WHERE c.attempt_id=a.id AND
       ((a.state='draft' AND p.config->>'enabled' IS DISTINCT FROM 'true')
        OR c.policy_snapshot->'rule' IS DISTINCT FROM p.config->'rule')
   )
 )
$$;

CREATE OR REPLACE FUNCTION public.learn_attempt_course_mode(p_enrollment text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce((SELECT mode FROM public.learn_enrollments WHERE id=p_enrollment),'personal')
$$;


-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_attempt_snapshot(p_subject text,p_enrollment text,p_task text,p_goal text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE t jsonb;g public.learn_goals;l jsonb;BEGIN
 IF public.learn_attempt_course_mode(p_enrollment)='offline_cohort' THEN
  RETURN public.learn_offline_attempt_snapshot(p_subject,p_enrollment,p_task,p_goal);
 END IF;
 t:=public.learn_prerequisite_task(p_subject,p_task,jsonb_build_object('kind','self_paced','enrollmentId',p_enrollment));
 IF NOT EXISTS(SELECT 1 FROM public.learn_prerequisite_graphs pg JOIN public.learn_enrollments e ON e.offering_id=pg.offering_id WHERE e.id=p_enrollment AND pg.state='validated' AND pg.source_digest=public.learn_prerequisite_source(p_subject)->>'digest')THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;
 SELECT * INTO g FROM public.learn_goals WHERE id=p_goal AND user_id=current_setting('learn.actor_id',true)AND NOT deleted AND (enrollment_id IS NULL OR enrollment_id=p_enrollment);
 IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT x INTO l FROM public.learn_current_courses c CROSS JOIN LATERAL jsonb_array_elements(c.payload->'lessons')x WHERE c.subject_id=p_subject AND x->>'id'=t#>>'{task,entryLessonId}';
 RETURN jsonb_build_object('goal',jsonb_build_object('id',g.id,'revision',g.revision,'objective',g.objective),'task',t->'task','instructions',l#>>'{unit,task}','requirements',l#>>'{unit,deliverable}','rubric',l#>>'{unit,rubric}','allowedAssistance',l#>>'{unit,aiAssistance}','graphFingerprint',t->>'graphFingerprint','materialDigests',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'digest',c.body_digest)ORDER BY c.id),'[]')FROM public.learn_content_items c WHERE c.id IN(SELECT jsonb_array_elements_text(t#>'{task,requiredBlockIds}'))));
END $$;
$definition$;
 END IF;
END $replay$;

-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_attempt_owner(p_id text,p_write boolean DEFAULT false) RETURNS public.learn_attempts LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true) NOT IN('learner','account')THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT x.* INTO a FROM public.learn_attempts x JOIN public.learn_goals g ON g.id=x.goal_id WHERE x.id=p_id AND x.user_id=current_setting('learn.actor_id',true)AND g.user_id=x.user_id AND NOT g.deleted;
 IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p_write AND (a.state<>'draft'
  OR EXISTS(SELECT 1 FROM public.learn_attempts WHERE migrated_from=a.id)
  OR (a.snapshot ? 'offline' AND public.learn_attempt_current(a) IS NULL) OR (a.enrollment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learn_enrollments e WHERE e.id=a.enrollment_id AND e.user_id=a.user_id AND e.subject_id=a.subject_id AND e.active AND e.valid_from<=statement_timestamp()AND e.valid_until>statement_timestamp())))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN a;
END $$;
$definition$;
 END IF;
END $replay$;

CREATE OR REPLACE FUNCTION public.learn_attempt_read_v1(p_id text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;s jsonb;allowed boolean:=false;w boolean:=false;surface text:=current_setting('learn.surface',true);BEGIN
 a:=public.learn_attempt_owner(p_id);
 s:=public.learn_attempt_current(a);
 allowed:=s IS NOT NULL AND NOT public.learn_attempt_held(a,s);
 BEGIN PERFORM public.learn_attempt_owner(p_id,true);w:=true;EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 RETURN jsonb_build_object('id',a.id,'goalId',a.goal_id,'subjectId',a.subject_id,'enrollmentId',a.enrollment_id,'taskId',a.task_id,'revision',a.revision,'state',a.state,'snapshot',CASE WHEN allowed THEN a.snapshot ELSE NULL END,'snapshotRestricted',NOT allowed,
 'mode',public.learn_attempt_course_mode(a.enrollment_id),
 'held',a.state='draft' AND public.learn_attempt_held(a,s),
 'conditionsChanged',public.learn_attempt_held(a,s),
 'migrationFingerprint',CASE WHEN s IS NOT NULL AND a.state='draft'
   AND public.learn_attempt_held(a,s) AND w THEN public.learn_attempt_target_fingerprint(a,s) END,
 'migrationTarget',CASE WHEN s IS NOT NULL AND a.state='draft'
   AND public.learn_attempt_held(a,s) AND w THEN s-'goal' END,
 'migrationRule',CASE WHEN s IS NOT NULL AND a.state='draft'
   AND public.learn_attempt_held(a,s) AND w THEN public.learn_attempt_target_policy(a)->'rule' END,
 'migratedFrom',a.migrated_from,
 'referenceAttemptId',CASE WHEN EXISTS(
   SELECT 1 FROM public.learn_attempts source JOIN public.learn_goals g ON g.id=source.goal_id
   WHERE source.id=a.evidence_reference AND source.user_id=a.user_id AND NOT g.deleted
 ) THEN a.evidence_reference END,'canWrite',w,'text',a.text_body,'links',a.links,'assistance',a.assistance,'createdAt',a.created_at,'submittedAt',a.submitted_at,'evidenceDigest',a.evidence_digest,'decision',CASE WHEN a.state='draft'THEN'not_submitted'WHEN a.snapshot#>>'{task,kind}'='submission'THEN'submitted'WHEN a.snapshot#>>'{task,kind}'='rule'THEN'pending_rule'ELSE'pending_mentor'END,'files',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'size',size,'sha256',sha256,'mime',mime,'state',state)ORDER BY id),'[]')FROM public.learn_attempt_files WHERE attempt_id=a.id));
END $$;


CREATE OR REPLACE FUNCTION public.learn_attempt_transition(a public.learn_attempts,p jsonb)
RETURNS public.learn_attempts LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  new_attempt public.learn_attempts;
  source_attempt public.learn_attempts;
  target_snapshot jsonb;
  action text := p->>'action';
BEGIN
  IF action='migrate' THEN
    target_snapshot:=public.learn_attempt_current(a);
    IF p->>'confirm' IS DISTINCT FROM 'MIGRATE_OWN_DRAFT'
      OR EXISTS(SELECT 1 FROM jsonb_object_keys(p) k WHERE k NOT IN(
        'action','requestId','expectedRevision','confirm','targetFingerprint'
      ))
      OR target_snapshot IS NULL OR NOT public.learn_attempt_held(a,target_snapshot)
      OR public.learn_attempt_target_fingerprint(a,target_snapshot) IS DISTINCT FROM p->>'targetFingerprint'
    THEN RAISE EXCEPTION 'CONTENT_CHANGED' USING ERRCODE='23505'; END IF;
    -- Preserve the complete source. The new draft starts with text, links and declared assistance.
    -- Attachments stay with the source and can be downloaded and uploaded explicitly.
    INSERT INTO public.learn_attempts(
      id,user_id,goal_id,enrollment_id,subject_id,task_id,snapshot,text_body,links,assistance,migrated_from
    ) VALUES(
      gen_random_uuid()::text,a.user_id,a.goal_id,a.enrollment_id,a.subject_id,a.task_id,
      target_snapshot,a.text_body,a.links,a.assistance,a.id
    ) RETURNING * INTO new_attempt;
    RETURN new_attempt;
  END IF;

  IF p->>'confirm' IS DISTINCT FROM 'REFERENCE_OWN_EVIDENCE'
    OR EXISTS(SELECT 1 FROM jsonb_object_keys(p) k WHERE k NOT IN(
      'action','requestId','expectedRevision','confirm','sourceAttemptId'
    ))
  THEN RAISE EXCEPTION 'INVALID_ATTEMPT' USING ERRCODE='22023'; END IF;
  IF p->'sourceAttemptId'='null'::jsonb THEN
    UPDATE public.learn_attempts SET evidence_reference=NULL WHERE id=a.id RETURNING * INTO a;
    RETURN a;
  END IF;
  source_attempt:=public.learn_attempt_owner(p->>'sourceAttemptId');
  IF source_attempt.state<>'submitted' OR source_attempt.evidence_digest IS NULL
    OR public.learn_attempt_course_mode(source_attempt.enrollment_id)=public.learn_attempt_course_mode(a.enrollment_id)
  THEN RAISE EXCEPTION 'INVALID_ATTEMPT' USING ERRCODE='22023'; END IF;
  UPDATE public.learn_attempts SET evidence_reference=source_attempt.id WHERE id=a.id RETURNING * INTO a;
  RETURN a;
END $$;


CREATE OR REPLACE FUNCTION public.learn_attempt_command(p_id text,p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;old public.learn_attempt_commands;s jsonb;r jsonb;f text;h text:=public.learn_publish_hash(p);action text:=p->>'action';goal public.learn_goals;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'learner' OR coalesce(p->>'requestId','')!~'^[a-f0-9-]{36}$'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 -- Same global lock order as the existing result producer; REPEATABLE READ detects changed tuples.
 IF action IN('create','create_personal')THEN PERFORM 1 FROM public.learn_subjects WHERE id=p->>'subjectId'FOR UPDATE;ELSE SELECT * INTO a FROM public.learn_attempts WHERE id=p_id;PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;END IF;
 PERFORM 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true)FOR UPDATE;
 SELECT * INTO old FROM public.learn_attempt_commands WHERE actor_id=current_setting('learn.actor_id',true)AND request_id=p->>'requestId';
 IF FOUND THEN PERFORM public.learn_attempt_owner(old.attempt_id);IF old.digest<>h OR(action NOT IN('create','create_personal')AND coalesce(old.response->>'sourceAttemptId',old.attempt_id) IS DISTINCT FROM p_id)THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN old.response||'{"replayed":true}'::jsonb;END IF;
 IF action='create_personal'THEN
  IF p_id IS NOT NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','goalId','instructions','requirements','rubric','allowedAssistance'))OR EXISTS(SELECT 1 FROM unnest(ARRAY['instructions','requirements','rubric','allowedAssistance'])k WHERE length(btrim(coalesce(p->>k,'')))NOT BETWEEN 1 AND 2000)THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
  SELECT * INTO goal FROM public.learn_goals WHERE id=p->>'goalId'AND user_id=current_setting('learn.actor_id',true)AND NOT deleted FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  s:=jsonb_build_object('goal',jsonb_build_object('id',goal.id,'revision',goal.revision,'objective',goal.objective),'task',jsonb_build_object('id','personal.practice','title','本人个人实践','kind','submission','criterion',p->>'rubric'),'instructions',p->>'instructions','requirements',p->>'requirements','rubric',p->>'rubric','allowedAssistance',p->>'allowedAssistance','graphFingerprint',NULL,'materialDigests','[]'::jsonb);
  INSERT INTO public.learn_attempts(id,user_id,goal_id,snapshot)VALUES(gen_random_uuid()::text,current_setting('learn.actor_id',true),goal.id,s)RETURNING * INTO a;
 ELSIF action='create'THEN
  IF p_id IS NOT NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','goalId','enrollmentId','subjectId','taskId','graphFingerprint'))THEN RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
  s:=public.learn_attempt_snapshot(p->>'subjectId',p->>'enrollmentId',p->>'taskId',p->>'goalId');IF coalesce(s->>'graphFingerprint',s->>'offlineFingerprint') IS DISTINCT FROM p->>'graphFingerprint'THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;
  INSERT INTO public.learn_attempts(id,user_id,goal_id,enrollment_id,subject_id,task_id,snapshot)VALUES(gen_random_uuid()::text,current_setting('learn.actor_id',true),p->>'goalId',p->>'enrollmentId',p->>'subjectId',p->>'taskId',s)RETURNING * INTO a;
 ELSE
  a:=public.learn_attempt_owner(p_id,true);PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;SELECT * INTO a FROM public.learn_attempts WHERE id=p_id FOR UPDATE;
  IF a.revision IS DISTINCT FROM(p->>'expectedRevision')::bigint THEN RAISE EXCEPTION'ATTEMPT_CONFLICT' USING ERRCODE='23505';END IF;
  IF action IN('migrate','reference') THEN
   a:=public.learn_attempt_transition(a,p);
  ELSIF action='save'THEN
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
   IF a.enrollment_id IS NOT NULL THEN s:=public.learn_attempt_current(a);IF public.learn_attempt_held(a,s)THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;END IF;
   IF a.assistance->>'elapsedMinutes'IS NULL OR btrim(coalesce(a.assistance->>'toolsUsed',''))=''OR(a.assistance->>'aiUsed'='true'AND btrim(coalesce(a.assistance->>'helpNotes',''))='')THEN RAISE EXCEPTION'ASSISTANCE_INCOMPLETE' USING ERRCODE='23505';END IF;
   IF (btrim(a.text_body)=''AND NOT EXISTS(SELECT 1 FROM public.learn_attempt_files WHERE attempt_id=a.id AND state='ready'))OR EXISTS(SELECT 1 FROM public.learn_attempt_files WHERE attempt_id=a.id AND state NOT IN('ready','removed'))THEN RAISE EXCEPTION'EVIDENCE_INCOMPLETE' USING ERRCODE='23505';END IF;
   PERFORM public.learn_attempt_budget(a.id,a.text_body,a.links,a.assistance);
   IF a.evidence_reference IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.learn_attempts source JOIN public.learn_goals g ON g.id=source.goal_id
    WHERE source.id=a.evidence_reference AND source.user_id=a.user_id
      AND source.state='submitted' AND source.evidence_digest IS NOT NULL AND NOT g.deleted
   ) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
   s:=jsonb_build_object('snapshot',a.snapshot,'text',a.text_body,'links',a.links,'assistance',a.assistance,'files',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'sha256',sha256,'size',size,'objectKey',object_key)ORDER BY id),'[]')FROM public.learn_attempt_files WHERE attempt_id=a.id AND state='ready'));
   IF a.evidence_reference IS NOT NULL THEN
    s:=s||jsonb_build_object('referenceAttemptId',a.evidence_reference);
   END IF;
   UPDATE public.learn_attempts SET state='submitted',submission=s,evidence_digest=public.learn_publish_hash(s),submitted_at=statement_timestamp()WHERE id=a.id RETURNING * INTO a;
   IF public.learn_attempt_course_mode(a.enrollment_id)='self_paced_online' AND a.snapshot#>>'{task,kind}'='submission'THEN
    PERFORM public.learn_record_submission_result(jsonb_build_object('enrollmentId',a.enrollment_id,'taskId',a.task_id,'graphFingerprint',public.learn_attempt_current(a)->>'graphFingerprint','evidenceId',a.id,'evidenceDigest',a.evidence_digest,'requestId',p->>'requestId','result','submitted'));
   END IF;
  ELSE RAISE EXCEPTION'INVALID_ATTEMPT' USING ERRCODE='22023';END IF;
  UPDATE public.learn_attempts SET revision=revision+1 WHERE id=a.id RETURNING * INTO a;
 END IF;
 r:=jsonb_build_object('attemptId',a.id,'revision',a.revision,'state',a.state);IF f IS NOT NULL THEN r:=r||jsonb_build_object('fileId',f);END IF;IF a.evidence_digest IS NOT NULL THEN r:=r||jsonb_build_object('evidenceDigest',a.evidence_digest);END IF;
 IF action='migrate' THEN r:=r||jsonb_build_object('sourceAttemptId',p_id); END IF;
 INSERT INTO public.learn_attempt_commands VALUES(current_setting('learn.actor_id',true),p->>'requestId',h,a.id,r);RETURN r;
END $$;


-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_context_valid(a public.learn_attempts)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT a.state='submitted'
   AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=a.user_id AND active)
   AND EXISTS(SELECT 1 FROM public.learn_goals WHERE id=a.goal_id AND user_id=a.user_id AND NOT deleted)
   AND NOT public.learn_attempt_held(a,public.learn_attempt_current(a))
$$;
$definition$;
 END IF;
END $replay$;

-- Current material access is still required for historical feedback.
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_history_allowed(a public.learn_attempts)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT a.state='submitted'
   AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=a.user_id AND active)
   AND EXISTS(SELECT 1 FROM public.learn_goals WHERE id=a.goal_id AND user_id=a.user_id AND NOT deleted)
   AND (a.enrollment_id IS NULL OR (
     public.learn_attempt_current(a) IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(a.snapshot->'materialDigests') previous
       WHERE NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(public.learn_attempt_current(a)->'materialDigests') current
         WHERE current->>'id'=previous->>'id'
       )
     )
   ))
$$;
$definition$;
 END IF;
END $replay$;


-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_read(p_id text,p_private boolean DEFAULT false)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;q public.learn_review_assignments;s public.learn_review_states;kind text;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'reviewer'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT * INTO a FROM public.learn_attempts WHERE id=p_id;SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=p_id;SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=p_id;
 IF a.id IS NULL OR NOT public.learn_review_assignment_valid(p_id)OR q.user_id IS DISTINCT FROM current_setting('learn.actor_id',true)OR a.user_id=q.user_id OR NOT public.learn_review_history_allowed(a)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 kind:=CASE WHEN a.enrollment_id IS NULL THEN'mentor'ELSE a.snapshot#>>'{task,kind}'END;
 RETURN jsonb_build_object('historicalOnly',NOT public.learn_review_context_valid(a),'attemptId',p_id,'revision',coalesce(s.revision,0),'headId',s.head_id,'assignmentRevision',q.revision,'requiredKind',kind,'allowedResults',CASE kind WHEN'submission'THEN'["submitted","rejected"]'::jsonb WHEN'rule'THEN'["passed","failed"]'::jsonb ELSE'["mentor_confirmed","rejected"]'::jsonb END,'snapshot',(a.submission->'snapshot')-'goal'-'materialDigests'-'graphFingerprint','text',a.submission->>'text','links',a.submission->'links','assistance',a.submission->'assistance','evidenceDigest',a.evidence_digest,'files',(SELECT coalesce(jsonb_agg(f-'objectKey'),'[]')FROM jsonb_array_elements(a.submission->'files')f),'rule',(SELECT policy_snapshot->'rule'FROM public.learn_review_contexts WHERE attempt_id=p_id),'feedback',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'method',r.method,'result',r.result,'publicFeedback',r.public_feedback,'internalNote',r.internal_note,'reason',r.reason,'evidenceRefs',r.evidence_refs,'ruleReport',r.rule_report,'createdAt',r.created_at,'supersedesId',r.supersedes_id,'valid',r.id=s.head_id AND r.valid)ORDER BY r.review_seq),'[]')FROM public.learn_reviews r WHERE r.attempt_id=p_id));
END $$;
$definition$;
 END IF;
END $replay$;

CREATE OR REPLACE FUNCTION public.learn_review_receipt(a public.learn_attempts,p_result text,p_request text)RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=current_setting('learn.actor_id',true);surface text:=current_setting('learn.surface',true);r jsonb;kind text:=a.snapshot#>>'{task,kind}';BEGIN
 IF public.learn_attempt_course_mode(a.enrollment_id)<>'self_paced_online'
   OR NOT public.learn_review_context_valid(a) OR p_result='rejected'AND kind='submission'THEN RETURN NULL;END IF;
 IF kind='mentor'THEN
  IF NOT public.learn_review_assignment_valid(a.id)OR NOT EXISTS(SELECT 1 FROM public.learn_review_assignments WHERE attempt_id=a.id AND user_id=actor)OR NOT public.learn_review_context_valid(a)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  r:=jsonb_build_object('receiptId',gen_random_uuid()::text);INSERT INTO public.learn_prerequisite_receipts VALUES(r->>'receiptId',a.enrollment_id,a.task_id,public.learn_attempt_current(a)->>'graphFingerprint','mentor',p_result,a.id,a.evidence_digest,actor,statement_timestamp(),false);RETURN r->>'receiptId';
 END IF;
 PERFORM set_config('learn.surface',CASE WHEN kind='submission'THEN'learner'ELSE'reviewer'END,true);
 IF kind='submission'THEN PERFORM set_config('learn.actor_id',a.user_id,true);END IF;
 r:=public.learn_prerequisite_result(jsonb_build_object('enrollmentId',a.enrollment_id,'taskId',a.task_id,'graphFingerprint',public.learn_attempt_current(a)->>'graphFingerprint','evidenceId',a.id,'evidenceDigest',a.evidence_digest,'requestId',p_request,'result',p_result),kind);
 PERFORM set_config('learn.actor_id',actor,true);PERFORM set_config('learn.surface',surface,true);RETURN r->>'receiptId';
END $$;

CREATE OR REPLACE FUNCTION public.learn_review_insert(a public.learn_attempts,p_method text,p_result text,p_public text,p_internal text,p_reason text,p_refs jsonb,p_request text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE s public.learn_review_states;i text:=gen_random_uuid()::text;receipt text; historical boolean;BEGIN
 SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=a.id FOR UPDATE;
 historical:=p_method='mentor' AND NOT public.learn_review_context_valid(a);
 IF NOT historical THEN
 UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE evidence_id=a.id AND enrollment_id=a.enrollment_id AND NOT revoked;
 receipt:=public.learn_review_receipt(a,p_result,p_request);
 END IF;
 INSERT INTO public.learn_reviews(id,attempt_id,method,result,reviewer_id,public_feedback,internal_note,reason,evidence_refs,supersedes_id,created_at,valid,receipt_id,historical_only)VALUES(i,a.id,p_method,p_result,current_setting('learn.actor_id',true),p_public,p_internal,p_reason,jsonb_build_array(jsonb_build_object('kind','submission','digest',a.evidence_digest))||p_refs,s.head_id,public.learn_review_now(),NOT historical,receipt,historical);
 INSERT INTO public.learn_review_states VALUES(a.id,coalesce(s.revision,0)+1,i,p_result)ON CONFLICT(attempt_id)DO UPDATE SET revision=excluded.revision,head_id=excluded.head_id,current_result=excluded.current_result;
 RETURN jsonb_build_object('reviewId',i,'revision',coalesce(s.revision,0)+1,'result',p_result,'historicalOnly',historical);
END $$;


CREATE OR REPLACE FUNCTION public.learn_attempt_file(p_id text,p_file text,p_action text,p_lease text DEFAULT NULL)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;f public.learn_attempt_files;k text;BEGIN
 a:=public.learn_attempt_owner(p_id);
 PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;SELECT * INTO a FROM public.learn_attempts WHERE id=p_id FOR UPDATE;
 a:=public.learn_attempt_owner(p_id,p_action<>'read');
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

-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_queue(p_manage boolean DEFAULT false)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)IS DISTINCT FROM(CASE WHEN p_manage THEN'management'ELSE'reviewer'END)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;PERFORM public.learn_review_escalate();
 RETURN(SELECT coalesce(jsonb_agg(jsonb_build_object('attemptId',a.id,'taskId',a.task_id,'subjectId',a.subject_id,'submittedAt',q.created_at,'dueAt',q.first_due_at,'state',CASE WHEN NOT public.learn_review_assignment_valid(a.id)THEN'unassigned'WHEN q.initial_feedback_at IS NOT NULL THEN'answered'WHEN q.escalated_at IS NOT NULL THEN'escalated'ELSE'waiting'END,'revision',coalesce(s.revision,0),'assignmentRevision',q.revision,'mentorId',q.user_id,'supervisorId',q.recipient_id,'escalatedAt',q.escalated_at,'initialFeedbackAt',q.initial_feedback_at)ORDER BY q.first_due_at,a.id),'[]')FROM public.learn_review_assignments q JOIN public.learn_attempts a ON a.id=q.attempt_id JOIN public.learn_goals g ON g.id=a.goal_id AND NOT g.deleted JOIN public.learn_accounts u ON u.user_id=a.user_id AND u.active LEFT JOIN public.learn_review_states s ON s.attempt_id=a.id WHERE a.state='submitted'AND CASE WHEN p_manage THEN(public.learn_review_manage(a.subject_id)OR(q.recipient_id=current_setting('learn.actor_id',true)))ELSE(q.user_id=current_setting('learn.actor_id',true)AND public.learn_review_assignment_valid(a.id)AND public.learn_review_history_allowed(a))END);
END $$;
$definition$;
 END IF;
END $replay$;

CREATE OR REPLACE FUNCTION public.learn_review_owner_status(p_id text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;q public.learn_review_assignments;s public.learn_review_states;r public.learn_reviews;BEGIN
 a:=public.learn_attempt_owner(p_id);PERFORM public.learn_review_escalate();SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=p_id;SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=p_id;SELECT * INTO r FROM public.learn_reviews WHERE id=s.head_id;
 RETURN jsonb_build_object('attemptId',p_id,'revision',coalesce(s.revision,0),'headId',s.head_id,'requiredKind',CASE WHEN q.attempt_id IS NOT NULL AND a.enrollment_id IS NULL THEN'mentor'ELSE a.snapshot#>>'{task,kind}'END,'currentResult',CASE WHEN r.valid AND(r.method='submission'OR public.learn_review_context_valid(a))AND(r.method<>'mentor'OR public.learn_review_assignment_valid(p_id))AND(r.receipt_id IS NULL OR EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE id=r.receipt_id AND NOT revoked))THEN s.current_result WHEN r.id IS NULL AND a.state='submitted'AND a.snapshot#>>'{task,kind}'='submission'AND(a.enrollment_id IS NULL OR EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE evidence_id=a.id AND evidence_digest=a.evidence_digest AND NOT revoked))THEN'submitted'ELSE NULL END,'queue',CASE WHEN q.attempt_id IS NULL THEN NULL ELSE jsonb_build_object('state',CASE WHEN NOT public.learn_review_assignment_valid(p_id)THEN'unassigned'WHEN q.initial_feedback_at IS NOT NULL THEN'answered'WHEN q.escalated_at IS NOT NULL THEN'escalated'ELSE'waiting'END,'submittedAt',q.created_at,'dueAt',q.first_due_at,'calendarTitle',q.calendar->>'title','timezone',q.calendar->>'timezone','workingDays',2,'escalatedAt',q.escalated_at,'initialFeedbackAt',q.initial_feedback_at,'assignmentRevision',q.revision)END,'rule',CASE WHEN NOT(public.learn_attempt_read_v1(p_id)->>'snapshotRestricted')::boolean THEN(SELECT policy_snapshot->'rule'FROM public.learn_review_contexts WHERE attempt_id=p_id)ELSE NULL END,'feedback',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'method',x.method,'result',x.result,'publicFeedback',x.public_feedback,'reason',x.reason,'evidenceRefs',x.evidence_refs,'ruleReport',x.rule_report,'historicalOnly',x.historical_only,'createdAt',x.created_at,'supersedesId',x.supersedes_id,'valid',x.id=s.head_id AND x.valid AND(x.method<>'mentor'OR public.learn_review_assignment_valid(p_id))AND(x.receipt_id IS NULL OR EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE id=x.receipt_id AND NOT revoked)))ORDER BY x.review_seq),'[]')FROM public.learn_reviews x WHERE x.attempt_id=p_id),'services',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.config->>'title','timezone',p.config#>>'{calendar,timezone}','calendarTitle',p.config#>>'{calendar,title}','workingDays',2)),'[]')FROM public.learn_review_policies p WHERE p.subject_id IS NULL AND p.config->>'enabled'='true'AND p.config->>'mentorId'<>a.user_id AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p.config->>'mentorId'AND active)AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p.config->>'supervisorId'AND active)));
END $$;

CREATE OR REPLACE FUNCTION public.learn_prerequisite_satisfied(p_enrollment text,p_task text,p_seen text[])RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE e public.learn_enrollments;g public.learn_prerequisite_graphs;BEGIN
 SELECT * INTO e FROM public.learn_enrollments WHERE id=p_enrollment AND active AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp()AND mode='self_paced_online';IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=e.offering_id AND subject_id=e.subject_id;
 IF NOT FOUND OR g.state<>'validated' OR g.source_digest IS DISTINCT FROM public.learn_prerequisite_source(e.subject_id)->>'digest' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g.graph->'tasks')t WHERE t->>'id'=p_task)THEN RETURN false;END IF;
 RETURN NOT EXISTS(WITH RECURSIVE closure(id)AS(SELECT p_task UNION SELECT d FROM closure c JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t ON t->>'id'=c.id CROSS JOIN LATERAL jsonb_array_elements_text(t->'requires')d)
 SELECT 1 FROM closure c JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t ON t->>'id'=c.id WHERE NOT EXISTS(
 SELECT 1 FROM public.learn_prerequisite_receipts r JOIN public.learn_accounts a ON a.user_id=r.issuer_id AND a.active WHERE r.enrollment_id=e.id AND r.task_id=c.id AND r.graph_fingerprint=g.fingerprint AND r.kind=t->>'kind' AND r.result=CASE t->>'kind'WHEN'submission'THEN'submitted'WHEN'rule'THEN'passed'ELSE'mentor_confirmed'END AND NOT r.revoked
 AND NOT EXISTS (
   SELECT 1 FROM public.learn_review_contexts frozen
   LEFT JOIN public.learn_review_policies current_policy ON current_policy.id=frozen.policy_id
   WHERE frozen.attempt_id=r.evidence_id AND r.kind='rule'
     AND frozen.policy_snapshot->'rule' IS DISTINCT FROM current_policy.config->'rule'
 )
 AND(EXISTS(SELECT 1 FROM public.learn_reviews rv JOIN public.learn_attempts evidence ON evidence.id=rv.attempt_id JOIN public.learn_goals goal ON goal.id=evidence.goal_id AND NOT goal.deleted JOIN public.learn_accounts owner ON owner.user_id=evidence.user_id AND owner.active WHERE rv.receipt_id=r.id AND rv.valid AND evidence.state='submitted'AND evidence.evidence_digest=r.evidence_digest AND evidence.enrollment_id=r.enrollment_id AND evidence.task_id=r.task_id)OR(r.kind='submission'AND EXISTS(SELECT 1 FROM public.learn_attempts evidence JOIN public.learn_goals goal ON goal.id=evidence.goal_id AND NOT goal.deleted JOIN public.learn_accounts owner ON owner.user_id=evidence.user_id AND owner.active WHERE evidence.id=r.evidence_id AND evidence.evidence_digest=r.evidence_digest AND evidence.state='submitted'AND evidence.enrollment_id=r.enrollment_id AND evidence.task_id=r.task_id))OR(current_setting('learn.runtime_mode',true)IS DISTINCT FROM'real'AND EXISTS(SELECT 1 FROM public.learn_runtime_boundary WHERE id AND allow_local_controlled)AND NOT EXISTS(SELECT 1 FROM public.learn_attempts evidence WHERE evidence.id=r.evidence_id)))AND(NOT EXISTS(SELECT 1 FROM public.learn_reviews rv WHERE rv.receipt_id=r.id AND rv.method='mentor')OR EXISTS(SELECT 1 FROM public.learn_reviews rv JOIN public.learn_review_assignments q ON q.attempt_id=rv.attempt_id WHERE rv.receipt_id=r.id AND rv.method='mentor'AND rv.valid AND q.user_id=rv.reviewer_id AND public.learn_review_assignment_valid(rv.attempt_id)))AND(r.kind<>'mentor'OR EXISTS(SELECT 1 FROM public.learn_reviews rv WHERE rv.receipt_id=r.id AND rv.valid AND rv.method='mentor'AND public.learn_review_assignment_valid(rv.attempt_id))OR(NOT EXISTS(SELECT 1 FROM public.learn_reviews rv WHERE rv.receipt_id=r.id)AND EXISTS(SELECT 1 FROM public.learn_prerequisite_mentors m WHERE m.enrollment_id=e.id AND m.task_id=c.id AND m.user_id=r.issuer_id AND NOT m.revoked AND m.expires_at>statement_timestamp())))));
END $$;

-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_attempt_index(p_before text DEFAULT NULL)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'learner'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('attempts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'goalId',a.goal_id,'taskId',a.task_id,'state',a.state,'mode',public.learn_attempt_course_mode(a.enrollment_id),'createdAt',a.created_at)ORDER BY a.id DESC),'[]')FROM(SELECT x.* FROM public.learn_attempts x JOIN public.learn_goals g ON g.id=x.goal_id WHERE x.user_id=current_setting('learn.actor_id',true)AND NOT g.deleted AND(p_before IS NULL OR x.id<p_before)ORDER BY x.id DESC LIMIT 50)a));
END $$;
$definition$;
 END IF;
END $replay$;

REVOKE ALL ON FUNCTION public.learn_offline_attempt_snapshot(text,text,text,text),
 public.learn_attempt_conditions(jsonb),public.learn_attempt_current(public.learn_attempts),
 public.learn_attempt_held(public.learn_attempts,jsonb),public.learn_attempt_course_mode(text),
 public.learn_attempt_transition(public.learn_attempts,jsonb),
 public.learn_attempt_target_fingerprint(public.learn_attempts,jsonb),
 public.learn_attempt_target_policy(public.learn_attempts),
 public.learn_review_history_allowed(public.learn_attempts) FROM PUBLIC;
COMMIT;
