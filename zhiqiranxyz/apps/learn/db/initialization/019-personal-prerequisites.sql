-- Explicit additive migration. No production bootstrap or result seeding.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_prerequisite_graphs(subject_id text NOT NULL REFERENCES public.learn_subjects(id),offering_id text PRIMARY KEY REFERENCES public.learn_offerings(id),revision bigint NOT NULL,graph jsonb NOT NULL,source_digest text NOT NULL,fingerprint text NOT NULL,state text NOT NULL CHECK(state IN('validated','held')));
CREATE TABLE IF NOT EXISTS public.learn_prerequisite_commands(actor_id text NOT NULL,request_id text NOT NULL,digest text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id));
CREATE TABLE IF NOT EXISTS public.learn_prerequisite_receipts(id text PRIMARY KEY,enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id),task_id text NOT NULL,graph_fingerprint text NOT NULL,kind text NOT NULL CHECK(kind IN('submission','rule','mentor')),result text NOT NULL CHECK(result IN('submitted','passed','failed','mentor_confirmed','rejected')),evidence_id text NOT NULL,evidence_digest text NOT NULL CHECK(evidence_digest~'^[a-f0-9]{64}$'),issuer_id text NOT NULL REFERENCES public.learn_accounts(user_id),created_at timestamptz NOT NULL DEFAULT statement_timestamp(),revoked boolean NOT NULL DEFAULT false,UNIQUE(enrollment_id,task_id,graph_fingerprint,evidence_id));
CREATE TABLE IF NOT EXISTS public.learn_prerequisite_mentors(enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id),task_id text NOT NULL,user_id text NOT NULL REFERENCES public.learn_accounts(user_id),expires_at timestamptz NOT NULL,revoked boolean NOT NULL DEFAULT false,PRIMARY KEY(enrollment_id,task_id,user_id));
CREATE OR REPLACE FUNCTION public.learn_prerequisite_source(p_subject text)RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('course',c.payload,'digest',encode(sha256(convert_to(jsonb_build_array(c.payload,
 (SELECT coalesce(jsonb_agg(to_jsonb(i)ORDER BY i.id),'[]')FROM public.learn_content_items i WHERE i.subject_id=p_subject),
 (SELECT coalesce(jsonb_agg(to_jsonb(b)ORDER BY b.id),'[]')FROM public.learn_access_bindings b WHERE b.subject_id=p_subject),
 (SELECT coalesce(jsonb_agg(to_jsonb(m)ORDER BY m.lesson_id),'[]')FROM public.learn_study_maps m WHERE m.subject_id=p_subject),
 (SELECT coalesce(jsonb_agg(to_jsonb(n)ORDER BY n.id),'[]')FROM public.learn_nodes n WHERE n.subject_id=p_subject),
 (SELECT coalesce(jsonb_agg(jsonb_build_array(to_jsonb(a),to_jsonb(o))ORDER BY a.id),'[]')FROM public.learn_assets a LEFT JOIN public.learn_storage_objects o ON o.object_key=a.object_key WHERE a.subject_id=p_subject),
 (SELECT coalesce(jsonb_agg(to_jsonb(t)ORDER BY t.id),'[]')FROM public.learn_download_targets t JOIN public.learn_access_bindings b ON b.id=t.binding_id WHERE b.subject_id=p_subject),
 (SELECT coalesce(jsonb_agg(to_jsonb(a)ORDER BY a.target_id),'[]')FROM public.learn_download_approvals a JOIN public.learn_download_targets t ON t.id=a.target_id JOIN public.learn_access_bindings b ON b.id=t.binding_id WHERE b.subject_id=p_subject)
 )::text,'UTF8')),'hex'))FROM public.learn_current_courses c WHERE c.subject_id=p_subject
