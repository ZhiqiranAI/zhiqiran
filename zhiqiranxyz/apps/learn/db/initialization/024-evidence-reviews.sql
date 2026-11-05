-- Explicit compatible forward migration. No runtime DDL or production credentials.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_review_clock(id boolean PRIMARY KEY CHECK(id),fixture_now timestamptz);
INSERT INTO public.learn_review_clock VALUES(true,NULL)ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.learn_review_policies(id text PRIMARY KEY,subject_id text REFERENCES public.learn_subjects(id),offering_id text REFERENCES public.learn_offerings(id),task_id text,revision bigint NOT NULL,config jsonb NOT NULL,UNIQUE(offering_id,task_id));
CREATE TABLE IF NOT EXISTS public.learn_review_contexts(attempt_id text PRIMARY KEY REFERENCES public.learn_attempts(id),policy_id text REFERENCES public.learn_review_policies(id),policy_snapshot jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS public.learn_review_states(attempt_id text PRIMARY KEY REFERENCES public.learn_attempts(id),revision bigint NOT NULL DEFAULT 0,head_id text,current_result text);
CREATE TABLE IF NOT EXISTS public.learn_review_assignments(attempt_id text PRIMARY KEY REFERENCES public.learn_attempts(id),user_id text NOT NULL REFERENCES public.learn_accounts(user_id),recipient_id text NOT NULL REFERENCES public.learn_accounts(user_id),revision bigint NOT NULL,expires_at timestamptz NOT NULL,revoked boolean NOT NULL DEFAULT false,reason text NOT NULL,created_at timestamptz NOT NULL,first_due_at timestamptz NOT NULL,calendar jsonb NOT NULL,initial_feedback_at timestamptz,escalated_at timestamptz);
CREATE TABLE IF NOT EXISTS public.learn_reviews(id text PRIMARY KEY,attempt_id text NOT NULL REFERENCES public.learn_attempts(id),method text NOT NULL CHECK(method IN('submission','rule','mentor')),result text NOT NULL CHECK(result IN('submitted','passed','failed','mentor_confirmed','rejected')),reviewer_id text REFERENCES public.learn_accounts(user_id),public_feedback text NOT NULL,internal_note text NOT NULL DEFAULT '',reason text NOT NULL,evidence_refs jsonb NOT NULL,supersedes_id text REFERENCES public.learn_reviews(id),created_at timestamptz NOT NULL,valid boolean NOT NULL DEFAULT true,receipt_id text REFERENCES public.learn_prerequisite_receipts(id));
ALTER TABLE public.learn_reviews ADD COLUMN IF NOT EXISTS review_seq bigint GENERATED ALWAYS AS IDENTITY;
ALTER TABLE public.learn_reviews ADD COLUMN IF NOT EXISTS rule_report jsonb NOT NULL DEFAULT '[]';
DO $$DECLARE c record;BEGIN FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.learn_prerequisite_receipts'::regclass AND contype='u'LOOP EXECUTE format('ALTER TABLE public.learn_prerequisite_receipts DROP CONSTRAINT %I',c.conname);END LOOP;END $$;
CREATE UNIQUE INDEX IF NOT EXISTS learn_prerequisite_live_evidence ON public.learn_prerequisite_receipts(enrollment_id,task_id,graph_fingerprint,evidence_id)WHERE NOT revoked;
CREATE INDEX IF NOT EXISTS learn_reviews_attempt ON public.learn_reviews(attempt_id,created_at,id);
CREATE TABLE IF NOT EXISTS public.learn_review_requests(actor_id text NOT NULL,request_id text NOT NULL,digest text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id));
CREATE TABLE IF NOT EXISTS public.learn_review_notifications(attempt_id text PRIMARY KEY REFERENCES public.learn_attempts(id),recipient_id text NOT NULL REFERENCES public.learn_accounts(user_id),state text NOT NULL DEFAULT 'open',created_at timestamptz NOT NULL);
CREATE OR REPLACE FUNCTION public.learn_review_now()RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT CASE WHEN current_setting('learn.runtime_mode',true)='fixture'THEN coalesce((SELECT fixture_now FROM public.learn_review_clock WHERE id),statement_timestamp())ELSE statement_timestamp()END$$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_manage(p_subject text)RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true)AND active)AND CASE WHEN p_subject IS NULL THEN EXISTS(SELECT 1 FROM public.learn_operations_grants WHERE user_id=current_setting('learn.actor_id',true)AND NOT revoked AND expires_at>statement_timestamp())ELSE EXISTS(SELECT 1 FROM public.learn_course_editors WHERE user_id=current_setting('learn.actor_id',true)AND subject_id=p_subject AND NOT revoked AND expires_at>statement_timestamp())END$$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_review_due(p_time timestamptz,c jsonb)RETURNS timestamptz LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE local_time timestamp;d date;first_day date;last_day date;BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=c->>'timezone')OR jsonb_typeof(c->'days')IS DISTINCT FROM'array'OR jsonb_array_length(c->'days')NOT BETWEEN 3 AND 730 OR EXISTS(SELECT 1 FROM jsonb_array_elements(c->'days')WITH ORDINALITY t(v,n)WHERE jsonb_typeof(v->'working')IS DISTINCT FROM'boolean'OR(v->>'date')::date<>((c#>>'{days,0,date}')::date+(n-1)::integer))THEN RAISE EXCEPTION'INVALID_CALENDAR' USING ERRCODE='22023';END IF;
 local_time:=p_time AT TIME ZONE(c->>'timezone');first_day:=(c#>>'{days,0,date}')::date;last_day:=(c->'days'->-1->>'date')::date;
 SELECT(v->>'date')::date INTO d FROM jsonb_array_elements(c->'days')WITH ORDINALITY t(v,n)WHERE(v->>'date')::date>local_time::date AND v->>'working'='true'ORDER BY n OFFSET 1 LIMIT 1;
 IF local_time::date<first_day OR local_time::date>last_day OR d IS NULL THEN RAISE EXCEPTION'CALENDAR_COVERAGE_REQUIRED' USING ERRCODE='23505';END IF;
 RETURN(d+local_time::time)AT TIME ZONE(c->>'timezone');
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_context_valid(a public.learn_attempts)RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=current_setting('learn.actor_id',true);surface text:=current_setting('learn.surface',true);s jsonb;ok boolean:=false;BEGIN
 IF a.state<>'submitted'OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=a.user_id AND active)OR NOT EXISTS(SELECT 1 FROM public.learn_goals WHERE id=a.goal_id AND user_id=a.user_id AND NOT deleted)THEN RETURN false;END IF;
 IF a.enrollment_id IS NULL THEN RETURN true;END IF;
 BEGIN PERFORM set_config('learn.actor_id',a.user_id,true);PERFORM set_config('learn.surface','learner',true);s:=public.learn_attempt_snapshot(a.subject_id,a.enrollment_id,a.task_id,a.goal_id);ok:=(s-'goal')=(a.snapshot-'goal');EXCEPTION WHEN insufficient_privilege OR unique_violation THEN ok:=false;END;
 PERFORM set_config('learn.actor_id',actor,true);PERFORM set_config('learn.surface',surface,true);RETURN ok;
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_review_policy_check(p jsonb)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF jsonb_typeof(p)IS DISTINCT FROM'object'OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('id','subjectId','offeringId','taskId','title','kind','enabled','rule','calendar','mentorId','supervisorId'))OR coalesce(p->>'id','')!~'^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$'OR length(btrim(coalesce(p->>'title','')))NOT BETWEEN 1 AND 120 OR jsonb_typeof(p->'enabled')IS DISTINCT FROM'boolean'OR(p->>'subjectId'IS NULL)IS DISTINCT FROM(p->>'offeringId'IS NULL)OR(p->>'subjectId'IS NULL)IS DISTINCT FROM(p->>'taskId'IS NULL)OR(p->>'subjectId'IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.learn_offerings WHERE id=p->>'offeringId'AND subject_id=p->>'subjectId'AND mode='self_paced_online'))THEN RAISE EXCEPTION'INVALID_REVIEW_POLICY' USING ERRCODE='22023';END IF;
 IF p->>'kind'='rule'THEN
  IF p->>'subjectId'IS NULL OR p->>'mentorId'IS NOT NULL OR p->>'supervisorId'IS NOT NULL OR p->>'calendar'IS NOT NULL OR p#>>'{rule,schema}'IS DISTINCT FROM'evidence-rule-v1'OR coalesce(p#>>'{rule,textMinChars}','')!~'^(0|[1-9][0-9]{0,4})$'OR(p#>>'{rule,textMinChars}')::integer>20000 OR jsonb_typeof(p#>'{rule,textIncludes}')IS DISTINCT FROM'array'OR jsonb_array_length(p#>'{rule,textIncludes}')>20 OR jsonb_typeof(p#>'{rule,fileExtensions}')IS DISTINCT FROM'array'OR jsonb_array_length(p#>'{rule,fileExtensions}')>20 OR jsonb_typeof(p#>'{rule,aiAllowed}')IS DISTINCT FROM'boolean'OR jsonb_typeof(p#>'{rule,sourceKinds}')IS DISTINCT FROM'array'OR jsonb_array_length(p#>'{rule,sourceKinds}')NOT BETWEEN 1 AND 4 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p->'rule')k WHERE k NOT IN('schema','textMinChars','textIncludes','fileExtensions','aiAllowed','sourceKinds'))THEN RAISE EXCEPTION'INVALID_RULE' USING ERRCODE='22023';END IF;
 ELSIF p->>'kind'='mentor'THEN
  IF p->>'rule'IS NOT NULL OR p->>'mentorId'IS NULL OR p->>'supervisorId'IS NULL OR p->>'mentorId'=p->>'supervisorId'OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p->>'mentorId'AND active)OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p->>'supervisorId'AND active)THEN RAISE EXCEPTION'INVALID_REVIEW_STAFF' USING ERRCODE='22023';END IF;PERFORM public.learn_review_due(public.learn_review_now(),p->'calendar');
 ELSE RAISE EXCEPTION'INVALID_REVIEW_KIND' USING ERRCODE='22023';END IF;
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_graph_check(p_subject text,g jsonb)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE t jsonb;p jsonb;BEGIN
 FOR t IN SELECT value FROM jsonb_array_elements(g->'tasks')WHERE value->>'kind'IN('rule','mentor')LOOP
  SELECT config INTO p FROM public.learn_review_policies WHERE subject_id=p_subject AND offering_id=g->>'offeringId'AND task_id=t->>'id';
  IF p IS NULL OR p->>'enabled'<>'true'OR p->>'kind'IS DISTINCT FROM t->>'kind'THEN RAISE EXCEPTION'REVIEW_POLICY_REQUIRED' USING ERRCODE='23505';END IF;PERFORM public.learn_review_policy_check(p);
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_admission()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE g public.learn_prerequisite_graphs;BEGIN
 IF TG_TABLE_NAME='learn_prerequisite_graphs'THEN IF NEW.state='validated'THEN PERFORM public.learn_review_graph_check(NEW.subject_id,NEW.graph);END IF;
 ELSE FOR g IN SELECT * FROM public.learn_prerequisite_graphs WHERE subject_id=NEW.subject_id LOOP PERFORM public.learn_review_graph_check(NEW.subject_id,g.graph);END LOOP;END IF;RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_review_admission ON public.learn_prerequisite_graphs;
