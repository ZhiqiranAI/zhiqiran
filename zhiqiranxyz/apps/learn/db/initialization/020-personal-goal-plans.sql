-- Explicit additive migration; production entrypoints never apply DDL or seed.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_goal_plans(goal_id text PRIMARY KEY REFERENCES public.learn_goals(id),minutes_per_week integer CHECK(minutes_per_week BETWEEN 0 AND 10080),scenario text NOT NULL CHECK(length(scenario)<=2000),audience text NOT NULL CHECK(length(audience)<=1000),deliverable text NOT NULL CHECK(length(deliverable)<=2000),criteria text NOT NULL CHECK(length(criteria)<=2000),time_notes text NOT NULL CHECK(length(time_notes)<=2000));
CREATE TABLE IF NOT EXISTS public.learn_goal_baselines(id text PRIMARY KEY,seq bigint GENERATED ALWAYS AS IDENTITY UNIQUE,goal_id text NOT NULL REFERENCES public.learn_goals(id),goal_revision bigint NOT NULL,goal_snapshot jsonb NOT NULL,prompt text NOT NULL CHECK(length(btrim(prompt))BETWEEN 1 AND 4000),state text NOT NULL CHECK(state IN('completed','unable','incomplete')),work text NOT NULL CHECK(length(work)<=20000),elapsed_minutes integer CHECK(elapsed_minutes BETWEEN 0 AND 10080),allowed_tools text NOT NULL CHECK(length(btrim(allowed_tools))BETWEEN 1 AND 2000),used_tools text NOT NULL CHECK(length(used_tools)<=2000),entry_method text NOT NULL DEFAULT 'self_reported_manual' CHECK(entry_method='self_reported_manual'),created_at timestamptz NOT NULL DEFAULT statement_timestamp(),CHECK(state<>'completed'OR(length(btrim(work))>0 AND elapsed_minutes IS NOT NULL)));
CREATE INDEX IF NOT EXISTS learn_goal_baselines_page ON public.learn_goal_baselines(goal_id,seq DESC);
CREATE TABLE IF NOT EXISTS public.learn_goal_commands(actor_id text NOT NULL,request_id text NOT NULL,digest text NOT NULL,goal_id text NOT NULL REFERENCES public.learn_goals(id),response jsonb NOT NULL,PRIMARY KEY(actor_id,request_id));
CREATE OR REPLACE FUNCTION public.learn_goal_actor()RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=current_setting('learn.actor_id',true);BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)IS DISTINCT FROM'learner'OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN actor;
END $$;
CREATE OR REPLACE FUNCTION public.learn_goal_data(p_goal text)RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('id',g.id,'revision',g.revision,'enrollmentId',g.enrollment_id,'objective',g.objective,'profile',CASE WHEN p.goal_id IS NULL THEN NULL ELSE jsonb_build_object('objective',g.objective,'minutesPerWeek',p.minutes_per_week,'scenario',p.scenario,'audience',p.audience,'deliverable',p.deliverable,'criteria',p.criteria,'timeNotes',p.time_notes)END,'baselineCount',(SELECT count(*)FROM public.learn_goal_baselines b WHERE b.goal_id=g.id))FROM public.learn_goals g LEFT JOIN public.learn_goal_plans p ON p.goal_id=g.id WHERE g.id=p_goal
$$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_goal_index(p_before text)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=public.learn_goal_actor();ids text[];BEGIN
 IF p_before IS NOT NULL AND(length(p_before)>128 OR p_before!~'^[a-zA-Z0-9][a-zA-Z0-9._-]*$')THEN RAISE EXCEPTION'INVALID_CURSOR' USING ERRCODE='22023';END IF;
 SELECT array_agg(id ORDER BY id DESC)INTO ids FROM(SELECT id FROM public.learn_goals WHERE user_id=actor AND NOT deleted AND(p_before IS NULL OR id<p_before)ORDER BY id DESC LIMIT 51)s;
 RETURN jsonb_build_object('userId',actor,'goals',(SELECT coalesce(jsonb_agg(public.learn_goal_data(id)ORDER BY id DESC),'[]')FROM unnest(ids[1:50])id),'nextCursor',CASE WHEN cardinality(ids)>50 THEN ids[50]END,'courses',(SELECT coalesce(jsonb_agg(jsonb_build_object('enrollmentId',e.id,'subjectId',e.subject_id,'title',s.title)ORDER BY e.id),'[]')FROM(SELECT * FROM public.learn_enrollments WHERE user_id=actor AND active AND mode='self_paced_online'AND valid_from<=statement_timestamp()AND valid_until>statement_timestamp()ORDER BY id LIMIT 100)e JOIN public.learn_subjects s ON s.id=e.subject_id JOIN public.learn_current_courses c ON c.subject_id=e.subject_id));