$$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_check(p_subject text,g jsonb)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE course jsonb;task jsonb;gate jsonb;lesson jsonb;dep text;bid text;lid text;queue text[];needs jsonb:='{}';completed text[]:='{}';before_count integer;i integer;cnt integer;
BEGIN
 SELECT payload INTO course FROM public.learn_current_courses WHERE subject_id=p_subject;
 IF course IS NULL OR jsonb_typeof(g)IS DISTINCT FROM'object' OR g->>'schema' IS DISTINCT FROM'personal-prerequisites-v1' OR EXISTS(SELECT 1 FROM jsonb_object_keys(g)k WHERE k NOT IN('schema','offeringId','tasks','lessonGates')) OR jsonb_typeof(g->'tasks')IS DISTINCT FROM'array' OR jsonb_array_length(g->'tasks')NOT BETWEEN 1 AND 100 OR jsonb_typeof(g->'lessonGates')IS DISTINCT FROM'array' OR jsonb_array_length(g->'lessonGates')>100 OR NOT EXISTS(SELECT 1 FROM public.learn_offerings WHERE id=g->>'offeringId' AND subject_id=p_subject AND mode='self_paced_online') THEN RAISE EXCEPTION'INVALID_GRAPH' USING ERRCODE='22023';END IF;
 IF EXISTS(WITH RECURSIVE edges(a,b)AS(SELECT l->>'id',d FROM jsonb_array_elements(course->'lessons')l CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(l#>'{requirements,lessons}','[]'))d),closure(a,b)AS(SELECT * FROM edges UNION SELECT c.a,e.b FROM closure c JOIN edges e ON e.a=c.b)SELECT 1 FROM closure WHERE a=b)THEN RAISE EXCEPTION'CYCLIC_LESSON_INPUT' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM public.learn_access_bindings WHERE offering_id=g->>'offeringId' AND delivery_mode='self_paced_online' AND site_state='published' AND personal_condition<>'[]')THEN RAISE EXCEPTION'LEGACY_CONDITION_REQUIRES_MIGRATION' USING ERRCODE='22023';END IF;
 IF (SELECT count(DISTINCT t->>'id')FROM jsonb_array_elements(g->'tasks')t)<>jsonb_array_length(g->'tasks') OR (SELECT count(DISTINCT t->>'lessonId')FROM jsonb_array_elements(g->'lessonGates')t)<>jsonb_array_length(g->'lessonGates')THEN RAISE EXCEPTION'DUPLICATE_GRAPH_REFERENCE' USING ERRCODE='22023';END IF;
 FOR gate IN SELECT value FROM jsonb_array_elements(g->'lessonGates')LOOP
  IF jsonb_typeof(gate)IS DISTINCT FROM'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(gate)k WHERE k NOT IN('lessonId','taskIds')) OR jsonb_typeof(gate->'taskIds')IS DISTINCT FROM'array' OR jsonb_array_length(gate->'taskIds')NOT BETWEEN 1 AND 100 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(course->'lessons')l WHERE l->>'id'=gate->>'lessonId') OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(gate->'taskIds')d WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g->'tasks')t WHERE t->>'id'=d))THEN RAISE EXCEPTION'INVALID_GATE_REFERENCE' USING ERRCODE='22023';END IF;
 END LOOP;
 FOR task IN SELECT value FROM jsonb_array_elements(g->'tasks')LOOP
  IF jsonb_typeof(task)IS DISTINCT FROM'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(task)k WHERE k NOT IN('id','title','kind','entryLessonId','requiredBlockIds','requires','criterion')) OR coalesce(task->>'id','')!~'^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$' OR coalesce(length(btrim(task->>'title')),0)NOT BETWEEN 1 AND 120 OR coalesce(length(btrim(task->>'criterion')),0)NOT BETWEEN 1 AND 2000 OR coalesce(task->>'kind','')NOT IN('submission','rule','mentor') OR jsonb_typeof(task->'requires')IS DISTINCT FROM'array' OR jsonb_array_length(task->'requires')>100 OR jsonb_typeof(task->'requiredBlockIds')IS DISTINCT FROM'array' OR jsonb_array_length(task->'requiredBlockIds')NOT BETWEEN 1 AND 100 OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(task->'requires')d WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g->'tasks')t WHERE t->>'id'=d)) THEN RAISE EXCEPTION'INVALID_TASK_CONTRACT' USING ERRCODE='22023';END IF;
  queue:=ARRAY[task->>'entryLessonId'];
  FOR bid IN SELECT jsonb_array_elements_text(task->'requiredBlockIds')LOOP
   SELECT l->>'id' INTO lid FROM jsonb_array_elements(course->'lessons')l CROSS JOIN LATERAL jsonb_array_elements(l->'blocks')b WHERE b->>'id'=bid AND b->>'audience'='learner';
   IF lid IS NULL THEN RAISE EXCEPTION'MISSING_REQUIRED_INPUT' USING ERRCODE='22023';END IF;
   IF NOT lid=ANY(queue)THEN queue:=queue||lid;END IF;
  END LOOP;
  i:=1;WHILE i<=cardinality(queue)LOOP
   IF i>100 THEN RAISE EXCEPTION'INVALID_INPUT_CLOSURE' USING ERRCODE='22023';END IF;
   lid:=queue[i];SELECT l INTO lesson FROM jsonb_array_elements(course->'lessons')l WHERE l->>'id'=lid;
   IF lesson IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(course->'nodes')n WHERE n->>'lessonId'=lid AND public.learn_candidate_node_visible(course,n->>'id',true))THEN RAISE EXCEPTION'HIDDEN_TASK_ENTRY' USING ERRCODE='22023';END IF;
   IF NOT EXISTS(SELECT 1 FROM public.learn_study_maps m WHERE m.subject_id=p_subject AND m.lesson_id=lid AND m.state='validated' AND m.source_digest=public.learn_study_source(p_subject,lid,m.manifest)->>'sourceDigest')THEN RAISE EXCEPTION'UNVALIDATED_STUDY_ENTRY' USING ERRCODE='22023';END IF;
   cnt:=0;FOR bid IN SELECT b->>'id' FROM jsonb_array_elements(lesson->'blocks')b WHERE b->>'audience'='learner' LOOP
    cnt:=cnt+1;
    IF NOT EXISTS(SELECT 1 FROM public.learn_content_items c JOIN public.learn_access_bindings b ON b.content_id=c.id WHERE c.id=bid AND c.subject_id=p_subject AND c.classification='learner' AND c.site_state='published' AND NOT c.deleted AND b.offering_id=g->>'offeringId' AND b.lesson_id=lid AND b.audience='learner' AND b.access_scope='learner_delivery' AND b.purpose='read' AND b.site_state='published' AND b.personal_condition='[]' AND EXISTS(WITH RECURSIVE path AS(SELECT n.*,ARRAY[n.id]seen,false cycle FROM public.learn_nodes n WHERE n.id=b.node_id UNION ALL SELECT n.*,p.seen||n.id,n.id=ANY(p.seen) FROM public.learn_nodes n JOIN path p ON n.id=p.parent_id WHERE NOT p.cycle)SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle)AND bool_or(parent_id IS NULL)))THEN RAISE EXCEPTION'INACCESSIBLE_REQUIRED_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;IF cnt=0 THEN RAISE EXCEPTION'EMPTY_TASK_ENTRY' USING ERRCODE='22023';END IF;
   FOR dep IN SELECT jsonb_array_elements_text(coalesce(lesson#>'{requirements,lessons}','[]'))LOOP IF NOT dep=ANY(queue)THEN queue:=queue||dep;END IF;END LOOP;
   FOR dep IN SELECT jsonb_array_elements_text(coalesce(lesson#>'{requirements,assets}','[]'))LOOP
    SELECT b.lesson_id INTO bid FROM public.learn_access_bindings b JOIN public.learn_download_targets t ON t.binding_id=b.id JOIN public.learn_assets a ON a.id=t.asset_id WHERE a.id=dep AND a.subject_id=p_subject AND b.offering_id=g->>'offeringId' AND b.purpose='download' AND b.personal_condition='[]' AND b.site_state='published' AND t.active AND public.learn_file_approval_current(t.id) LIMIT 1;
    IF bid IS NULL THEN RAISE EXCEPTION'INACCESSIBLE_REQUIRED_ASSET' USING ERRCODE='22023';END IF;IF NOT bid=ANY(queue)THEN queue:=queue||bid;END IF;
   END LOOP;i:=i+1;
  END LOOP;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(g->'lessonGates')gt CROSS JOIN LATERAL jsonb_array_elements_text(gt->'taskIds')d WHERE gt->>'lessonId'=ANY(queue)AND NOT(task->'requires'?d))THEN RAISE EXCEPTION'IMPLICIT_DEPENDENCY_MUST_BE_DECLARED' USING ERRCODE='22023';END IF;
  needs:=needs||jsonb_build_object(task->>'id',to_jsonb(queue));
 END LOOP;
 -- Fixed-point simulation starts with NO results. Includes task and input/entry lesson gates.
 LOOP before_count:=cardinality(completed);
  FOR task IN SELECT value FROM jsonb_array_elements(g->'tasks')LOOP
   IF task->>'id'=ANY(completed)THEN CONTINUE;END IF;
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(task->'requires')d WHERE NOT d=ANY(completed)) AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(needs->(task->>'id'))l CROSS JOIN LATERAL jsonb_array_elements(g->'lessonGates')gt CROSS JOIN LATERAL jsonb_array_elements_text(gt->'taskIds')d WHERE gt->>'lessonId'=l AND NOT d=ANY(completed))THEN completed:=completed||(task->>'id');END IF;
  END LOOP;
  EXIT WHEN cardinality(completed)=before_count;
 END LOOP;
 IF cardinality(completed)<>jsonb_array_length(g->'tasks')THEN RAISE EXCEPTION'CYCLIC_OR_UNREACHABLE_GRAPH' USING ERRCODE='22023';END IF;
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_prerequisite_admin(p_subject text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE source jsonb;BEGIN
 PERFORM public.learn_study_admin(p_subject);source:=public.learn_prerequisite_source(p_subject);
 RETURN jsonb_build_object('subjectId',p_subject,'sourceDigest',source->>'digest','lessons',(SELECT jsonb_agg(jsonb_build_object('id',l->>'id','title',l->>'title','blocks',(SELECT jsonb_agg(b->>'id')FROM jsonb_array_elements(l->'blocks')b WHERE b->>'audience'='learner')))FROM jsonb_array_elements(source#>'{course,lessons}')l),'offerings',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'revision',coalesce(g.revision,0),'state',g.state,'graph',g.graph)ORDER BY o.id),'[]')FROM public.learn_offerings o LEFT JOIN public.learn_prerequisite_graphs g ON g.offering_id=o.id WHERE o.subject_id=p_subject AND o.mode='self_paced_online'));
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_apply(p_subject text,p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE g public.learn_prerequisite_graphs;prior public.learn_prerequisite_commands;h text:=public.learn_publish_hash(p);s jsonb;r jsonb;actor text:=current_setting('learn.actor_id',true);BEGIN
 PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;PERFORM public.learn_prerequisite_admin(p_subject);
 SELECT * INTO prior FROM public.learn_prerequisite_commands WHERE actor_id=actor AND request_id=p->>'requestId';IF FOUND THEN IF prior.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN prior.response||'{"replayed":true}'::jsonb;END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=p#>>'{graph,offeringId}' FOR UPDATE;s:=public.learn_prerequisite_source(p_subject);
 IF coalesce(g.revision,0)IS DISTINCT FROM(p->>'expectedRevision')::bigint OR s->>'digest' IS DISTINCT FROM p->>'expectedSourceDigest' THEN RAISE EXCEPTION'GRAPH_SOURCE_CHANGED' USING ERRCODE='23505';END IF;
 PERFORM public.learn_prerequisite_check(p_subject,p->'graph');
 INSERT INTO public.learn_prerequisite_graphs VALUES(p_subject,p#>>'{graph,offeringId}',coalesce(g.revision,0)+1,p->'graph',s->>'digest',public.learn_publish_hash(jsonb_build_array(p->'graph',s->>'digest',coalesce(g.revision,0)+1)),'validated')ON CONFLICT(offering_id)DO UPDATE SET revision=excluded.revision,graph=excluded.graph,source_digest=excluded.source_digest,fingerprint=excluded.fingerprint,state='validated' RETURNING * INTO g;
 r:=jsonb_build_object('revision',g.revision,'fingerprint',g.fingerprint);INSERT INTO public.learn_prerequisite_commands VALUES(actor,p->>'requestId',h,r);INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)VALUES(actor,'prerequisite.publish',g.offering_id);RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_satisfied(p_enrollment text,p_task text,p_seen text[])RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE e public.learn_enrollments;g public.learn_prerequisite_graphs;BEGIN
 SELECT * INTO e FROM public.learn_enrollments WHERE id=p_enrollment AND active AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp()AND mode='self_paced_online';IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=e.offering_id AND subject_id=e.subject_id;
 IF NOT FOUND OR g.state<>'validated' OR g.source_digest IS DISTINCT FROM public.learn_prerequisite_source(e.subject_id)->>'digest' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g.graph->'tasks')t WHERE t->>'id'=p_task)THEN RETURN false;END IF;
 RETURN NOT EXISTS(WITH RECURSIVE closure(id)AS(SELECT p_task UNION SELECT d FROM closure c JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t ON t->>'id'=c.id CROSS JOIN LATERAL jsonb_array_elements_text(t->'requires')d)
 SELECT 1 FROM closure c JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t ON t->>'id'=c.id WHERE NOT EXISTS(
 SELECT 1 FROM public.learn_prerequisite_receipts r JOIN public.learn_accounts a ON a.user_id=r.issuer_id AND a.active WHERE r.enrollment_id=e.id AND r.task_id=c.id AND r.graph_fingerprint=g.fingerprint AND r.kind=t->>'kind' AND r.result=CASE t->>'kind'WHEN'submission'THEN'submitted'WHEN'rule'THEN'passed'ELSE'mentor_confirmed'END AND NOT r.revoked AND(r.kind<>'mentor'OR EXISTS(SELECT 1 FROM public.learn_prerequisite_mentors m WHERE m.enrollment_id=e.id AND m.task_id=c.id AND m.user_id=r.issuer_id AND NOT m.revoked AND m.expires_at>statement_timestamp()))));
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_prerequisite_allowed(p_subject text,p_lesson text,p_context jsonb)RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE e public.learn_enrollments;g public.learn_prerequisite_graphs;BEGIN
 PERFORM public.learn_assert_actor();
 SELECT * INTO e FROM public.learn_enrollments WHERE id=p_context->>'enrollmentId' AND user_id=current_setting('learn.actor_id',true)AND subject_id=p_subject AND mode='self_paced_online'AND active AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp();
 IF NOT FOUND OR current_setting('learn.surface',true)<>'learner' OR p_context->>'kind'IS DISTINCT FROM'self_paced' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_context)k WHERE k NOT IN('kind','enrollmentId','bindingId'))THEN RETURN false;END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=e.offering_id;IF NOT FOUND THEN RETURN true;END IF;
 IF g.state<>'validated' OR g.source_digest IS DISTINCT FROM public.learn_prerequisite_source(p_subject)->>'digest' THEN RETURN false;END IF;
 RETURN NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g.graph->'lessonGates')gt CROSS JOIN LATERAL jsonb_array_elements_text(gt->'taskIds')t WHERE gt->>'lessonId'=p_lesson AND NOT public.learn_prerequisite_satisfied(e.id,t,'{}'));
END $$;
$definition$;
 END IF;
END $replay$;
-- Wrap the lowest private authorizer too: dependencies/jobs cannot bypass the graph.
DO $$BEGIN IF to_regprocedure('public.learn_resolve_access_pre_graph(text,text,text,jsonb)')IS NULL THEN ALTER FUNCTION public.learn_resolve_access_base(text,text,text,jsonb)RENAME TO learn_resolve_access_pre_graph;END IF;END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_resolve_access_base(p_kind text,p_id text,p_action text,p_context jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE b public.learn_access_bindings;sub text;BEGIN
 IF current_setting('learn.surface',true)<>'learner' OR p_context->>'kind'IS DISTINCT FROM'self_paced' OR p_kind NOT IN('content','object')THEN RETURN public.learn_resolve_access_pre_graph(p_kind,p_id,p_action,p_context);END IF;
 IF p_kind='object' AND EXISTS(SELECT 1 FROM public.learn_assets WHERE id=p_id AND classification='personal')THEN RETURN public.learn_resolve_access_pre_graph(p_kind,p_id,p_action,p_context);END IF;
 FOR b IN SELECT * FROM public.learn_access_bindings WHERE ((p_kind='content'AND content_id=p_id)OR(p_kind='object'AND asset_id=p_id))AND purpose=p_action AND site_state='published' AND delivery_mode='self_paced_online' AND(NOT p_context?'bindingId'OR id=p_context->>'bindingId')LOOP
  IF public.learn_prerequisite_allowed(b.subject_id,b.lesson_id,p_context)THEN BEGIN RETURN public.learn_resolve_access_pre_graph(p_kind,p_id,p_action,p_context||jsonb_build_object('bindingId',b.id));EXCEPTION WHEN insufficient_privilege THEN CONTINUE;END;END IF;
 END LOOP;RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';
END $$;
$definition$;
 END IF;
END $replay$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_prerequisite_task(p_subject text,p_task text,p_context jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE g public.learn_prerequisite_graphs;t jsonb;b text;BEGIN
 PERFORM public.learn_read_current_course(p_subject,p_context);SELECT g0.* INTO g FROM public.learn_prerequisite_graphs g0 JOIN public.learn_enrollments e ON e.offering_id=g0.offering_id WHERE e.id=p_context->>'enrollmentId' AND e.user_id=current_setting('learn.actor_id',true);
 SELECT x INTO t FROM jsonb_array_elements(g.graph->'tasks')x WHERE x->>'id'=p_task;
 IF t IS NULL OR NOT public.learn_prerequisite_allowed(p_subject,t->>'entryLessonId',p_context) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(t->'requires')d WHERE NOT public.learn_prerequisite_satisfied(p_context->>'enrollmentId',d,'{}'))THEN RAISE EXCEPTION'TASK_LOCKED' USING ERRCODE='42501';END IF;
 FOR b IN SELECT jsonb_array_elements_text(t->'requiredBlockIds')LOOP PERFORM public.learn_resolve_access('content',b,'read',p_context);END LOOP;
 RETURN jsonb_build_object('task',t,'graphFingerprint',g.fingerprint,'workflow','contract-only-F03-pending','requiredResult',CASE t->>'kind' WHEN'submission'THEN'submitted' WHEN'rule'THEN'passed' ELSE'mentor_confirmed'END);
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_result(p jsonb,p_kind text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=current_setting('learn.actor_id',true);e public.learn_enrollments;g public.learn_prerequisite_graphs;t jsonb;existing public.learn_prerequisite_commands;h text:=public.learn_publish_hash(jsonb_build_array(p,p_kind));r jsonb;rid text;BEGIN
 PERFORM public.learn_assert_actor();SELECT * INTO e FROM public.learn_enrollments WHERE id=p->>'enrollmentId' AND mode='self_paced_online'AND active AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp();IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 -- Serialize producer commits against identity/enrollment/mentor mutations.
 -- Under REPEATABLE READ, changed tuple versions raise40001; no stale ABA approval.
 PERFORM 1 FROM public.learn_subjects WHERE id=e.subject_id FOR UPDATE;
 PERFORM 1 FROM public.learn_accounts WHERE user_id IN(actor,e.user_id)ORDER BY user_id FOR UPDATE;
 PERFORM 1 FROM public.learn_enrollments WHERE id=e.id FOR UPDATE;
 IF p_kind='mentor'THEN PERFORM 1 FROM public.learn_prerequisite_mentors WHERE enrollment_id=e.id AND task_id=p->>'taskId'AND user_id=actor FOR UPDATE;END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=e.offering_id;
 SELECT x INTO t FROM jsonb_array_elements(g.graph->'tasks')x WHERE x->>'id'=p->>'taskId';
 IF t IS NULL OR t->>'kind'IS DISTINCT FROM p_kind OR g.state<>'validated' OR g.fingerprint IS DISTINCT FROM p->>'graphFingerprint' OR g.source_digest IS DISTINCT FROM public.learn_prerequisite_source(e.subject_id)->>'digest' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('enrollmentId','taskId','graphFingerprint','evidenceId','evidenceDigest','requestId','result')) OR coalesce(p->>'evidenceId','')!~'^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$' OR coalesce(p->>'evidenceDigest','')!~'^[a-f0-9]{64}$' OR coalesce(p->>'requestId','')!~'^[a-f0-9-]{36}$' OR p->>'result'IS NULL OR NOT((p_kind='submission'AND p->>'result'='submitted')OR(p_kind='rule'AND p->>'result'IN('passed','failed'))OR(p_kind='mentor'AND p->>'result'IN('mentor_confirmed','rejected')))THEN RAISE EXCEPTION'INVALID_RESULT_CONTRACT' USING ERRCODE='42501';END IF;
 IF (p_kind='submission'AND(actor<>e.user_id OR current_setting('learn.surface',true)<>'learner'))OR(p_kind='rule'AND current_setting('learn.surface',true)<>'reviewer')OR(p_kind='mentor'AND(current_setting('learn.surface',true)<>'reviewer'OR NOT EXISTS(SELECT 1 FROM public.learn_prerequisite_mentors WHERE enrollment_id=e.id AND task_id=p->>'taskId'AND user_id=actor AND NOT revoked AND expires_at>statement_timestamp())))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT * INTO existing FROM public.learn_prerequisite_commands WHERE actor_id=actor AND request_id=p->>'requestId';IF FOUND THEN IF existing.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN existing.response||'{"replayed":true}'::jsonb;END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(t->'requires')d WHERE NOT public.learn_prerequisite_satisfied(e.id,d,'{}'))THEN RAISE EXCEPTION'PREREQUISITE_MISSING' USING ERRCODE='42501';END IF;
 -- Re-authorize required inputs as the result owner; service/mentor cannot borrow their own access.
 PERFORM set_config('learn.actor_id',e.user_id,true);PERFORM set_config('learn.surface','learner',true);PERFORM public.learn_prerequisite_task(e.subject_id,p->>'taskId',jsonb_build_object('kind','self_paced','enrollmentId',e.id));PERFORM set_config('learn.actor_id',actor,true);PERFORM set_config('learn.surface',CASE WHEN p_kind='submission'THEN'learner'ELSE'reviewer'END,true);
 rid:=gen_random_uuid()::text;INSERT INTO public.learn_prerequisite_receipts VALUES(rid,e.id,p->>'taskId',g.fingerprint,p_kind,p->>'result',p->>'evidenceId',p->>'evidenceDigest',actor,statement_timestamp(),false);
 r:=jsonb_build_object('receiptId',rid,'taskId',p->>'taskId','result',p->>'result','graphFingerprint',g.fingerprint);INSERT INTO public.learn_prerequisite_commands VALUES(actor,p->>'requestId',h,r);INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)VALUES(actor,'prerequisite.result.'||p_kind,rid);RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.learn_record_submission_result(p jsonb)RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT public.learn_prerequisite_result(p,'submission')$$;