CREATE TRIGGER learn_review_admission BEFORE INSERT OR UPDATE ON public.learn_prerequisite_graphs FOR EACH ROW EXECUTE FUNCTION public.learn_review_admission();
DROP TRIGGER IF EXISTS learn_review_admission ON public.learn_current_courses;
CREATE TRIGGER learn_review_admission BEFORE INSERT OR UPDATE ON public.learn_current_courses FOR EACH ROW EXECUTE FUNCTION public.learn_review_admission();
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_assignment_valid(p_id text)RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT EXISTS(SELECT 1 FROM public.learn_review_assignments q JOIN public.learn_accounts m ON m.user_id=q.user_id AND m.active JOIN public.learn_accounts s ON s.user_id=q.recipient_id AND s.active WHERE q.attempt_id=p_id AND NOT q.revoked AND q.expires_at>public.learn_review_now())$$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_review_retire(p_id text)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 UPDATE public.learn_reviews SET valid=false WHERE attempt_id=p_id AND method='mentor'AND valid;
 UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE id IN(SELECT receipt_id FROM public.learn_reviews WHERE attempt_id=p_id AND method='mentor')AND NOT revoked;
 UPDATE public.learn_review_states SET current_result=NULL,revision=revision+1 WHERE attempt_id=p_id AND head_id IN(SELECT id FROM public.learn_reviews WHERE method='mentor'AND attempt_id=p_id);
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_receipt(a public.learn_attempts,p_result text,p_request text)RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=current_setting('learn.actor_id',true);surface text:=current_setting('learn.surface',true);r jsonb;kind text:=a.snapshot#>>'{task,kind}';BEGIN
 IF a.enrollment_id IS NULL OR p_result='rejected'AND kind='submission'THEN RETURN NULL;END IF;
 IF kind='mentor'THEN
  IF NOT public.learn_review_assignment_valid(a.id)OR NOT EXISTS(SELECT 1 FROM public.learn_review_assignments WHERE attempt_id=a.id AND user_id=actor)OR NOT public.learn_review_context_valid(a)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  r:=jsonb_build_object('receiptId',gen_random_uuid()::text);INSERT INTO public.learn_prerequisite_receipts VALUES(r->>'receiptId',a.enrollment_id,a.task_id,a.snapshot->>'graphFingerprint','mentor',p_result,a.id,a.evidence_digest,actor,statement_timestamp(),false);RETURN r->>'receiptId';
 END IF;
 PERFORM set_config('learn.surface',CASE WHEN kind='submission'THEN'learner'ELSE'reviewer'END,true);
 IF kind='submission'THEN PERFORM set_config('learn.actor_id',a.user_id,true);END IF;
 r:=public.learn_prerequisite_result(jsonb_build_object('enrollmentId',a.enrollment_id,'taskId',a.task_id,'graphFingerprint',a.snapshot->>'graphFingerprint','evidenceId',a.id,'evidenceDigest',a.evidence_digest,'requestId',p_request,'result',p_result),kind);
 PERFORM set_config('learn.actor_id',actor,true);PERFORM set_config('learn.surface',surface,true);RETURN r->>'receiptId';
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_insert(a public.learn_attempts,p_method text,p_result text,p_public text,p_internal text,p_reason text,p_refs jsonb,p_request text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE s public.learn_review_states;i text:=gen_random_uuid()::text;receipt text;BEGIN
 SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=a.id FOR UPDATE;
 UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE evidence_id=a.id AND enrollment_id=a.enrollment_id AND NOT revoked;
 receipt:=public.learn_review_receipt(a,p_result,p_request);
 INSERT INTO public.learn_reviews(id,attempt_id,method,result,reviewer_id,public_feedback,internal_note,reason,evidence_refs,supersedes_id,created_at,valid,receipt_id)VALUES(i,a.id,p_method,p_result,current_setting('learn.actor_id',true),p_public,p_internal,p_reason,jsonb_build_array(jsonb_build_object('kind','submission','digest',a.evidence_digest))||p_refs,s.head_id,public.learn_review_now(),true,receipt);
 INSERT INTO public.learn_review_states VALUES(a.id,coalesce(s.revision,0)+1,i,p_result)ON CONFLICT(attempt_id)DO UPDATE SET revision=excluded.revision,head_id=excluded.head_id,current_result=excluded.current_result;
 RETURN jsonb_build_object('reviewId',i,'revision',coalesce(s.revision,0)+1,'result',p_result);
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_assign(a public.learn_attempts,p jsonb,c jsonb)RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE q public.learn_review_assignments;due timestamptz;start_at timestamptz;BEGIN
 SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=a.id FOR UPDATE;
 IF p->>'mentorId'=a.user_id OR p->>'mentorId'=p->>'supervisorId'OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p->>'mentorId'AND active)OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p->>'supervisorId'AND active)OR(p->>'expiresAt')::timestamptz<=public.learn_review_now()THEN RAISE EXCEPTION'INVALID_ASSIGNMENT' USING ERRCODE='22023';END IF;
 start_at:=coalesce(q.created_at,CASE WHEN a.enrollment_id IS NOT NULL AND a.snapshot#>>'{task,kind}'='mentor'THEN a.submitted_at ELSE public.learn_review_now()END);due:=coalesce(q.first_due_at,public.learn_review_due(start_at,c));
 PERFORM public.learn_review_retire(a.id);
 INSERT INTO public.learn_review_assignments VALUES(a.id,p->>'mentorId',p->>'supervisorId',coalesce(q.revision,0)+1,(p->>'expiresAt')::timestamptz,false,p->>'reason',start_at,due,coalesce(q.calendar,c),q.initial_feedback_at,q.escalated_at)ON CONFLICT(attempt_id)DO UPDATE SET user_id=excluded.user_id,recipient_id=excluded.recipient_id,revision=excluded.revision,expires_at=excluded.expires_at,revoked=false,reason=excluded.reason;
 IF q.escalated_at IS NOT NULL THEN INSERT INTO public.learn_review_notifications VALUES(a.id,p->>'supervisorId','open',q.escalated_at)ON CONFLICT(attempt_id)DO UPDATE SET recipient_id=excluded.recipient_id,state='open';END IF;
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_stamp()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF TG_OP='INSERT'THEN NEW.created_at:=public.learn_review_now();ELSIF OLD.state='draft'AND NEW.state='submitted'THEN NEW.submitted_at:=public.learn_review_now();END IF;RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_review_stamp ON public.learn_attempts;
CREATE TRIGGER learn_review_stamp BEFORE INSERT OR UPDATE OF state ON public.learn_attempts FOR EACH ROW EXECUTE FUNCTION public.learn_review_stamp();
CREATE OR REPLACE FUNCTION public.learn_review_attempt_event()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE p public.learn_review_policies;c jsonb;result text;checks jsonb:='[]';ok boolean;v jsonb;i integer:=0;BEGIN
 IF TG_OP='INSERT'THEN
  IF NEW.enrollment_id IS NOT NULL AND NEW.snapshot#>>'{task,kind}'IN('rule','mentor')THEN
   SELECT * INTO p FROM public.learn_review_policies WHERE subject_id=NEW.subject_id AND offering_id=(SELECT offering_id FROM public.learn_enrollments WHERE id=NEW.enrollment_id)AND task_id=NEW.task_id;
   IF p.id IS NULL OR p.config->>'enabled'<>'true'OR p.config->>'kind'IS DISTINCT FROM NEW.snapshot#>>'{task,kind}'THEN RAISE EXCEPTION'REVIEW_POLICY_REQUIRED' USING ERRCODE='23505';END IF;PERFORM public.learn_review_policy_check(p.config);INSERT INTO public.learn_review_contexts VALUES(NEW.id,p.id,p.config);
  END IF;RETURN NULL;
 END IF;
 IF OLD.state='submitted'OR NEW.state<>'submitted'THEN RETURN NULL;END IF;
 SELECT policy_snapshot INTO c FROM public.learn_review_contexts WHERE attempt_id=NEW.id;
 IF NEW.snapshot#>>'{task,kind}'='submission'THEN
  INSERT INTO public.learn_reviews(id,attempt_id,method,result,reviewer_id,public_feedback,reason,evidence_refs,created_at,receipt_id)VALUES(gen_random_uuid()::text,NEW.id,'submission','submitted',NEW.user_id,'已保存本人原始成果；仅证明提交，不等于能力通过。','有效提交',jsonb_build_array(jsonb_build_object('kind','submission','digest',NEW.evidence_digest)),NEW.submitted_at,(SELECT id FROM public.learn_prerequisite_receipts WHERE evidence_id=NEW.id AND enrollment_id=NEW.enrollment_id AND NOT revoked LIMIT 1));
  INSERT INTO public.learn_review_states SELECT NEW.id,1,id,'submitted'FROM public.learn_reviews WHERE attempt_id=NEW.id;RETURN NULL;
 END IF;
 IF c IS NULL THEN RAISE EXCEPTION'REVIEW_POLICY_REQUIRED' USING ERRCODE='23505';END IF;
 IF NOT public.learn_review_context_valid(NEW)THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;
 IF NEW.snapshot#>>'{task,kind}'='mentor'THEN
  PERFORM public.learn_review_assign(NEW,jsonb_build_object('mentorId',c->>'mentorId','supervisorId',c->>'supervisorId','expiresAt',public.learn_review_due(NEW.submitted_at,c->'calendar')+interval'30 days','reason','按已公布任务责任分配'),c->'calendar');
  INSERT INTO public.learn_review_states VALUES(NEW.id,0,NULL,NULL)ON CONFLICT DO NOTHING;RETURN NULL;
 END IF;
 IF(c->'rule')IS DISTINCT FROM(SELECT config->'rule'FROM public.learn_review_policies WHERE id=c->>'id')THEN RAISE EXCEPTION'CONTENT_CHANGED' USING ERRCODE='23505';END IF;
 ok:=length(NEW.text_body)>=(c#>>'{rule,textMinChars}')::integer;checks:=checks||jsonb_build_array(jsonb_build_object('check','text-min','passed',ok));
 FOR v IN SELECT value FROM jsonb_array_elements(c#>'{rule,textIncludes}')LOOP i:=i+1;checks:=checks||jsonb_build_array(jsonb_build_object('check','text-token-'||i,'passed',position((v#>>'{}')in NEW.text_body)>0));END LOOP;
 FOR v IN SELECT value FROM jsonb_array_elements(c#>'{rule,fileExtensions}')LOOP checks:=checks||jsonb_build_array(jsonb_build_object('check','file-extension-'||(v#>>'{}'),'passed',EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.submission->'files')f WHERE lower(f->>'name')LIKE'%.'||(v#>>'{}'))));END LOOP;
 checks:=checks||jsonb_build_array(jsonb_build_object('check','ai-policy','passed',c#>>'{rule,aiAllowed}'='true'OR NEW.assistance->>'aiUsed'='false'),jsonb_build_object('check','source-kind','passed',(c#>'{rule,sourceKinds}')? (NEW.assistance->>'sourceKind')));
 result:=CASE WHEN EXISTS(SELECT 1 FROM jsonb_array_elements(checks)x WHERE x->>'passed'<>'true')THEN'failed'ELSE'passed'END;
 PERFORM public.learn_review_insert(NEW,'rule',result,CASE result WHEN'passed'THEN'确定规则核对通过。'ELSE'确定规则未通过，请对照已公布标准补充或另建尝试。'END,'','evidence-rule-v1；规则摘要'||public.learn_publish_hash(c->'rule'),'[]',gen_random_uuid()::text);UPDATE public.learn_reviews SET rule_report=checks WHERE id=(SELECT head_id FROM public.learn_review_states WHERE attempt_id=NEW.id);
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_review_attempt_event ON public.learn_attempts;
CREATE TRIGGER learn_review_attempt_event AFTER INSERT OR UPDATE OF state ON public.learn_attempts FOR EACH ROW EXECUTE FUNCTION public.learn_review_attempt_event();
CREATE OR REPLACE FUNCTION public.learn_review_link_submission()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NEW.kind='submission'THEN UPDATE public.learn_reviews r SET receipt_id=NEW.id FROM public.learn_attempts a WHERE r.attempt_id=a.id AND a.id=NEW.evidence_id AND a.enrollment_id=NEW.enrollment_id AND a.task_id=NEW.task_id AND a.evidence_digest=NEW.evidence_digest AND a.state='submitted'AND r.method='submission'AND r.receipt_id IS NULL;END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_review_link_submission ON public.learn_prerequisite_receipts;
CREATE TRIGGER learn_review_link_submission AFTER INSERT ON public.learn_prerequisite_receipts FOR EACH ROW EXECUTE FUNCTION public.learn_review_link_submission();
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_escalate()RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE n integer;BEGIN
 IF EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)THEN RETURN 0;END IF;
 WITH changed AS(UPDATE public.learn_review_assignments q SET escalated_at=public.learn_review_now()WHERE q.initial_feedback_at IS NULL AND q.escalated_at IS NULL AND q.first_due_at<=public.learn_review_now()AND NOT q.revoked AND EXISTS(SELECT 1 FROM public.learn_attempts a JOIN public.learn_accounts u ON u.user_id=a.user_id AND u.active JOIN public.learn_goals g ON g.id=a.goal_id AND NOT g.deleted JOIN public.learn_accounts s ON s.user_id=q.recipient_id AND s.active WHERE a.id=q.attempt_id AND a.state='submitted')RETURNING *)INSERT INTO public.learn_review_notifications SELECT attempt_id,recipient_id,'open',escalated_at FROM changed ON CONFLICT(attempt_id)DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_review_owner_status(p_id text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;q public.learn_review_assignments;s public.learn_review_states;r public.learn_reviews;BEGIN
 a:=public.learn_attempt_owner(p_id);PERFORM public.learn_review_escalate();SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=p_id;SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=p_id;SELECT * INTO r FROM public.learn_reviews WHERE id=s.head_id;
 RETURN jsonb_build_object('attemptId',p_id,'revision',coalesce(s.revision,0),'headId',s.head_id,'requiredKind',CASE WHEN q.attempt_id IS NOT NULL AND a.enrollment_id IS NULL THEN'mentor'ELSE a.snapshot#>>'{task,kind}'END,'currentResult',CASE WHEN r.valid AND(r.method='submission'OR public.learn_review_context_valid(a))AND(r.method<>'mentor'OR public.learn_review_assignment_valid(p_id))AND(r.receipt_id IS NULL OR EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE id=r.receipt_id AND NOT revoked))THEN s.current_result WHEN r.id IS NULL AND a.state='submitted'AND a.snapshot#>>'{task,kind}'='submission'AND(a.enrollment_id IS NULL OR EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE evidence_id=a.id AND evidence_digest=a.evidence_digest AND NOT revoked))THEN'submitted'ELSE NULL END,'queue',CASE WHEN q.attempt_id IS NULL THEN NULL ELSE jsonb_build_object('state',CASE WHEN NOT public.learn_review_assignment_valid(p_id)THEN'unassigned'WHEN q.initial_feedback_at IS NOT NULL THEN'answered'WHEN q.escalated_at IS NOT NULL THEN'escalated'ELSE'waiting'END,'submittedAt',q.created_at,'dueAt',q.first_due_at,'calendarTitle',q.calendar->>'title','timezone',q.calendar->>'timezone','workingDays',2,'escalatedAt',q.escalated_at,'initialFeedbackAt',q.initial_feedback_at,'assignmentRevision',q.revision)END,'rule',CASE WHEN NOT(public.learn_attempt_read_v1(p_id)->>'snapshotRestricted')::boolean THEN(SELECT policy_snapshot->'rule'FROM public.learn_review_contexts WHERE attempt_id=p_id)ELSE NULL END,'feedback',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'method',x.method,'result',x.result,'publicFeedback',x.public_feedback,'reason',x.reason,'evidenceRefs',x.evidence_refs,'ruleReport',x.rule_report,'createdAt',x.created_at,'supersedesId',x.supersedes_id,'valid',x.id=s.head_id AND x.valid AND(x.method<>'mentor'OR public.learn_review_assignment_valid(p_id))AND(x.receipt_id IS NULL OR EXISTS(SELECT 1 FROM public.learn_prerequisite_receipts WHERE id=x.receipt_id AND NOT revoked)))ORDER BY x.review_seq),'[]')FROM public.learn_reviews x WHERE x.attempt_id=p_id),'services',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.config->>'title','timezone',p.config#>>'{calendar,timezone}','calendarTitle',p.config#>>'{calendar,title}','workingDays',2)),'[]')FROM public.learn_review_policies p WHERE p.subject_id IS NULL AND p.config->>'enabled'='true'AND p.config->>'mentorId'<>a.user_id AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p.config->>'mentorId'AND active)AND EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p.config->>'supervisorId'AND active)));
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_request(p_id text,p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;c public.learn_review_policies;r public.learn_review_requests;h text:=public.learn_publish_hash(jsonb_build_array(p_id,p));result jsonb;BEGIN
 a:=public.learn_attempt_owner(p_id);IF a.state<>'submitted'OR a.enrollment_id IS NOT NULL OR current_setting('learn.surface',true)<>'learner'OR p->>'confirm'IS DISTINCT FROM'REQUEST_ASSIGNED_MENTOR'OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('requestId','policyId','confirm'))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;PERFORM 1 FROM public.learn_attempts WHERE id=p_id FOR UPDATE;SELECT * INTO r FROM public.learn_review_requests WHERE actor_id=a.user_id AND request_id=p->>'requestId';IF FOUND THEN IF r.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN r.response||'{"replayed":true}'::jsonb;END IF;
 IF EXISTS(SELECT 1 FROM public.learn_review_assignments WHERE attempt_id=p_id)THEN RAISE EXCEPTION'REVIEW_ALREADY_REQUESTED' USING ERRCODE='23505';END IF;
 SELECT * INTO c FROM public.learn_review_policies WHERE id=p->>'policyId'AND subject_id IS NULL AND config->>'enabled'='true'FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;PERFORM public.learn_review_policy_check(c.config);
 INSERT INTO public.learn_review_contexts VALUES(a.id,c.id,c.config);
 PERFORM public.learn_review_assign(a,jsonb_build_object('mentorId',c.config->>'mentorId','supervisorId',c.config->>'supervisorId','expiresAt',public.learn_review_due(public.learn_review_now(),c.config->'calendar')+interval'30 days','reason','本人明确申请独立个人导师复核'),c.config->'calendar');
 UPDATE public.learn_review_states SET current_result=NULL,revision=revision+1 WHERE attempt_id=p_id;result:=jsonb_build_object('attemptId',p_id,'state','waiting');INSERT INTO public.learn_review_requests VALUES(a.user_id,p->>'requestId',h,result);RETURN result;
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_read(p_id text,p_private boolean DEFAULT false)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;q public.learn_review_assignments;s public.learn_review_states;kind text;BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'reviewer'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 SELECT * INTO a FROM public.learn_attempts WHERE id=p_id;SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=p_id;SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=p_id;
 IF a.id IS NULL OR NOT public.learn_review_assignment_valid(p_id)OR q.user_id IS DISTINCT FROM current_setting('learn.actor_id',true)OR a.user_id=q.user_id OR NOT public.learn_review_context_valid(a)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 kind:=CASE WHEN a.enrollment_id IS NULL THEN'mentor'ELSE a.snapshot#>>'{task,kind}'END;
 RETURN jsonb_build_object('attemptId',p_id,'revision',coalesce(s.revision,0),'headId',s.head_id,'assignmentRevision',q.revision,'requiredKind',kind,'allowedResults',CASE kind WHEN'submission'THEN'["submitted","rejected"]'::jsonb WHEN'rule'THEN'["passed","failed"]'::jsonb ELSE'["mentor_confirmed","rejected"]'::jsonb END,'snapshot',(a.submission->'snapshot')-'goal'-'materialDigests'-'graphFingerprint','text',a.submission->>'text','links',a.submission->'links','assistance',a.submission->'assistance','evidenceDigest',a.evidence_digest,'files',(SELECT coalesce(jsonb_agg(f-'objectKey'),'[]')FROM jsonb_array_elements(a.submission->'files')f),'rule',(SELECT policy_snapshot->'rule'FROM public.learn_review_contexts WHERE attempt_id=p_id),'feedback',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'method',r.method,'result',r.result,'publicFeedback',r.public_feedback,'internalNote',r.internal_note,'reason',r.reason,'evidenceRefs',r.evidence_refs,'ruleReport',r.rule_report,'createdAt',r.created_at,'supersedesId',r.supersedes_id,'valid',r.id=s.head_id AND r.valid)ORDER BY r.review_seq),'[]')FROM public.learn_reviews r WHERE r.attempt_id=p_id));
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_review_file(p_id text,p_file text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;f public.learn_attempt_files;BEGIN
 PERFORM public.learn_review_read(p_id);SELECT * INTO a FROM public.learn_attempts WHERE id=p_id;
 SELECT * INTO f FROM public.learn_attempt_files WHERE id=p_file AND attempt_id=p_id AND state='ready'AND EXISTS(SELECT 1 FROM jsonb_array_elements(a.submission->'files')x WHERE x->>'id'=p_file AND x->>'sha256'=learn_attempt_files.sha256 AND(x->>'size')::bigint=learn_attempt_files.size);
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.learn_storage_objects WHERE object_key=f.object_key AND state='ready'AND owner_scope='personal'AND owner_id=a.user_id AND sha256=f.sha256 AND size=f.size)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('id',f.id,'name',f.name,'size',f.size,'sha256',f.sha256,'objectKey',f.object_key);
END $$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_decide(p_id text,p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE a public.learn_attempts;q public.learn_review_assignments;s public.learn_review_states;v jsonb;ref jsonb;prior public.learn_review_requests;h text:=public.learn_publish_hash(jsonb_build_array(p_id,p));r jsonb;BEGIN
 PERFORM public.learn_assert_actor();SELECT * INTO a FROM public.learn_attempts WHERE id=p_id;PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;
 PERFORM 1 FROM public.learn_accounts WHERE user_id IN(a.user_id,current_setting('learn.actor_id',true))ORDER BY user_id FOR UPDATE;PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;PERFORM 1 FROM public.learn_attempts WHERE id=p_id FOR UPDATE;SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=p_id FOR UPDATE;
 v:=public.learn_review_read(p_id);SELECT * INTO prior FROM public.learn_review_requests WHERE actor_id=current_setting('learn.actor_id',true)AND request_id=p->>'requestId';IF FOUND THEN IF prior.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN prior.response||'{"replayed":true}'::jsonb;END IF;
 SELECT * INTO s FROM public.learn_review_states WHERE attempt_id=p_id FOR UPDATE;
 IF coalesce(s.revision,0)IS DISTINCT FROM(p->>'expectedRevision')::bigint OR q.revision IS DISTINCT FROM(p->>'assignmentRevision')::bigint OR s.head_id IS DISTINCT FROM(p->>'supersedesId')THEN RAISE EXCEPTION'REVIEW_CONFLICT' USING ERRCODE='23505';END IF;
 IF p->>'confirm'IS DISTINCT FROM'CONFIRM_EVIDENCE_BASED_REVIEW'OR NOT(v->'allowedResults'? (p->>'result'))OR length(btrim(coalesce(p->>'publicFeedback','')))NOT BETWEEN 1 AND 6000 OR length(coalesce(p->>'internalNote',''))>6000 OR length(btrim(coalesce(p->>'reason','')))NOT BETWEEN 1 AND 2000 OR jsonb_typeof(p->'evidenceRefs')IS DISTINCT FROM'array'OR jsonb_array_length(p->'evidenceRefs')NOT BETWEEN 1 AND 20 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('requestId','expectedRevision','assignmentRevision','result','publicFeedback','internalNote','reason','evidenceRefs','supersedesId','confirm'))THEN RAISE EXCEPTION'INVALID_REVIEW' USING ERRCODE='22023';END IF;
 FOR ref IN SELECT value FROM jsonb_array_elements(p->'evidenceRefs')LOOP
  IF ref->>'kind'='text'THEN IF(ref->>'start')::integer<0 OR(ref->>'end')::integer<= (ref->>'start')::integer OR(ref->>'end')::integer>length(a.text_body)OR EXISTS(SELECT 1 FROM jsonb_object_keys(ref)k WHERE k NOT IN('kind','start','end'))THEN RAISE EXCEPTION'INVALID_EVIDENCE_REFERENCE' USING ERRCODE='22023';END IF;
  ELSIF ref->>'kind'='file'THEN IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.submission->'files')f WHERE f->>'id'=ref->>'fileId')OR EXISTS(SELECT 1 FROM jsonb_object_keys(ref)k WHERE k NOT IN('kind','fileId'))THEN RAISE EXCEPTION'INVALID_EVIDENCE_REFERENCE' USING ERRCODE='22023';END IF;
  ELSIF ref->>'kind'='link'THEN IF(ref->>'index')::integer NOT BETWEEN 0 AND jsonb_array_length(a.links)-1 OR EXISTS(SELECT 1 FROM jsonb_object_keys(ref)k WHERE k NOT IN('kind','index'))THEN RAISE EXCEPTION'INVALID_EVIDENCE_REFERENCE' USING ERRCODE='22023';END IF;
  ELSE RAISE EXCEPTION'INVALID_EVIDENCE_REFERENCE' USING ERRCODE='22023';END IF;
 END LOOP;
 r:=public.learn_review_insert(a,'mentor',p->>'result',p->>'publicFeedback',p->>'internalNote',p->>'reason',p->'evidenceRefs',p->>'requestId');UPDATE public.learn_review_assignments SET initial_feedback_at=coalesce(initial_feedback_at,public.learn_review_now())WHERE attempt_id=p_id;UPDATE public.learn_review_notifications SET state='answered'WHERE attempt_id=p_id;
 INSERT INTO public.learn_review_requests VALUES(current_setting('learn.actor_id',true),p->>'requestId',h,r);RETURN r;
END $$;
$definition$;
 END IF;
END $replay$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_review_queue(p_manage boolean DEFAULT false)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)IS DISTINCT FROM(CASE WHEN p_manage THEN'management'ELSE'reviewer'END)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;PERFORM public.learn_review_escalate();
 RETURN(SELECT coalesce(jsonb_agg(jsonb_build_object('attemptId',a.id,'taskId',a.task_id,'subjectId',a.subject_id,'submittedAt',q.created_at,'dueAt',q.first_due_at,'state',CASE WHEN NOT public.learn_review_assignment_valid(a.id)THEN'unassigned'WHEN q.initial_feedback_at IS NOT NULL THEN'answered'WHEN q.escalated_at IS NOT NULL THEN'escalated'ELSE'waiting'END,'revision',coalesce(s.revision,0),'assignmentRevision',q.revision,'mentorId',q.user_id,'supervisorId',q.recipient_id,'escalatedAt',q.escalated_at,'initialFeedbackAt',q.initial_feedback_at)ORDER BY q.first_due_at,a.id),'[]')FROM public.learn_review_assignments q JOIN public.learn_attempts a ON a.id=q.attempt_id JOIN public.learn_goals g ON g.id=a.goal_id AND NOT g.deleted JOIN public.learn_accounts u ON u.user_id=a.user_id AND u.active LEFT JOIN public.learn_review_states s ON s.attempt_id=a.id WHERE a.state='submitted'AND CASE WHEN p_manage THEN(public.learn_review_manage(a.subject_id)OR(q.recipient_id=current_setting('learn.actor_id',true)))ELSE(q.user_id=current_setting('learn.actor_id',true)AND public.learn_review_assignment_valid(a.id)AND public.learn_review_context_valid(a))END);