END $$;
$definition$;
 END IF;
END $replay$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_goal_detail(p_goal text,p_before bigint)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=public.learn_goal_actor();page jsonb;cursor bigint;BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.learn_goals WHERE id=p_goal AND user_id=actor AND NOT deleted)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p_before IS NOT NULL AND p_before<=0 THEN RAISE EXCEPTION'INVALID_CURSOR' USING ERRCODE='22023';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'seq',b.seq,'goalRevision',b.goal_revision,'goalSnapshot',b.goal_snapshot,'prompt',b.prompt,'state',b.state,'work',b.work,'elapsedMinutes',b.elapsed_minutes,'allowedTools',b.allowed_tools,'usedTools',b.used_tools,'entryMethod',b.entry_method,'createdAt',b.created_at)ORDER BY b.seq DESC),'[]'),min(b.seq)INTO page,cursor FROM(SELECT * FROM public.learn_goal_baselines WHERE goal_id=p_goal AND(p_before IS NULL OR seq<p_before)ORDER BY seq DESC LIMIT 20)b;
 RETURN public.learn_goal_data(p_goal)||jsonb_build_object('baselines',page,'nextBefore',CASE WHEN EXISTS(SELECT 1 FROM public.learn_goal_baselines WHERE goal_id=p_goal AND seq<cursor)THEN cursor END);
END $$;
$definition$;
 END IF;
