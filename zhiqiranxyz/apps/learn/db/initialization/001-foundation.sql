-- Explicit empty-database initialization. Never run from Web startup or Push.
-- No migration-history table, CREATE IF NOT EXISTS, credentials, demo seed or tool_* ownership.
BEGIN;
CREATE TABLE public.learn_subjects (
 id text PRIMARY KEY, title text NOT NULL, current_digest text NOT NULL
);
CREATE TABLE public.learn_offerings (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 mode text NOT NULL CHECK(mode IN ('self_paced_online','offline_cohort')),
 UNIQUE(id,subject_id,mode), UNIQUE(id,subject_id)
);
CREATE TABLE public.learn_accounts (
 user_id text PRIMARY KEY, active boolean NOT NULL DEFAULT true
);
CREATE FUNCTION public.learn_assert_actor() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true) AND NOT active) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
END $$;
REVOKE ALL ON FUNCTION public.learn_assert_actor() FROM PUBLIC;
CREATE TABLE public.learn_classes (
 id text PRIMARY KEY, subject_id text NOT NULL, offering_id text NOT NULL,
 offering_mode text NOT NULL DEFAULT 'offline_cohort' CHECK(offering_mode='offline_cohort'),
 state text NOT NULL DEFAULT 'active' CHECK(state IN ('active','archived')),
 alumni_access_enabled boolean NOT NULL DEFAULT false, access_until timestamptz NOT NULL,
 FOREIGN KEY(offering_id,subject_id,offering_mode) REFERENCES public.learn_offerings(id,subject_id,mode),
 UNIQUE(id,subject_id,offering_id)
);
CREATE TABLE public.learn_memberships (
 class_id text NOT NULL REFERENCES public.learn_classes(id), user_id text NOT NULL REFERENCES public.learn_accounts(user_id),
 active boolean NOT NULL DEFAULT true, access_until timestamptz NOT NULL, PRIMARY KEY(class_id,user_id)
);
CREATE TABLE public.learn_enrollments (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES public.learn_accounts(user_id), subject_id text NOT NULL,
 offering_id text NOT NULL, mode text NOT NULL, class_id text, active boolean NOT NULL DEFAULT true,
 valid_from timestamptz NOT NULL DEFAULT now(), valid_until timestamptz NOT NULL,
 CHECK(valid_until>valid_from),
 CHECK((mode='self_paced_online' AND class_id IS NULL) OR (mode='offline_cohort' AND class_id IS NOT NULL)),
 FOREIGN KEY(offering_id,subject_id,mode) REFERENCES public.learn_offerings(id,subject_id,mode),
 FOREIGN KEY(class_id,subject_id,offering_id) REFERENCES public.learn_classes(id,subject_id,offering_id),
 FOREIGN KEY(class_id,user_id) REFERENCES public.learn_memberships(class_id,user_id),
 UNIQUE(id,user_id)
);
CREATE UNIQUE INDEX learn_self_enrollment_active ON public.learn_enrollments(user_id,offering_id) WHERE active AND class_id IS NULL;
CREATE TABLE public.learn_subject_grants (
 user_id text NOT NULL REFERENCES public.learn_accounts(user_id), subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 surface text NOT NULL CHECK(surface IN ('teacher','management','learner')),
 capability text NOT NULL CHECK(capability IN ('read','preview','trial_access')),
 revoked boolean NOT NULL DEFAULT false, expires_at timestamptz NOT NULL,
 PRIMARY KEY(user_id,subject_id,surface,capability)
);
CREATE TABLE public.learn_lessons (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id), UNIQUE(id,subject_id)
);
CREATE TABLE public.learn_sessions (
 id text PRIMARY KEY, class_id text NOT NULL REFERENCES public.learn_classes(id), subject_id text NOT NULL, offering_id text NOT NULL,
 lesson_id text NOT NULL, opened boolean NOT NULL DEFAULT false,
 FOREIGN KEY(class_id,subject_id,offering_id) REFERENCES public.learn_classes(id,subject_id,offering_id),
 FOREIGN KEY(lesson_id,subject_id) REFERENCES public.learn_lessons(id,subject_id)
);
CREATE TABLE public.learn_nodes (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id), parent_id text,
 hidden boolean NOT NULL DEFAULT true, UNIQUE(id,subject_id), CHECK(parent_id IS DISTINCT FROM id),
 FOREIGN KEY(parent_id,subject_id) REFERENCES public.learn_nodes(id,subject_id)
);
CREATE TABLE public.learn_content_items (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 classification text NOT NULL CHECK(classification IN ('learner','teacher')),
 body text NOT NULL, body_digest text NOT NULL,
 site_state text NOT NULL DEFAULT 'draft' CHECK(site_state IN ('draft','trial','published','withdrawn')),
 deleted boolean NOT NULL DEFAULT false, UNIQUE(id,subject_id)
);
CREATE TABLE public.learn_storage_objects (
 object_key text PRIMARY KEY, owner_scope text NOT NULL CHECK(owner_scope IN ('course','personal')),
 owner_id text NOT NULL, sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 size bigint NOT NULL CHECK(size>=0), state text NOT NULL CHECK(state IN ('ready','deleted','deleting'))
);
-- Replaced by 011 with explicit cross-subject sharing and retained source classification.
CREATE FUNCTION public.learn_course_object_owned(p_key text,p_subject text,p_class text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=p_key AND owner_scope='course' AND owner_id=p_subject AND state='ready')
$$;
REVOKE ALL ON FUNCTION public.learn_course_object_owned(text,text,text) FROM PUBLIC;
CREATE TABLE public.learn_assets (
 id text PRIMARY KEY, subject_id text REFERENCES public.learn_subjects(id), user_id text REFERENCES public.learn_accounts(user_id),
 object_key text NOT NULL REFERENCES public.learn_storage_objects(object_key), current_sha256 text NOT NULL,
 mime text NOT NULL, preview_ready boolean NOT NULL DEFAULT false, play_ready boolean NOT NULL DEFAULT false, classification text NOT NULL CHECK(classification IN ('learner','teacher','personal')),
 CHECK((classification='personal' AND user_id IS NOT NULL AND subject_id IS NULL) OR (classification<>'personal' AND subject_id IS NOT NULL AND user_id IS NULL)),
 UNIQUE(id,subject_id)
);
CREATE TABLE public.learn_artifact_dependencies (
 output_asset_id text NOT NULL REFERENCES public.learn_assets(id), source_kind text NOT NULL CHECK(source_kind IN ('content','goal','object')),
 source_id text NOT NULL, source_digest text NOT NULL, PRIMARY KEY(output_asset_id,source_kind,source_id,source_digest)
);
CREATE TABLE public.learn_access_bindings (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id),
 site_state text NOT NULL DEFAULT 'draft' CHECK(site_state IN ('draft','published','withdrawn')),
 content_id text, asset_id text, node_id text NOT NULL, lesson_id text NOT NULL,
 access_scope text NOT NULL CHECK(access_scope IN ('learner_delivery','course_role')),
 offering_id text, delivery_mode text, audience text NOT NULL CHECK(audience IN ('learner','teacher','management')),
 purpose text NOT NULL CHECK(purpose IN ('read','play','preview','download')),
 release_mode text NOT NULL CHECK(release_mode IN ('inherit_lesson','manual_stage','self_paced_prerequisite','course_role')),
 personal_condition jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(personal_condition)='array'),
 condition_digest text NOT NULL, release_nonce text NOT NULL, stage_key text,
 CHECK((content_id IS NOT NULL)::int+(asset_id IS NOT NULL)::int=1),
 CHECK((access_scope='course_role' AND offering_id IS NULL AND delivery_mode IS NULL AND audience<>'learner' AND release_mode='course_role') OR
       (access_scope='learner_delivery' AND offering_id IS NOT NULL AND delivery_mode IS NOT NULL AND audience='learner' AND release_mode<>'course_role')),
 CHECK((delivery_mode='self_paced_online' AND release_mode='self_paced_prerequisite') OR
       (delivery_mode='offline_cohort' AND release_mode IN ('inherit_lesson','manual_stage') AND personal_condition='[]') OR access_scope='course_role'),
 FOREIGN KEY(offering_id,subject_id,delivery_mode) REFERENCES public.learn_offerings(id,subject_id,mode),
 FOREIGN KEY(content_id,subject_id) REFERENCES public.learn_content_items(id,subject_id),
 FOREIGN KEY(asset_id,subject_id) REFERENCES public.learn_assets(id,subject_id),
 FOREIGN KEY(node_id,subject_id) REFERENCES public.learn_nodes(id,subject_id),
 FOREIGN KEY(lesson_id,subject_id) REFERENCES public.learn_lessons(id,subject_id)
);
CREATE TABLE public.learn_download_targets (
 id text PRIMARY KEY, binding_id text NOT NULL UNIQUE REFERENCES public.learn_access_bindings(id),
 asset_id text NOT NULL REFERENCES public.learn_assets(id), file_sha256 text NOT NULL,
 condition_digest text NOT NULL, approval_nonce text NOT NULL, active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.learn_download_approvals (
 target_id text NOT NULL REFERENCES public.learn_download_targets(id), approval_nonce text NOT NULL,
 approved boolean NOT NULL DEFAULT false, PRIMARY KEY(target_id,approval_nonce)
);
CREATE TABLE public.learn_releases (
 session_id text NOT NULL REFERENCES public.learn_sessions(id), binding_id text NOT NULL REFERENCES public.learn_access_bindings(id),
 release_nonce text NOT NULL, active boolean NOT NULL DEFAULT true, PRIMARY KEY(session_id,binding_id,release_nonce)
);
CREATE TABLE public.learn_task_templates (
 id text PRIMARY KEY, subject_id text NOT NULL REFERENCES public.learn_subjects(id), offering_id text NOT NULL,
 FOREIGN KEY(offering_id,subject_id) REFERENCES public.learn_offerings(id,subject_id), UNIQUE(id,offering_id)
);
CREATE TABLE public.learn_task_outcomes (
 enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id), task_id text NOT NULL REFERENCES public.learn_task_templates(id),
 outcome text NOT NULL CHECK(outcome IN ('submitted','passed','mentor_confirmed')), PRIMARY KEY(enrollment_id,task_id)
);
CREATE TABLE public.learn_goals (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES public.learn_accounts(user_id), enrollment_id text,
 objective text NOT NULL, revision bigint NOT NULL DEFAULT 1 CHECK(revision>0), deleted boolean NOT NULL DEFAULT false,
 FOREIGN KEY(enrollment_id,user_id) REFERENCES public.learn_enrollments(id,user_id)
);
CREATE TABLE public.learn_jobs (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES public.learn_accounts(user_id), surface text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('preview','export')), idempotency_key text NOT NULL, request_digest text NOT NULL,
 input jsonb NOT NULL, source_digest text NOT NULL, delegate_expires_at timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','succeeded','canceled','failed')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3), generation bigint NOT NULL DEFAULT 0,
 worker text, lease_until timestamptz, output_ref text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,kind,idempotency_key), CHECK(jsonb_typeof(input)='object')
);
CREATE INDEX learn_jobs_claim ON public.learn_jobs(state,lease_until,created_at) WHERE state IN ('queued','running');
CREATE TABLE public.learn_audit_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_user_id text NOT NULL, action text NOT NULL,
 target_id text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION public.learn_resolve_access(p_kind text,p_id text,p_action text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); surf text:=current_setting('learn.surface',true);
 subject text; classification text; digest text; body text; obj public.learn_storage_objects; asset public.learn_assets;
 item public.learn_content_items; goal public.learn_goals; b public.learn_access_bindings; e public.learn_enrollments;
 s public.learn_sessions; allowed boolean:=false; ctxkind text:=p_context->>'kind';