END $$;
$definition$;
 END IF;
END $replay$;
CREATE OR REPLACE FUNCTION public.learn_review_admin()RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'management'OR NOT(public.learn_review_manage(NULL)OR EXISTS(SELECT 1 FROM public.learn_course_editors WHERE user_id=current_setting('learn.actor_id',true)AND NOT revoked AND expires_at>statement_timestamp())OR EXISTS(SELECT 1 FROM public.learn_review_assignments WHERE recipient_id=current_setting('learn.actor_id',true)))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('scopes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.title)),'[]')FROM public.learn_subjects s WHERE public.learn_review_manage(s.id)),'personalAdministration',public.learn_review_manage(NULL),'policies',(SELECT coalesce(jsonb_agg(jsonb_build_object('revision',p.revision,'policy',p.config)),'[]')FROM public.learn_review_policies p WHERE public.learn_review_manage(p.subject_id)),'queue',public.learn_review_queue(true));
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_admin_command(p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE c public.learn_review_policies;a public.learn_attempts;q public.learn_review_assignments;old public.learn_review_requests;h text:=public.learn_publish_hash(p);cfg jsonb:=p->'policy';r jsonb;action text:=p->>'action';BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)<>'management'OR coalesce(p->>'requestId','')!~'^[a-f0-9-]{36}$'THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF action='policy'THEN
  IF NOT public.learn_review_manage(cfg->>'subjectId')OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','policy'))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;PERFORM public.learn_review_policy_check(cfg);PERFORM 1 FROM public.learn_subjects WHERE id=cfg->>'subjectId'FOR UPDATE;
 ELSE SELECT * INTO a FROM public.learn_attempts WHERE id=p->>'attemptId';IF a.id IS NULL OR a.state<>'submitted'OR NOT(public.learn_review_manage(a.subject_id)OR EXISTS(SELECT 1 FROM public.learn_review_assignments WHERE attempt_id=a.id AND recipient_id=current_setting('learn.actor_id',true)))OR NOT public.learn_review_context_valid(a)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;
 END IF;
 PERFORM 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true)FOR UPDATE;
 SELECT * INTO old FROM public.learn_review_requests WHERE actor_id=current_setting('learn.actor_id',true)AND request_id=p->>'requestId';IF FOUND THEN IF old.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN old.response||'{"replayed":true}'::jsonb;END IF;
 IF action='policy'THEN
  SELECT * INTO c FROM public.learn_review_policies WHERE id=cfg->>'id'FOR UPDATE;
  IF coalesce(c.revision,0)IS DISTINCT FROM(p->>'expectedRevision')::bigint THEN RAISE EXCEPTION'POLICY_CONFLICT' USING ERRCODE='23505';END IF;
  IF c.id IS NOT NULL AND((c.subject_id,c.offering_id,c.task_id)IS DISTINCT FROM(cfg->>'subjectId',cfg->>'offeringId',cfg->>'taskId')OR c.config->>'kind'IS DISTINCT FROM cfg->>'kind')THEN RAISE EXCEPTION'POLICY_SCOPE_IMMUTABLE' USING ERRCODE='42501';END IF;
  INSERT INTO public.learn_review_policies VALUES(cfg->>'id',cfg->>'subjectId',cfg->>'offeringId',cfg->>'taskId',coalesce(c.revision,0)+1,cfg)ON CONFLICT(id)DO UPDATE SET config=excluded.config,revision=excluded.revision;r:=jsonb_build_object('policyId',cfg->>'id','revision',coalesce(c.revision,0)+1);
 ELSIF action IN('assign','revoke')THEN
  PERFORM 1 FROM public.learn_attempts WHERE id=a.id FOR UPDATE;SELECT * INTO q FROM public.learn_review_assignments WHERE attempt_id=a.id FOR UPDATE;
  IF coalesce(q.revision,0)IS DISTINCT FROM(p->>'expectedRevision')::bigint OR length(btrim(coalesce(p->>'reason','')))NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION'ASSIGNMENT_CONFLICT' USING ERRCODE='23505';END IF;
  IF action='assign'THEN
   IF EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','attemptId','mentorId','supervisorId','expiresAt','reason','calendarPolicyId'))OR(a.enrollment_id IS NULL AND NOT EXISTS(SELECT 1 FROM public.learn_review_contexts WHERE attempt_id=a.id))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
   PERFORM public.learn_review_assign(a,p,coalesce(q.calendar,NULLIF((SELECT policy_snapshot->'calendar'FROM public.learn_review_contexts WHERE attempt_id=a.id),'null'::jsonb),(SELECT config->'calendar'FROM public.learn_review_policies WHERE id=p->>'calendarPolicyId'AND subject_id=a.subject_id AND config->>'kind'='mentor'AND config->>'enabled'='true')));
  ELSE IF q.attempt_id IS NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','expectedRevision','attemptId','reason'))THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;UPDATE public.learn_review_assignments SET revoked=true,revision=revision+1,reason=p->>'reason'WHERE attempt_id=a.id;PERFORM public.learn_review_retire(a.id);
  END IF;r:=jsonb_build_object('attemptId',a.id,'revision',coalesce(q.revision,0)+1,'state',CASE action WHEN'assign'THEN'assigned'ELSE'revoked'END);
 ELSE RAISE EXCEPTION'INVALID_REVIEW' USING ERRCODE='22023';END IF;
 INSERT INTO public.learn_review_requests VALUES(current_setting('learn.actor_id',true),p->>'requestId',h,r);INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)VALUES(current_setting('learn.actor_id',true),'review.'||action,coalesce(a.id,cfg->>'id'));RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.learn_prerequisite_satisfied(p_enrollment text,p_task text,p_seen text[])RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE e public.learn_enrollments;g public.learn_prerequisite_graphs;BEGIN
 SELECT * INTO e FROM public.learn_enrollments WHERE id=p_enrollment AND active AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp()AND mode='self_paced_online';IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO g FROM public.learn_prerequisite_graphs WHERE offering_id=e.offering_id AND subject_id=e.subject_id;
 IF NOT FOUND OR g.state<>'validated' OR g.source_digest IS DISTINCT FROM public.learn_prerequisite_source(e.subject_id)->>'digest' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(g.graph->'tasks')t WHERE t->>'id'=p_task)THEN RETURN false;END IF;
 RETURN NOT EXISTS(WITH RECURSIVE closure(id)AS(SELECT p_task UNION SELECT d FROM closure c JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t ON t->>'id'=c.id CROSS JOIN LATERAL jsonb_array_elements_text(t->'requires')d)
 SELECT 1 FROM closure c JOIN LATERAL jsonb_array_elements(g.graph->'tasks')t ON t->>'id'=c.id WHERE NOT EXISTS(
 SELECT 1 FROM public.learn_prerequisite_receipts r JOIN public.learn_accounts a ON a.user_id=r.issuer_id AND a.active WHERE r.enrollment_id=e.id AND r.task_id=c.id AND r.graph_fingerprint=g.fingerprint AND r.kind=t->>'kind' AND r.result=CASE t->>'kind'WHEN'submission'THEN'submitted'WHEN'rule'THEN'passed'ELSE'mentor_confirmed'END AND NOT r.revoked AND(EXISTS(SELECT 1 FROM public.learn_reviews rv JOIN public.learn_attempts evidence ON evidence.id=rv.attempt_id JOIN public.learn_goals goal ON goal.id=evidence.goal_id AND NOT goal.deleted JOIN public.learn_accounts owner ON owner.user_id=evidence.user_id AND owner.active WHERE rv.receipt_id=r.id AND rv.valid AND evidence.state='submitted'AND evidence.evidence_digest=r.evidence_digest AND evidence.enrollment_id=r.enrollment_id AND evidence.task_id=r.task_id)OR(r.kind='submission'AND EXISTS(SELECT 1 FROM public.learn_attempts evidence JOIN public.learn_goals goal ON goal.id=evidence.goal_id AND NOT goal.deleted JOIN public.learn_accounts owner ON owner.user_id=evidence.user_id AND owner.active WHERE evidence.id=r.evidence_id AND evidence.evidence_digest=r.evidence_digest AND evidence.state='submitted'AND evidence.enrollment_id=r.enrollment_id AND evidence.task_id=r.task_id))OR(current_setting('learn.runtime_mode',true)IS DISTINCT FROM'real'AND EXISTS(SELECT 1 FROM public.learn_runtime_boundary WHERE id AND allow_local_controlled)AND NOT EXISTS(SELECT 1 FROM public.learn_attempts evidence WHERE evidence.id=r.evidence_id)))AND(NOT EXISTS(SELECT 1 FROM public.learn_reviews rv WHERE rv.receipt_id=r.id AND rv.method='mentor')OR EXISTS(SELECT 1 FROM public.learn_reviews rv JOIN public.learn_review_assignments q ON q.attempt_id=rv.attempt_id WHERE rv.receipt_id=r.id AND rv.method='mentor'AND rv.valid AND q.user_id=rv.reviewer_id AND public.learn_review_assignment_valid(rv.attempt_id)))AND(r.kind<>'mentor'OR EXISTS(SELECT 1 FROM public.learn_reviews rv WHERE rv.receipt_id=r.id AND rv.valid AND rv.method='mentor'AND public.learn_review_assignment_valid(rv.attempt_id))OR(NOT EXISTS(SELECT 1 FROM public.learn_reviews rv WHERE rv.receipt_id=r.id)AND EXISTS(SELECT 1 FROM public.learn_prerequisite_mentors m WHERE m.enrollment_id=e.id AND m.task_id=c.id AND m.user_id=r.issuer_id AND NOT m.revoked AND m.expires_at>statement_timestamp())))));