CREATE OR REPLACE FUNCTION public.learn_record_rule_result(p jsonb)RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT public.learn_prerequisite_result(p,'rule')$$;
CREATE OR REPLACE FUNCTION public.learn_record_mentor_result(p jsonb)RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT public.learn_prerequisite_result(p,'mentor')$$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_withdraw(p_receipt text)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE id=p_receipt AND issuer_id=current_setting('learn.actor_id',true)AND NOT revoked;IF NOT FOUND AND NOT EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE id=p_receipt AND issuer_id=current_setting('learn.actor_id',true))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
END $$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_view(p_subject text,p_context jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE g public.learn_prerequisite_graphs;e public.learn_enrollments;r jsonb;tasks jsonb:='[]';lessons jsonb:='[]';t jsonb;l jsonb;missing jsonb;available boolean;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'learner'OR p_context->>'kind'IS DISTINCT FROM'self_paced'OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_context)k WHERE k NOT IN('kind','enrollmentId'))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;PERFORM public.learn_read_current_course(p_subject,p_context);
 SELECT * INTO e FROM public.learn_enrollments WHERE id=p_context->>'enrollmentId'AND user_id=current_setting('learn.actor_id',true)AND subject_id=p_subject AND mode='self_paced_online'AND active AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp();IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=e.offering_id;IF NOT FOUND THEN RETURN'{"status":"unconfigured","tasks":[],"lessons":[]}'::jsonb;END IF;
 IF g.state<>'validated'OR g.source_digest IS DISTINCT FROM public.learn_prerequisite_source(p_subject)->>'digest'THEN RETURN'{"status":"held","tasks":[],"lessons":[]}'::jsonb;END IF;
 FOR l IN SELECT value FROM jsonb_array_elements(public.learn_prerequisite_source(p_subject)#>'{course,lessons}')LOOP
  SELECT coalesce(jsonb_agg(d),'[]')INTO missing FROM jsonb_array_elements(g.graph->'lessonGates')gt CROSS JOIN LATERAL jsonb_array_elements_text(gt->'taskIds')d WHERE gt->>'lessonId'=l->>'id'AND NOT public.learn_prerequisite_satisfied(e.id,d,'{}');lessons:=lessons||jsonb_build_array(jsonb_build_object('lessonId',l->>'id','allowed',public.learn_prerequisite_allowed(p_subject,l->>'id',p_context),'missing',missing));
 END LOOP;
 FOR t IN SELECT value FROM jsonb_array_elements(g.graph->'tasks')LOOP
  SELECT coalesce(jsonb_agg(d),'[]')INTO missing FROM jsonb_array_elements_text(t->'requires')d WHERE NOT public.learn_prerequisite_satisfied(e.id,d,'{}');available:=false;BEGIN PERFORM public.learn_prerequisite_task(p_subject,t->>'id',p_context);available:=true;EXCEPTION WHEN insufficient_privilege THEN NULL;END;
  tasks:=tasks||jsonb_build_array(jsonb_build_object('id',t->>'id','title',t->>'title','kind',t->>'kind','criterion',t->>'criterion','entryLessonId',t->>'entryLessonId','requiredResult',CASE t->>'kind'WHEN'submission'THEN'submitted'WHEN'rule'THEN'passed'ELSE'mentor_confirmed'END,'satisfied',public.learn_prerequisite_satisfied(e.id,t->>'id','{}'),'available',available,'missing',missing));
 END LOOP;RETURN jsonb_build_object('status','ready','fingerprint',g.fingerprint,'revision',g.revision,'tasks',tasks,'lessons',lessons);
END $$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_hold()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE rowdata jsonb:=CASE WHEN TG_OP='DELETE'THEN to_jsonb(OLD)ELSE to_jsonb(NEW)END;sub text;BEGIN
 IF TG_OP='UPDATE'AND to_jsonb(OLD)=to_jsonb(NEW)THEN RETURN NULL;END IF;
 IF TG_TABLE_NAME='learn_recovery_boundary'THEN IF NOT NEW.quarantined THEN RETURN NULL;END IF;UPDATE public.learn_prerequisite_graphs SET state='held',revision=revision+1;RETURN NULL;END IF;
 sub:=rowdata->>'subject_id';IF TG_TABLE_NAME='learn_storage_objects'THEN sub:=CASE WHEN rowdata->>'owner_scope'='course'THEN rowdata->>'owner_id'END;END IF;
 IF TG_TABLE_NAME='learn_download_targets'THEN SELECT subject_id INTO sub FROM public.learn_access_bindings WHERE id=rowdata->>'binding_id';END IF;
 IF TG_TABLE_NAME='learn_download_approvals'THEN SELECT b.subject_id INTO sub FROM public.learn_access_bindings b JOIN public.learn_download_targets t ON t.binding_id=b.id WHERE t.id=rowdata->>'target_id';END IF;
 UPDATE public.learn_prerequisite_graphs SET state='held',revision=revision+1 WHERE subject_id=sub;RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_stop()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE rowdata jsonb:=CASE WHEN TG_OP='DELETE'THEN to_jsonb(OLD)ELSE to_jsonb(NEW)END;e text;BEGIN
 IF TG_TABLE_NAME='learn_prerequisite_graphs'THEN
  UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE input#>>'{context,enrollmentId}'IN(SELECT id FROM public.learn_enrollments WHERE offering_id=rowdata->>'offering_id')AND state IN('queued','running','succeeded');
  UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE context->>'enrollmentId'IN(SELECT id FROM public.learn_enrollments WHERE offering_id=rowdata->>'offering_id')AND state IN('queued','running','succeeded');
 ELSE e:=rowdata->>'enrollment_id';UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE input#>>'{context,enrollmentId}'=e AND state IN('queued','running','succeeded');UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE context->>'enrollmentId'=e AND state IN('queued','running','succeeded');END IF;RETURN NULL;
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_prerequisite_account_data()RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'account'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'enrollmentId',r.enrollment_id,'taskId',r.task_id,'kind',r.kind,'result',r.result,'graphFingerprint',r.graph_fingerprint,'evidenceId',r.evidence_id,'evidenceDigest',r.evidence_digest,'revoked',r.revoked,'createdAt',r.created_at)ORDER BY r.created_at),'[]')FROM public.learn_prerequisite_receipts r JOIN public.learn_enrollments e ON e.id=r.enrollment_id WHERE e.user_id=current_setting('learn.actor_id',true));
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_erase()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE pseudonym text:='erased.'||public.learn_private_id(OLD.user_id);BEGIN
 -- Called after the existing purge has created its tombstone/pseudonym and
 -- anonymized enrollment ownership. Preserve referential integrity, not PII.
 IF EXISTS(SELECT 1 FROM public.learn_erased_accounts WHERE identity_hash=public.learn_private_id(OLD.user_id))THEN
  UPDATE public.learn_prerequisite_receipts r SET revoked=true,evidence_id='erased.'||r.id,evidence_digest=repeat('0',64),issuer_id=CASE WHEN r.issuer_id=OLD.user_id THEN pseudonym ELSE r.issuer_id END WHERE r.issuer_id=OLD.user_id OR r.enrollment_id IN(SELECT id FROM public.learn_enrollments WHERE user_id=pseudonym);
  UPDATE public.learn_prerequisite_commands SET response='{}',digest=''WHERE actor_id IN(OLD.user_id,pseudonym);
 END IF;RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS learn_prerequisite_erase ON public.learn_accounts;