BEGIN
 IF actor IS NULL OR actor='' OR surf IS NULL OR surf NOT IN ('learner','teacher','management','projection') OR
    NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN
  RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_context) IS DISTINCT FROM 'object' OR p_kind IS NULL OR p_id IS NULL OR p_action IS NULL OR p_action NOT IN ('read','play','preview','download','export') THEN
  RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(p_context) v WHERE jsonb_typeof(v.value)<>'string') OR
    EXISTS(SELECT 1 FROM jsonb_object_keys(p_context) k WHERE k NOT IN ('kind','enrollmentId','classId','teachingSessionId','goalId','toolRunId','bindingId')) OR
    (ctxkind='personal' AND (p_context?'enrollmentId' OR p_context?'classId' OR p_context?'teachingSessionId' OR p_context?'toolRunId')) OR
    (ctxkind='self_paced' AND (p_context?'goalId' OR p_context?'toolRunId')) OR
    (ctxkind='cohort' AND (p_context?'goalId' OR p_context?'toolRunId')) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF p_kind='goal' THEN
  SELECT * INTO goal FROM public.learn_goals WHERE id=p_id AND user_id=actor AND NOT deleted;
  IF NOT FOUND OR surf<>'learner' OR ctxkind IS DISTINCT FROM 'personal' OR (p_context?'goalId' AND (p_context->>'goalId') IS DISTINCT FROM p_id) OR p_action NOT IN ('read','export') THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('kind','goal','id',goal.id,'body',goal.objective,'digest',goal.revision::text);
 ELSIF p_kind='content' THEN
  SELECT * INTO item FROM public.learn_content_items WHERE id=p_id AND NOT deleted;
  IF NOT FOUND OR item.site_state NOT IN ('published','trial') THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  subject:=item.subject_id; classification:=item.classification; body:=item.body; digest:=item.body_digest;
  IF item.site_state='trial' AND NOT EXISTS(SELECT 1 FROM public.learn_subject_grants g WHERE g.user_id=actor AND g.subject_id=subject AND g.surface=CASE WHEN surf='projection' THEN 'teacher' ELSE surf END AND g.capability='trial_access' AND NOT g.revoked AND g.expires_at>statement_timestamp()) THEN
   RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 ELSIF p_kind='object' THEN
  SELECT * INTO asset FROM public.learn_assets WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT * INTO obj FROM public.learn_storage_objects WHERE object_key=asset.object_key AND state='ready' AND sha256=asset.current_sha256;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  subject:=asset.subject_id;classification:=asset.classification;digest:=asset.current_sha256;
  IF classification='personal' THEN
   IF surf<>'learner' OR asset.user_id<>actor OR obj.owner_scope<>'personal' OR obj.owner_id<>actor OR ctxkind IS DISTINCT FROM 'personal' OR p_action NOT IN ('read','download','export') OR
      (p_context?'goalId' AND NOT EXISTS(SELECT 1 FROM public.learn_goals g WHERE g.id=p_context->>'goalId' AND g.user_id=actor AND NOT g.deleted)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
   RETURN jsonb_build_object('kind','object','id',p_id,'digest',digest,'sha256',digest,'objectKey',obj.object_key,'mime',asset.mime);
  END IF;
  IF NOT public.learn_course_object_owned(obj.object_key,subject,classification) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  IF p_action NOT IN ('download','preview','play') OR (p_action='preview' AND (NOT asset.preview_ready OR asset.mime NOT IN ('image/png','image/jpeg','text/html'))) OR (p_action='play' AND NOT asset.play_ready) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 ELSE RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;

 IF (classification='teacher' AND surf IN('learner','projection')) OR p_action='export' THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 FOR b IN SELECT * FROM public.learn_access_bindings WHERE subject_id=subject AND site_state='published' AND
    ((p_kind='content' AND content_id=p_id) OR (p_kind='object' AND asset_id=p_id)) AND purpose=p_action AND (NOT p_context?'bindingId' OR id=p_context->>'bindingId')
 LOOP
  -- A legal visible path is required. Cyclic/broken directories fail closed.
  IF NOT EXISTS(WITH RECURSIVE path AS (
    SELECT n.*,ARRAY[n.id] AS seen,false AS cycle FROM public.learn_nodes n WHERE n.id=b.node_id
    UNION ALL SELECT n.*,p.seen||n.id,n.id=ANY(p.seen) FROM public.learn_nodes n JOIN path p ON p.parent_id=n.id WHERE NOT p.cycle
   ) SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle) AND bool_or(parent_id IS NULL)) THEN CONTINUE; END IF;
  allowed:=false;
  IF surf='projection' THEN
   allowed:=b.access_scope='learner_delivery' AND b.audience='learner' AND b.delivery_mode='offline_cohort' AND ctxkind='cohort' AND
    EXISTS(SELECT 1 FROM public.learn_sessions s0 JOIN public.learn_classes c ON c.id=s0.class_id WHERE s0.id=p_context->>'teachingSessionId' AND s0.class_id=p_context->>'classId' AND s0.subject_id=subject AND s0.lesson_id=b.lesson_id AND s0.offering_id=b.offering_id AND s0.opened AND public.learn_class_teacher_allowed(c.id,actor)) AND public.learn_delivery_binding_allowed(b.id,p_context);
  ELSIF surf IN ('teacher','management') THEN
   -- Management preview never confers teaching download; no learner enrollment required.
   allowed:=b.access_scope='course_role' AND b.audience=surf AND
    ((surf='teacher' AND p_action IN ('read','download','play')) OR (surf='management' AND p_action='preview')) AND
    EXISTS(SELECT 1 FROM public.learn_subject_grants g WHERE g.user_id=actor AND g.subject_id=subject AND g.surface=surf AND g.capability=CASE WHEN p_action='preview' THEN 'preview' ELSE 'read' END AND NOT g.revoked AND g.expires_at>statement_timestamp());
  ELSIF surf='learner' AND b.access_scope='learner_delivery' AND b.audience='learner' THEN
   SELECT * INTO e FROM public.learn_enrollments WHERE id=p_context->>'enrollmentId' AND user_id=actor AND subject_id=subject AND offering_id=b.offering_id AND mode=b.delivery_mode AND active AND valid_from<=statement_timestamp() AND valid_until>statement_timestamp();
   IF NOT FOUND THEN CONTINUE; END IF;
   IF ctxkind='self_paced' AND e.mode='self_paced_online' AND NOT(p_context?'classId') AND NOT(p_context?'teachingSessionId') THEN
    allowed:=NOT EXISTS(SELECT 1 FROM jsonb_array_elements(b.personal_condition) c WHERE
      jsonb_typeof(c)<>'object' OR NOT(c?'taskId' AND c?'outcome') OR EXISTS(SELECT 1 FROM jsonb_object_keys(c) k WHERE k NOT IN ('taskId','outcome')) OR (c->>'outcome') NOT IN ('submitted','passed','mentor_confirmed') OR
      NOT EXISTS(SELECT 1 FROM public.learn_task_templates t JOIN public.learn_task_outcomes o ON o.task_id=t.id AND o.enrollment_id=e.id WHERE t.id=c->>'taskId' AND t.subject_id=subject AND t.offering_id=e.offering_id AND o.outcome=c->>'outcome'));
   ELSIF ctxkind='cohort' AND e.mode='offline_cohort' AND e.class_id=p_context->>'classId' THEN
    SELECT s0.* INTO s FROM public.learn_sessions s0 JOIN public.learn_classes c ON c.id=s0.class_id JOIN public.learn_memberships m ON m.class_id=c.id AND m.user_id=actor
     WHERE s0.id=p_context->>'teachingSessionId' AND s0.class_id=e.class_id AND s0.lesson_id=b.lesson_id AND s0.opened AND m.active AND m.access_until>statement_timestamp() AND c.access_until>statement_timestamp() AND (c.state='active' OR c.alumni_access_enabled);
    allowed:=FOUND AND public.learn_delivery_binding_allowed(b.id,p_context);
   END IF;
  END IF;
  IF allowed AND p_action='download' THEN
   allowed:=p_kind='object' AND EXISTS(SELECT 1 FROM public.learn_download_targets t JOIN public.learn_download_approvals a ON a.target_id=t.id AND a.approval_nonce=t.approval_nonce AND a.approved WHERE t.binding_id=b.id AND t.asset_id=p_id AND t.active AND t.file_sha256=digest AND t.condition_digest=b.condition_digest AND public.learn_file_approval_current(t.id));
  END IF;
  IF allowed THEN
   IF p_kind='content' THEN RETURN jsonb_build_object('kind','content','id',p_id,'body',body,'digest',digest); END IF;
   RETURN jsonb_build_object('kind','object','id',p_id,'objectKey',obj.object_key,'sha256',digest,'digest',digest,'mime',asset.mime);
  END IF;
 END LOOP;
 RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