END $$;
-- Owner DTO extends the immutable submission; raw v1 writer/reader never gains broad review authority.
DO $$BEGIN IF to_regprocedure('public.learn_attempt_read_v1(text)')IS NULL THEN ALTER FUNCTION public.learn_attempt_read(text)RENAME TO learn_attempt_read_v1;END IF;END $$;
CREATE OR REPLACE FUNCTION public.learn_attempt_read(p_id text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE data jsonb;s jsonb;BEGIN
 data:=public.learn_attempt_read_v1(p_id);s:=public.learn_review_owner_status(p_id);
 RETURN data||jsonb_build_object('review',s,'decision',CASE WHEN data->>'state'='draft'THEN'not_submitted'WHEN s->>'currentResult'IS NOT NULL THEN s->>'currentResult'WHEN s->>'requiredKind'='mentor'THEN'pending_mentor'WHEN s->>'requiredKind'='rule'THEN'pending_rule'ELSE'pending_submission'END);
END $$;
CREATE OR REPLACE FUNCTION public.learn_review_erase()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE i text;BEGIN
 IF NEW.deleted AND NOT OLD.deleted THEN
  FOR i IN SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id LOOP PERFORM public.learn_review_retire(i);END LOOP;
  UPDATE public.learn_prerequisite_receipts SET revoked=true WHERE evidence_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id)AND NOT revoked;
  UPDATE public.learn_reviews SET valid=false WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_review_states SET current_result=NULL,revision=revision+1 WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_review_assignments SET revoked=true,revision=revision+1 WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
 END IF;
 IF NEW.user_id IS DISTINCT FROM OLD.user_id OR(NEW.deleted AND NEW.objective='')THEN
  UPDATE public.learn_reviews SET public_feedback='',internal_note='',reason='',evidence_refs='[]',rule_report='[]',valid=false WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_review_assignments SET revoked=true,revision=revision+1,reason=''WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  DELETE FROM public.learn_review_contexts WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_review_states SET current_result=NULL,head_id=NULL,revision=revision+1 WHERE attempt_id IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
  UPDATE public.learn_review_requests SET digest='',response='{}'WHERE actor_id=OLD.user_id OR response->>'attemptId'IN(SELECT id FROM public.learn_attempts WHERE goal_id=OLD.id);
 END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_review_erase ON public.learn_goals;