CREATE TRIGGER learn_prerequisite_erase BEFORE DELETE ON public.learn_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_prerequisite_erase();
CREATE OR REPLACE FUNCTION public.learn_prerequisite_retire_descendants()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF OLD.revoked OR NOT NEW.revoked THEN RETURN NULL;END IF;
 UPDATE public.learn_prerequisite_receipts r SET revoked=true WHERE r.enrollment_id=OLD.enrollment_id AND r.graph_fingerprint=OLD.graph_fingerprint AND NOT r.revoked AND r.task_id IN(
 WITH RECURSIVE tasks AS(SELECT t FROM public.learn_prerequisite_graphs g CROSS JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t JOIN public.learn_enrollments e ON e.offering_id=g.offering_id WHERE e.id=OLD.enrollment_id AND g.fingerprint=OLD.graph_fingerprint),closure(id)AS(SELECT OLD.task_id UNION SELECT t->>'id'FROM closure c JOIN tasks ON t->'requires'?c.id)SELECT id FROM closure);
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_prerequisite_retire_descendants ON public.learn_prerequisite_receipts;
CREATE TRIGGER learn_prerequisite_retire_descendants AFTER UPDATE ON public.learn_prerequisite_receipts FOR EACH ROW EXECUTE FUNCTION public.learn_prerequisite_retire_descendants();
CREATE OR REPLACE FUNCTION public.learn_prerequisite_retire_issuer()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF TG_TABLE_NAME='learn_accounts'THEN IF NOT NEW.active THEN UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE issuer_id=OLD.user_id AND NOT revoked;END IF;
 ELSIF TG_OP='DELETE'OR to_jsonb(OLD)IS DISTINCT FROM to_jsonb(NEW)THEN UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE enrollment_id=OLD.enrollment_id AND task_id=OLD.task_id AND issuer_id=OLD.user_id AND kind='mentor'AND NOT revoked;END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_prerequisite_retire_issuer ON public.learn_accounts;