END $replay$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_goal_command(p jsonb)RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=public.learn_goal_actor();a text:=p->>'action';g public.learn_goals;prior public.learn_goal_commands;h text:=public.learn_publish_hash(p);profile jsonb:=p->'profile';entry jsonb:=p->'entry';r jsonb;bid text;new_goal text;enrollment text;
BEGIN
 -- Same actor lock orders all goal writes against account disable/erasure.
 PERFORM 1 FROM public.learn_accounts WHERE user_id=actor AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF jsonb_typeof(p)IS DISTINCT FROM'object'OR coalesce(p->>'requestId','')!~'^[a-f0-9-]{36}$'OR a IS NULL OR a NOT IN('create','update','baseline')OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','requestId','goalId','expectedRevision','profile','enrollmentId','entry'))OR(a='create'AND(p?'goalId'OR p?'expectedRevision'OR p?'entry'))OR(a='update'AND p?'entry')OR(a='baseline'AND(p?'profile'OR p?'enrollmentId'))THEN RAISE EXCEPTION'INVALID_GOAL' USING ERRCODE='22023';END IF;
 SELECT * INTO prior FROM public.learn_goal_commands WHERE actor_id=actor AND request_id=p->>'requestId';IF FOUND THEN
  IF prior.digest<>h THEN RAISE EXCEPTION'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.learn_goals WHERE id=prior.goal_id AND user_id=actor AND NOT deleted)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;RETURN prior.response||'{"replayed":true}'::jsonb;
 END IF;
 IF a<>'create'THEN SELECT * INTO g FROM public.learn_goals WHERE id=p->>'goalId'AND user_id=actor AND NOT deleted FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;IF g.revision IS DISTINCT FROM(p->>'expectedRevision')::bigint THEN RAISE EXCEPTION'STALE_GOAL' USING ERRCODE='23505';END IF;END IF;
 IF a IN('create','update')THEN
  IF jsonb_typeof(profile)IS DISTINCT FROM'object'OR EXISTS(SELECT 1 FROM jsonb_object_keys(profile)k WHERE k NOT IN('objective','minutesPerWeek','scenario','audience','deliverable','criteria','timeNotes'))OR EXISTS(SELECT 1 FROM unnest(ARRAY['objective','scenario','audience','deliverable','criteria','timeNotes'])k WHERE jsonb_typeof(profile->k)IS DISTINCT FROM'string')OR length(btrim(profile->>'objective'))NOT BETWEEN 1 AND 2000 OR NOT profile?'minutesPerWeek'OR(jsonb_typeof(profile->'minutesPerWeek')NOT IN('null','number'))OR(profile->>'minutesPerWeek'IS NOT NULL AND((profile->>'minutesPerWeek')!~'^[0-9]{1,5}$'OR(profile->>'minutesPerWeek')::integer NOT BETWEEN 0 AND 10080)) OR length(profile->>'scenario')>2000 OR length(profile->>'audience')>1000 OR length(profile->>'deliverable')>2000 OR length(profile->>'criteria')>2000 OR length(profile->>'timeNotes')>2000 OR NOT p?'enrollmentId'OR(jsonb_typeof(p->'enrollmentId')NOT IN('null','string'))THEN RAISE EXCEPTION'INVALID_GOAL_PROFILE' USING ERRCODE='22023';END IF;
  enrollment:=p->>'enrollmentId';
  IF enrollment IS NOT NULL AND(a='create'OR enrollment IS DISTINCT FROM g.enrollment_id)THEN
   PERFORM 1 FROM public.learn_enrollments e JOIN public.learn_current_courses c ON c.subject_id=e.subject_id WHERE e.id=enrollment AND e.user_id=actor AND e.mode='self_paced_online'AND e.active AND e.valid_from<=statement_timestamp()AND e.valid_until>statement_timestamp()FOR UPDATE OF e;
   IF NOT FOUND THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  END IF;
  IF a='create'THEN new_goal:=gen_random_uuid()::text;INSERT INTO public.learn_goals(id,user_id,enrollment_id,objective)VALUES(new_goal,actor,enrollment,profile->>'objective')RETURNING * INTO g;
  ELSE UPDATE public.learn_goals SET objective=profile->>'objective',enrollment_id=enrollment,revision=revision+1 WHERE id=g.id RETURNING * INTO g;END IF;
  INSERT INTO public.learn_goal_plans VALUES(g.id,(profile->>'minutesPerWeek')::integer,profile->>'scenario',profile->>'audience',profile->>'deliverable',profile->>'criteria',profile->>'timeNotes')ON CONFLICT(goal_id)DO UPDATE SET minutes_per_week=excluded.minutes_per_week,scenario=excluded.scenario,audience=excluded.audience,deliverable=excluded.deliverable,criteria=excluded.criteria,time_notes=excluded.time_notes;
  r:=jsonb_build_object('goalId',g.id,'revision',g.revision);
 ELSE
  IF jsonb_typeof(entry)IS DISTINCT FROM'object'OR EXISTS(SELECT 1 FROM jsonb_object_keys(entry)k WHERE k NOT IN('prompt','state','work','elapsedMinutes','allowedTools','usedTools','attested'))OR EXISTS(SELECT 1 FROM unnest(ARRAY['prompt','state','work','allowedTools','usedTools'])k WHERE jsonb_typeof(entry->k)IS DISTINCT FROM'string')OR entry->'attested'IS DISTINCT FROM'true'::jsonb OR length(btrim(entry->>'prompt'))NOT BETWEEN 1 AND 4000 OR coalesce(entry->>'state','')NOT IN('completed','unable','incomplete')OR length(entry->>'work')>20000 OR length(btrim(entry->>'allowedTools'))NOT BETWEEN 1 AND 2000 OR length(entry->>'usedTools')>2000 OR NOT entry?'elapsedMinutes'OR(jsonb_typeof(entry->'elapsedMinutes')NOT IN('null','number'))OR(entry->>'elapsedMinutes'IS NOT NULL AND((entry->>'elapsedMinutes')!~'^[0-9]{1,5}$'OR(entry->>'elapsedMinutes')::integer NOT BETWEEN 0 AND 10080))OR(entry->>'state'='completed'AND(length(btrim(entry->>'work'))=0 OR entry->>'elapsedMinutes'IS NULL))THEN RAISE EXCEPTION'INVALID_MANUAL_BASELINE' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.learn_goal_plans WHERE goal_id=g.id)THEN RAISE EXCEPTION'GOAL_PROFILE_REQUIRED' USING ERRCODE='22023';END IF;
  bid:=gen_random_uuid()::text;INSERT INTO public.learn_goal_baselines(id,goal_id,goal_revision,goal_snapshot,prompt,state,work,elapsed_minutes,allowed_tools,used_tools)VALUES(bid,g.id,g.revision,(public.learn_goal_data(g.id)->'profile')||jsonb_build_object('enrollmentId',g.enrollment_id),entry->>'prompt',entry->>'state',entry->>'work',(entry->>'elapsedMinutes')::integer,entry->>'allowedTools',entry->>'usedTools');
  r:=jsonb_build_object('goalId',g.id,'revision',g.revision,'baselineId',bid,'entryMethod','self_reported_manual');
 END IF;
 INSERT INTO public.learn_goal_commands VALUES(actor,p->>'requestId',h,g.id,r);INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)VALUES(actor,'goal.'||a,g.id);RETURN r;