CREATE TRIGGER learn_review_erase AFTER UPDATE ON public.learn_goals FOR EACH ROW EXECUTE FUNCTION public.learn_review_erase();
CREATE OR REPLACE FUNCTION public.learn_review_stop()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE i text;BEGIN
 IF TG_TABLE_NAME='learn_recovery_boundary'THEN
  IF NOT NEW.quarantined THEN RETURN NULL;END IF;
  FOR i IN SELECT attempt_id FROM public.learn_review_assignments LOOP PERFORM public.learn_review_retire(i);END LOOP;
  UPDATE public.learn_review_assignments SET revoked=true,revision=revision+1,reason='恢复后需明确重新分配';UPDATE public.learn_review_policies SET config=jsonb_set(config,'{enabled}','false'),revision=revision+1;RETURN NULL;
 END IF;
 IF TG_OP='UPDATE'AND NEW.active AND NEW.user_id=OLD.user_id THEN RETURN NEW;END IF;
 UPDATE public.learn_review_policies SET config=jsonb_set(config,'{enabled}','false'),revision=revision+1 WHERE config->>'mentorId'=OLD.user_id OR config->>'supervisorId'=OLD.user_id;
 FOR i IN SELECT attempt_id FROM public.learn_review_assignments WHERE user_id=OLD.user_id OR recipient_id=OLD.user_id OR attempt_id IN(SELECT id FROM public.learn_attempts WHERE user_id=OLD.user_id)LOOP PERFORM public.learn_review_retire(i);END LOOP;
 UPDATE public.learn_review_assignments SET revoked=true,revision=revision+1 WHERE user_id=OLD.user_id OR recipient_id=OLD.user_id OR attempt_id IN(SELECT id FROM public.learn_attempts WHERE user_id=OLD.user_id);
 IF TG_OP='DELETE'THEN
  UPDATE public.learn_review_policies SET config=jsonb_set(jsonb_set(config,'{mentorId}',CASE WHEN config->>'mentorId'=OLD.user_id THEN to_jsonb('erased.'||public.learn_private_id(OLD.user_id))ELSE config->'mentorId'END),'{supervisorId}',CASE WHEN config->>'supervisorId'=OLD.user_id THEN to_jsonb('erased.'||public.learn_private_id(OLD.user_id))ELSE config->'supervisorId'END),revision=revision+1 WHERE config->>'mentorId'=OLD.user_id OR config->>'supervisorId'=OLD.user_id;
  UPDATE public.learn_review_contexts SET policy_snapshot=policy_snapshot-'mentorId'-'supervisorId'WHERE policy_snapshot->>'mentorId'=OLD.user_id OR policy_snapshot->>'supervisorId'=OLD.user_id;
  UPDATE public.learn_reviews SET public_feedback='[author erased]',internal_note='',reason='',evidence_refs='[]',valid=false WHERE reviewer_id IN(OLD.user_id,'erased.'||public.learn_private_id(OLD.user_id));
  UPDATE public.learn_review_requests SET response='{}',digest=''WHERE actor_id IN(OLD.user_id,'erased.'||public.learn_private_id(OLD.user_id));
 END IF;IF TG_OP='DELETE'THEN RETURN OLD;END IF;RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS learn_review_stop ON public.learn_accounts;