CREATE TRIGGER learn_prerequisite_retire_issuer AFTER UPDATE ON public.learn_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_prerequisite_retire_issuer();
DROP TRIGGER IF EXISTS learn_prerequisite_retire_issuer ON public.learn_prerequisite_mentors;
CREATE TRIGGER learn_prerequisite_retire_issuer AFTER UPDATE OR DELETE ON public.learn_prerequisite_mentors FOR EACH ROW EXECUTE FUNCTION public.learn_prerequisite_retire_issuer();
DO $$DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['learn_current_courses','learn_content_items','learn_nodes','learn_access_bindings','learn_assets','learn_storage_objects','learn_download_targets','learn_download_approvals','learn_study_maps','learn_recovery_boundary']LOOP EXECUTE format('DROP TRIGGER IF EXISTS learn_prerequisite_hold ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_prerequisite_hold AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_prerequisite_hold()',t);END LOOP;
 FOREACH t IN ARRAY ARRAY['learn_prerequisite_graphs','learn_prerequisite_receipts','learn_prerequisite_mentors']LOOP EXECUTE format('DROP TRIGGER IF EXISTS learn_prerequisite_stop ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_prerequisite_stop AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_prerequisite_stop()',t);END LOOP;
 FOREACH t IN ARRAY ARRAY['learn_prerequisite_graphs','learn_prerequisite_commands','learn_prerequisite_receipts','learn_prerequisite_mentors']LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);EXECUTE format('DROP TRIGGER IF EXISTS learn_security_journal ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);END LOOP;
END $$;
DO $$DECLARE f record;BEGIN FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND(proname LIKE'learn_prerequisite_%'OR proname IN('learn_record_submission_result','learn_record_rule_result','learn_record_mentor_result','learn_resolve_access_pre_graph','learn_resolve_access_base'))LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.signature);END LOOP;END $$;
COMMIT;