END $$;

CREATE FUNCTION public.learn_enqueue_job(p_id text,p_kind text,p_key text,p_input jsonb,p_seconds integer,p_session_expiry timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true); surf text:=current_setting('learn.surface',true);
 result jsonb; digest text; old public.learn_jobs;
BEGIN
 IF p_kind IS NULL OR p_seconds IS NULL OR p_key IS NULL OR p_session_expiry IS NULL OR p_kind NOT IN ('preview','export') OR p_seconds NOT BETWEEN 1 AND 900 OR length(p_key) NOT BETWEEN 1 AND 128 OR
    (p_input->>'action') IS DISTINCT FROM (CASE WHEN p_kind='preview' THEN 'preview' ELSE 'export' END) OR
    EXISTS(SELECT 1 FROM jsonb_object_keys(p_input) k WHERE k NOT IN ('kind','resourceId','action','context')) OR p_session_expiry<=statement_timestamp() THEN
  RAISE EXCEPTION 'INVALID_JOB' USING ERRCODE='22023'; END IF;
 result:=public.learn_resolve_access(p_input->>'kind',p_input->>'resourceId',p_input->>'action',coalesce(p_input->'context','{}'));
 digest:=encode(sha256(convert_to(p_input::text||(result->>'digest'),'UTF8')),'hex');
 INSERT INTO public.learn_jobs(id,user_id,surface,kind,idempotency_key,request_digest,input,source_digest,delegate_expires_at)
 VALUES(p_id,actor,surf,p_kind,p_key,digest,p_input,result->>'digest',least(statement_timestamp()+make_interval(secs=>p_seconds),p_session_expiry))
 ON CONFLICT(user_id,kind,idempotency_key) DO NOTHING;
 SELECT * INTO old FROM public.learn_jobs WHERE user_id=actor AND kind=p_kind AND idempotency_key=p_key FOR UPDATE;
 IF old.request_digest<>digest THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505'; END IF;
 RETURN jsonb_build_object('id',old.id,'state',old.state);