END $$;
$definition$;
 END IF;
END $replay$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_goal_export()RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$DECLARE actor text:=current_setting('learn.actor_id',true);BEGIN
 PERFORM public.learn_assert_actor();IF current_setting('learn.surface',true)IS DISTINCT FROM'account'OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active)THEN RAISE EXCEPTION'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('plans',(SELECT coalesce(jsonb_agg(public.learn_goal_data(g.id)ORDER BY g.id),'[]')FROM public.learn_goals g WHERE g.user_id=actor AND NOT g.deleted),'baselines',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'seq',b.seq,'goalId',b.goal_id,'goalRevision',b.goal_revision,'goalSnapshot',b.goal_snapshot,'prompt',b.prompt,'state',b.state,'work',b.work,'elapsedMinutes',b.elapsed_minutes,'allowedTools',b.allowed_tools,'usedTools',b.used_tools,'entryMethod',b.entry_method,'createdAt',b.created_at)ORDER BY b.seq),'[]')FROM public.learn_goal_baselines b JOIN public.learn_goals g ON g.id=b.goal_id WHERE g.user_id=actor AND NOT g.deleted));
END $$;
$definition$;
 END IF;
END $replay$;
-- Soft deletion preserves the30-day restore window. Physical privacy purge
-- clears original work/snapshots and commands, without blocking account erasure.
CREATE OR REPLACE FUNCTION public.learn_goal_plan_purge()RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NEW.deleted AND NEW.objective=''THEN DELETE FROM public.learn_goal_baselines WHERE goal_id=NEW.id;DELETE FROM public.learn_goal_plans WHERE goal_id=NEW.id;UPDATE public.learn_goal_commands SET digest='',response='{}'WHERE goal_id=NEW.id;END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_goal_plan_purge ON public.learn_goals;
CREATE TRIGGER learn_goal_plan_purge AFTER UPDATE ON public.learn_goals FOR EACH ROW EXECUTE FUNCTION public.learn_goal_plan_purge();
DO $$DECLARE t text;f record;BEGIN
 FOREACH t IN ARRAY ARRAY['learn_goal_plans','learn_goal_baselines','learn_goal_commands']LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',t);EXECUTE format('DROP TRIGGER IF EXISTS learn_security_journal ON public.%I',t);EXECUTE format('CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_security_record()',t);END LOOP;
 FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN('learn_goal_actor','learn_goal_data','learn_goal_index','learn_goal_detail','learn_goal_command','learn_goal_export','learn_goal_plan_purge')LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.signature);END LOOP;
END $$;
COMMIT;