CREATE TRIGGER learn_review_stop BEFORE UPDATE OR DELETE ON public.learn_accounts FOR EACH ROW EXECUTE FUNCTION public.learn_review_stop();
DROP TRIGGER IF EXISTS learn_review_stop ON public.learn_recovery_boundary;
CREATE TRIGGER learn_review_stop AFTER UPDATE ON public.learn_recovery_boundary FOR EACH ROW EXECUTE FUNCTION public.learn_review_stop();
DO $$DECLARE t text;f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_review_clock','learn_review_policies','learn_review_contexts','learn_review_states','learn_review_assignments','learn_reviews','learn_review_requests','learn_review_notifications']LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);EXECUTE format('DROP TRIGGER IF EXISTS learn_security_journal ON public.%I',t);IF t<>'learn_review_clock'THEN EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);END IF;END LOOP;
 FOR f IN SELECT oid::regprocedure sig FROM pg_proc WHERE pronamespace='public'::regnamespace AND(proname LIKE'learn_review_%'OR proname='learn_attempt_read_v1')LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.sig);END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.learn_attempt_read(text)FROM PUBLIC;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime')THEN REVOKE ALL ON FUNCTION public.learn_attempt_read_v1(text)FROM learn_web_runtime;END IF;END $$;
COMMIT;