END $$;

CREATE FUNCTION public.learn_check_job(p_job public.learn_jobs) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF p_job.delegate_expires_at<=statement_timestamp() THEN RETURN false; END IF;
 PERFORM set_config('learn.actor_id',p_job.user_id,true),set_config('learn.surface',p_job.surface,true);
 result:=public.learn_resolve_access(p_job.input->>'kind',p_job.input->>'resourceId',p_job.input->>'action',coalesce(p_job.input->'context','{}'));
 RETURN (result->>'digest')=p_job.source_digest;
EXCEPTION WHEN insufficient_privilege THEN RETURN false;
END $$;

CREATE FUNCTION public.learn_claim_job(p_worker text,p_seconds integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_jobs;
BEGIN
 IF p_worker IS NULL OR p_seconds IS NULL OR p_worker !~ '^[a-zA-Z0-9._-]{1,64}$' OR p_seconds NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'INVALID_LEASE' USING ERRCODE='22023'; END IF;
 FOR j IN SELECT * FROM public.learn_jobs WHERE state='queued' OR (state='running' AND lease_until<=statement_timestamp()) ORDER BY created_at,id FOR UPDATE SKIP LOCKED LOOP
  IF j.attempts>=3 THEN UPDATE public.learn_jobs SET state='failed',lease_until=NULL WHERE id=j.id; CONTINUE; END IF;
  IF NOT public.learn_check_job(j) THEN
   UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE id=j.id; CONTINUE;
  END IF;
  UPDATE public.learn_jobs SET state='running',worker=p_worker,attempts=attempts+1,generation=generation+1,lease_until=statement_timestamp()+make_interval(secs=>p_seconds) WHERE id=j.id RETURNING * INTO j;
  RETURN jsonb_build_object('id',j.id,'worker',j.worker,'generation',j.generation,'kind',j.kind,'state',j.state);
 END LOOP;
 RETURN NULL;
END $$;

CREATE FUNCTION public.learn_complete_job(p_id text,p_worker text,p_generation bigint,p_output text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_jobs;
BEGIN
 SELECT * INTO j FROM public.learn_jobs WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.state<>'running' OR j.worker IS DISTINCT FROM p_worker OR j.generation IS DISTINCT FROM p_generation OR j.lease_until<=statement_timestamp() THEN
  RAISE EXCEPTION 'STALE_LEASE' USING ERRCODE='23505'; END IF;
 IF NOT public.learn_check_job(j) THEN
  UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE id=j.id;
  RETURN jsonb_build_object('state','canceled');
 END IF;
 IF p_output !~ '^[a-zA-Z0-9._-]{1,128}$' OR NOT EXISTS(
  SELECT 1 FROM public.learn_assets a JOIN public.learn_storage_objects o ON o.object_key=a.object_key AND o.sha256=a.current_sha256 AND o.state='ready'
   JOIN public.learn_artifact_dependencies d ON d.output_asset_id=a.id AND d.source_kind=j.input->>'kind' AND d.source_id=j.input->>'resourceId' AND d.source_digest=j.source_digest
  WHERE a.id=p_output AND ((j.kind='export' AND a.classification='personal' AND a.user_id=j.user_id AND o.owner_scope='personal' AND o.owner_id=j.user_id) OR
   (j.kind='preview' AND a.preview_ready AND a.mime IN ('image/png','image/jpeg','text/html') AND public.learn_course_object_owned(o.object_key,a.subject_id,a.classification) AND a.subject_id=CASE WHEN j.input->>'kind'='content' THEN
    (SELECT c.subject_id FROM public.learn_content_items c WHERE c.id=j.input->>'resourceId') ELSE (SELECT a0.subject_id FROM public.learn_assets a0 WHERE a0.id=j.input->>'resourceId') END)))
 THEN RAISE EXCEPTION 'OUTPUT_NOT_READY' USING ERRCODE='23505'; END IF;
 UPDATE public.learn_jobs SET state='succeeded',output_ref=p_output,lease_until=NULL WHERE id=j.id;
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(j.user_id,'job.succeeded',j.id);
 RETURN jsonb_build_object('state','succeeded');
END $$;

-- An internal worker can read only the exact still-authorized source under its
-- live lease. No cookie, arbitrary key or user-selected identity is accepted.
CREATE FUNCTION public.learn_read_job_input(p_id text,p_worker text,p_generation bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j public.learn_jobs;
BEGIN
 SELECT * INTO j FROM public.learn_jobs WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR j.state<>'running' OR j.worker IS DISTINCT FROM p_worker OR j.generation IS DISTINCT FROM p_generation OR j.lease_until<=statement_timestamp() OR NOT public.learn_check_job(j) THEN
  RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN public.learn_resolve_access(j.input->>'kind',j.input->>'resourceId',j.input->>'action',coalesce(j.input->'context','{}'));
END $$;

CREATE FUNCTION public.learn_cancel_job(p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learn_jobs WHERE id=p_id AND user_id=current_setting('learn.actor_id',true)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE id=p_id AND state IN ('queued','running');
END $$;

-- Runtime has no direct table/RPC grant. Admin explicitly grants approved functions
-- to independently provisioned Web/Worker roles using permissions.sql, never PUBLIC.
DO $$ DECLARE name text; BEGIN
 FOR name IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'learn\_%' ESCAPE '\' LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',name);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',name);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.learn_resolve_access(text,text,text,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_enqueue_job(text,text,text,jsonb,integer,timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_check_job(public.learn_jobs) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_claim_job(text,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_complete_job(text,text,bigint,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_read_job_input(text,text,bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_cancel_job(text) FROM PUBLIC;
COMMIT;
