BEGIN;

CREATE TABLE public.learn_assessment_plans (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  enrollment_id text NOT NULL REFERENCES public.learn_enrollments(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES public.learn_mock_attempts(id) ON DELETE CASCADE,
  source_log bigint,
  point_id text NOT NULL,
  goal_id text REFERENCES public.learn_goals(id),
  generation text,
  revision bigint NOT NULL DEFAULT 1,
  state text NOT NULL CHECK(state IN ('scheduled','paused','replan_pending','cancelled','declined')),
  due_at timestamptz,
  timezone text,
  last_command text NOT NULL,
  UNIQUE(owner_id,enrollment_id,source_id,point_id),
  CHECK((state='declined')=(goal_id IS NULL)),
  CHECK((state='declined')=(due_at IS NULL))
);
CREATE INDEX learn_assessment_plan_source ON public.learn_assessment_plans(source_id);
CREATE TABLE public.learn_assessment_retests (
  plan_id uuid NOT NULL REFERENCES public.learn_assessment_plans(id) ON DELETE CASCADE,
  revision bigint NOT NULL,
  source_id uuid NOT NULL,
  session_id uuid NOT NULL UNIQUE REFERENCES public.learn_practice_sessions(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  seen integer NOT NULL CHECK(seen BETWEEN 0 AND 5),
  completed_at timestamptz,
  interval_seconds bigint,
  score integer CHECK(score BETWEEN 0 AND 5),
  PRIMARY KEY(plan_id,revision)
);
ALTER TABLE public.learn_assessment_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_assessment_retests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_assessment_plans,public.learn_assessment_retests FROM PUBLIC;

CREATE FUNCTION public.learn_assessment_plan_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.validity<>'valid' THEN
    UPDATE public.learn_assessment_plans SET state='replan_pending',revision=revision+1
      WHERE source_id=NEW.attempt_id AND state IN ('scheduled','paused');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_assessment_plan_fence AFTER INSERT ON public.learn_mock_validity_log
  FOR EACH ROW EXECUTE FUNCTION public.learn_assessment_plan_fence();

CREATE FUNCTION public.learn_assessment_plan_current(p public.learn_assessment_plans,p_now timestamptz)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.learn_mock_attempts a JOIN public.learn_enrollments e ON e.id=a.enrollment_id
    JOIN public.learn_goals g ON g.id=p.goal_id JOIN public.learn_accounts u ON u.user_id=a.owner_id
    WHERE a.id=p.source_id AND a.owner_id=p.owner_id AND e.user_id=p.owner_id AND u.active
      AND e.id=p.enrollment_id AND e.active AND p_now>=e.valid_from AND p_now<e.valid_until
      AND e.valid_until>=a.closed_at AND g.user_id=p.owner_id AND g.enrollment_id=e.id AND NOT g.deleted
      AND a.validity='valid' AND p.generation=public.learn_qa_generation(e.id,a.subject_id)
      AND p.source_log=(SELECT max(l.id) FROM public.learn_mock_validity_log l WHERE l.attempt_id=a.id)
      AND NOT EXISTS(SELECT 1 FROM public.learn_mock_blocks b WHERE public.learn_mock_block_matches(a,b))
  )
$$;

CREATE FUNCTION public.learn_assessment_plan_view(p public.learn_assessment_plans,p_now timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object('id',p.id,'source',jsonb_build_object('kind','assessment','id',p.source_id),
    'pointId',p.point_id,'goalId',p.goal_id,'revision',p.revision,'dueAt',p.due_at,'timezone',p.timezone,
    'state',CASE WHEN p.state NOT IN ('scheduled','paused') THEN p.state
      WHEN NOT public.learn_assessment_plan_current(p,p_now) THEN 'replan_pending'
      WHEN r.completed_at IS NOT NULL THEN 'recorded'
      WHEN p.state='scheduled' AND p.due_at<=p_now THEN 'due'
      ELSE p.state END,
    'result',CASE WHEN r.session_id IS NOT NULL AND public.learn_assessment_plan_current(p,p_now)
      AND p.state='scheduled' THEN jsonb_build_object('sessionId',r.session_id,'seen',r.seen,
        'startedAt',r.started_at,'completedAt',r.completed_at,'intervalSeconds',r.interval_seconds,'score',r.score) END)
  FROM (SELECT 1) seed LEFT JOIN public.learn_assessment_retests r ON r.plan_id=p.id AND r.revision=p.revision
$$;

-- These candidates are scoped to the current, pinned practice manifest. Prior
-- exposure includes previously delivered questions even without a saved answer.
CREATE FUNCTION public.learn_assessment_candidates(p_actor text,p_subject text,p_point text,p_spec text)
RETURNS TABLE(ref jsonb,seen boolean,revision bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT x.ref,EXISTS(SELECT 1 FROM public.learn_practice_sessions s
      WHERE s.owner_id=p_actor AND s.subject_id=p_subject AND s.refs @> jsonb_build_array(jsonb_build_object('id',q.id))),
    b.revision
  FROM (SELECT * FROM public.learn_question_blueprints WHERE subject_id=p_subject ORDER BY revision DESC LIMIT 1) b
  CROSS JOIN LATERAL jsonb_array_elements(b.manifest->'practice') x(ref)
  JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=x.ref->>'id'
    AND q.revision=(x.ref->>'revision')::bigint
  WHERE b.spec_digest=p_spec AND b.source_digest=public.learn_prerequisite_source(p_subject)->>'digest'
    AND q.spec_digest=p_spec AND q.body->>'pool'='practice' AND q.body->>'pointId'=p_point
    AND NOT EXISTS(SELECT 1 FROM public.learn_question_retirements t
      WHERE (t.subject_id,t.id,t.revision)=(q.subject_id,q.id,q.revision))
    AND NOT EXISTS(SELECT 1 FROM public.learn_mock_blocks m WHERE m.scope='question'
      AND m.target=public.learn_mock_question_key(q.subject_id,q.id,q.revision))
$$;

CREATE FUNCTION public.learn_assessment_resources(
  p_subject text,p_context jsonb,p_resources jsonb,p_allowed jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE ref jsonb; study jsonb; step jsonb; output jsonb := '[]';
BEGIN
  FOR ref IN SELECT value FROM jsonb_array_elements(p_resources) LOOP
    IF NOT (p_allowed ? (ref->>'lessonId')) THEN CONTINUE; END IF;
    BEGIN
      PERFORM public.learn_resolve_access('content',ref->>'blockId','read',p_context);
      study := public.learn_study_read(p_subject,ref->>'lessonId',p_context);
    EXCEPTION WHEN insufficient_privilege THEN
      CONTINUE;
    END;
    SELECT value INTO step FROM jsonb_array_elements(study#>'{manifest,steps}')
      WHERE value->>'id'=ref->>'stepId' AND value->>'blockId'=ref->>'blockId';
    output := output || jsonb_build_array(jsonb_build_object('lessonId',ref->>'lessonId',
      'stepId',step->>'id','stepTitle',step->>'title',
      'videoStartMs',CASE WHEN study#>'{manifest,video}' IS NOT NULL THEN step->'startMs' END,
      'videoEndMs',CASE WHEN study#>'{manifest,video}' IS NOT NULL THEN step->'endMs' END));
  END LOOP;
  RETURN output;
END $$;

CREATE FUNCTION public.learn_assessment_due(p jsonb,p_now timestamptz)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE due timestamptz;
BEGIN
  IF coalesce(p->>'dueAt','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?(Z|[+-][0-9]{2}:[0-9]{2})$'
    OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p->>'timezone') THEN
    RAISE EXCEPTION 'INVALID_REVIEW' USING ERRCODE='22023';
  END IF;
  due := (p->>'dueAt')::timestamptz;
  IF due<=p_now OR due AT TIME ZONE (p->>'timezone')<>(p->>'dueAt')::timestamp THEN
    RAISE EXCEPTION 'ASSESSMENT_CONFLICT' USING ERRCODE='23505';
  END IF;
  RETURN due;
END $$;

CREATE FUNCTION public.learn_assessment_remediation(p_source uuid,p jsonb,p_mapping jsonb,p_spec text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := public.learn_goal_actor();
  action text := p->>'action';
  plan_id uuid := (p->>'planId')::uuid;
  a public.learn_mock_attempts;
  plan public.learn_assessment_plans;
  current_view jsonb;
  current_state text;
  current_time_at timestamptz;
  source_log_id bigint;
  study_context jsonb;
  review jsonb;
  points jsonb;
  item jsonb;
  point text;
  course_goal text;
  due timestamptz;
  generation text;
  result public.learn_assessment_retests;
  question_refs jsonb;
  exposed int;
  blueprint bigint;
  command_hash text := public.learn_publish_hash(p);
BEGIN
  IF p_source IS NULL AND p IS NULL THEN
    RETURN (SELECT coalesce(jsonb_agg(public.learn_assessment_plan_view(t,public.learn_mock_now())
      ORDER BY t.due_at DESC NULLS LAST,t.id),'[]') FROM (
        SELECT * FROM public.learn_assessment_plans WHERE owner_id=actor
        ORDER BY (state IN ('cancelled','declined')),due_at DESC NULLS LAST,id LIMIT 100
      ) t);
  END IF;

  IF plan_id IS NOT NULL THEN
    SELECT * INTO plan FROM public.learn_assessment_plans WHERE id=plan_id AND owner_id=actor;
    IF NOT FOUND AND action NOT IN ('confirm','decline') THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
  END IF;
  SELECT * INTO a FROM public.learn_mock_attempts
    WHERE id=coalesce(p_source,plan.source_id) AND owner_id=actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  -- Same order as mock delivery and practice writes. A plan can only rebind
  -- to a new valid assessment in its original enrollment.
  IF plan.id IS NOT NULL AND plan.enrollment_id<>a.enrollment_id THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF p IS NOT NULL THEN
    PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR SHARE;
    -- A tuple version fences concurrent confirmations in repeatable read even
    -- when different source IDs would not collide on the unique key.
    UPDATE public.learn_accounts SET user_id=user_id WHERE user_id=actor AND active;
    IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
    PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;
  END IF;
  a := public.learn_mock_lock(a.id);
  IF a.id IS NULL OR a.owner_id<>actor THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  current_time_at := public.learn_mock_now();
  a := public.learn_mock_settle(a,current_time_at,false);
  IF plan_id IS NOT NULL THEN
    SELECT * INTO plan FROM public.learn_assessment_plans WHERE id=plan_id AND owner_id=actor FOR UPDATE;
    IF FOUND THEN
      current_view := public.learn_assessment_plan_view(plan,current_time_at);
      current_state := current_view->>'state';
      IF plan.last_command=command_hash AND action<>'start' THEN RETURN current_view; END IF;
      IF action IN ('confirm','decline') OR plan.revision IS DISTINCT FROM (p->>'expectedRevision')::bigint THEN
        RETURN jsonb_build_object('conflict',true,'plan',current_view);
      END IF;
    END IF;
  END IF;
  IF action='cancel' AND current_state NOT IN ('recorded','cancelled','declined') THEN
    UPDATE public.learn_assessment_plans SET state='cancelled',revision=revision+1,last_command=command_hash
      WHERE id=plan.id RETURNING * INTO plan;
    RETURN public.learn_assessment_plan_view(plan,current_time_at);
  END IF;

  study_context := jsonb_build_object('kind','self_paced','enrollmentId',a.enrollment_id);
  generation := public.learn_qa_generation(a.enrollment_id,a.subject_id);
  IF action IN ('pause','postpone','resume','start') THEN
    IF current_state NOT IN ('scheduled','paused','due','recorded') THEN
      RETURN jsonb_build_object('conflict',true,'plan',current_view);
    END IF;
    -- Confirm access against the same learner graph before scheduling or opening a session.
    IF public.learn_prerequisite_view(a.subject_id,study_context)->>'status' IS DISTINCT FROM 'ready' THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
    IF action='start' AND current_state IN ('due','recorded') THEN
      SELECT * INTO result FROM public.learn_assessment_retests t WHERE t.plan_id=plan.id AND t.revision=plan.revision;
      IF NOT FOUND THEN
        SELECT jsonb_agg(c.ref ORDER BY c.seen,c.ref->>'id'),count(*) FILTER(WHERE c.seen),max(c.revision)
          INTO question_refs,exposed,blueprint FROM (
            SELECT * FROM public.learn_assessment_candidates(actor,a.subject_id,plan.point_id,p_spec)
            ORDER BY seen,ref->>'id' LIMIT 5
          ) c;
        IF jsonb_array_length(question_refs) IS DISTINCT FROM 5 THEN
          RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
        END IF;
        INSERT INTO public.learn_practice_sessions(id,subject_id,enrollment_id,owner_id,access_generation,
          blueprint_revision,mode,target,refs,rules)
        VALUES(gen_random_uuid(),a.subject_id,a.enrollment_id,actor,generation,blueprint,'focused',plan.point_id,
          question_refs,'{"version":1,"pointsPerCorrect":1,"multipleChoice":"all-or-nothing"}') RETURNING id INTO result.session_id;
        INSERT INTO public.learn_assessment_retests(plan_id,revision,source_id,session_id,started_at,seen)
          VALUES(plan.id,plan.revision,a.id,result.session_id,current_time_at,exposed);
      END IF;
      RETURN jsonb_build_object('sessionId',result.session_id,'enrollmentId',a.enrollment_id,'planId',plan.id);
    ELSIF (action='pause' AND current_state IN ('scheduled','due'))
      OR (action='resume' AND current_state='paused') OR (action='postpone' AND current_state IN ('scheduled','due')) THEN
      due := CASE WHEN action='pause' THEN plan.due_at ELSE public.learn_assessment_due(p,current_time_at) END;
      IF action='postpone' AND due<=plan.due_at THEN
        RAISE EXCEPTION 'ASSESSMENT_CONFLICT' USING ERRCODE='23505';
      END IF;
      UPDATE public.learn_assessment_plans SET state=CASE WHEN action='pause' THEN 'paused' ELSE 'scheduled' END,
        due_at=due,timezone=coalesce(p->>'timezone',plan.timezone),revision=revision+1,last_command=command_hash
        WHERE id=plan.id RETURNING * INTO plan;
      RETURN public.learn_assessment_plan_view(plan,current_time_at);
    END IF;
    RETURN jsonb_build_object('conflict',true,'plan',current_view);
  END IF;

  points := (SELECT jsonb_object_agg(key,(SELECT jsonb_agg(ref->>'lessonId') FROM jsonb_array_elements(value->'resources') ref))
    FROM jsonb_each(p_mapping));
  review := public.learn_mock_report(a.id,true,NULL,points,p_spec);
  IF review IS NULL THEN RETURN jsonb_build_object('conflict',true); END IF;
  point := coalesce(plan.point_id,p->>'pointId');
  IF p IS NULL THEN
    RETURN jsonb_build_object('source',jsonb_build_object('kind','assessment','id',a.id),'enrollmentId',a.enrollment_id,
      'goals',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'objective',objective) ORDER BY id),'[]')
        FROM public.learn_goals WHERE user_id=actor AND enrollment_id=a.enrollment_id AND NOT deleted),
      'plans',(SELECT coalesce(jsonb_agg(public.learn_assessment_plan_view(t,current_time_at) ORDER BY t.id),'[]')
        FROM public.learn_assessment_plans t WHERE t.owner_id=actor AND t.enrollment_id=a.enrollment_id
          AND (t.source_id=a.id OR public.learn_assessment_plan_view(t,current_time_at)->>'state'
            IN ('scheduled','due','paused','replan_pending'))),
      'suggestions',(SELECT coalesce(jsonb_agg(jsonb_build_object('pointId',g.id,'label',p_mapping->g.id->>'label',
        'wrong',g.wrong,'blank',g.blank,'available',c.available,'unseen',c.unseen,
        'resources',public.learn_assessment_resources(a.subject_id,study_context,p_mapping->g.id->'resources',g.lessons)
        ) ORDER BY g.id),'[]')
        FROM (SELECT x->>'pointId' id,count(*) FILTER(WHERE x->'selected'<>'[]') wrong,
          count(*) FILTER(WHERE x->'selected'='[]') blank,
          jsonb_agg(x->'lessonIds')->0 AS lessons
          FROM jsonb_array_elements(review->'items') x WHERE x->>'canDrill'='true' GROUP BY x->>'pointId') g
        CROSS JOIN LATERAL (SELECT count(*) available,count(*) FILTER(WHERE NOT c.seen) unseen
          FROM public.learn_assessment_candidates(actor,a.subject_id,g.id,p_spec) c) c));
  END IF;
  SELECT x INTO item FROM jsonb_array_elements(review->'items') x
    WHERE x->>'pointId'=point AND x->>'canDrill'='true' LIMIT 1;
  IF item IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  SELECT max(id) INTO source_log_id FROM public.learn_mock_validity_log WHERE attempt_id=a.id;
  IF action='confirm' AND EXISTS(SELECT 1 FROM public.learn_assessment_plans t
    WHERE t.owner_id=actor AND t.enrollment_id=a.enrollment_id AND t.point_id=point
      AND public.learn_assessment_plan_view(t,current_time_at)->>'state' IN ('scheduled','due','paused','replan_pending'))
  THEN RETURN jsonb_build_object('conflict',true); END IF;
  IF action IN ('confirm','replan') THEN
    IF (SELECT count(*) FROM public.learn_assessment_candidates(actor,a.subject_id,point,p_spec))<5 THEN
      RAISE EXCEPTION 'PRACTICE_CONFLICT' USING ERRCODE='23505';
    END IF;
    due := public.learn_assessment_due(p,current_time_at);
    course_goal := coalesce(plan.goal_id,p#>>'{goal,id}');
    IF action='confirm' AND course_goal IS NULL THEN
      course_goal := public.learn_goal_command(jsonb_build_object('action','create','requestId',plan_id::text,
        'enrollmentId',a.enrollment_id,'profile',jsonb_build_object('objective',p#>>'{goal,objective}',
          'minutesPerWeek',NULL,'scenario','','audience','','deliverable','','criteria','','timeNotes','')))->>'goalId';
    END IF;
    PERFORM 1 FROM public.learn_goals WHERE id=course_goal AND user_id=actor
      AND enrollment_id=a.enrollment_id AND NOT deleted FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  END IF;
  IF action IN ('confirm','decline') THEN
    INSERT INTO public.learn_assessment_plans(id,owner_id,enrollment_id,source_id,source_log,point_id,goal_id,generation,
      state,due_at,timezone,last_command)
      VALUES(plan_id,actor,a.enrollment_id,a.id,source_log_id,point,course_goal,generation,
        CASE WHEN action='confirm' THEN 'scheduled' ELSE 'declined' END,due,p->>'timezone',command_hash)
      RETURNING * INTO plan;
  ELSIF action='replan' AND current_state='replan_pending' THEN
    UPDATE public.learn_assessment_plans SET source_id=a.id,source_log=source_log_id,generation=public.learn_qa_generation(a.enrollment_id,a.subject_id),
      due_at=due,timezone=p->>'timezone',state='scheduled',revision=revision+1,last_command=command_hash
      WHERE id=plan.id RETURNING * INTO plan;
  ELSE
    RETURN jsonb_build_object('conflict',true,'plan',current_view);
  END IF;
  RETURN public.learn_assessment_plan_view(plan,current_time_at);
END $$;

CREATE FUNCTION public.learn_assessment_answer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  r public.learn_assessment_retests;
  p public.learn_assessment_plans;
  a public.learn_mock_attempts;
  now_at timestamptz;
  correct_count integer;
BEGIN
  SELECT * INTO r FROM public.learn_assessment_retests WHERE session_id=NEW.session_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT * INTO p FROM public.learn_assessment_plans WHERE id=r.plan_id;
  now_at := public.learn_mock_now();
  IF p.revision<>r.revision OR p.state<>'scheduled' OR NOT public.learn_assessment_plan_current(p,now_at)
    OR EXISTS(SELECT 1 FROM public.learn_practice_sessions s CROSS JOIN LATERAL jsonb_array_elements(s.refs) x
      JOIN public.learn_mock_blocks m ON m.scope='question' AND
        m.target=public.learn_mock_question_key(s.subject_id,x->>'id',(x->>'revision')::bigint)
      WHERE s.id=NEW.session_id) THEN
    RAISE EXCEPTION 'ASSESSMENT_CONFLICT' USING ERRCODE='23505';
  END IF;
  IF NEW.position=5 THEN
    SELECT * INTO a FROM public.learn_mock_attempts WHERE id=r.source_id;
    SELECT count(*) FILTER(WHERE correct) INTO correct_count FROM public.learn_practice_answers WHERE session_id=NEW.session_id;
    UPDATE public.learn_assessment_retests SET completed_at=now_at,
      interval_seconds=floor(extract(epoch FROM now_at-a.closed_at)),score=correct_count
      WHERE session_id=NEW.session_id AND completed_at IS NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER learn_assessment_answer AFTER INSERT ON public.learn_practice_answers
  FOR EACH ROW EXECUTE FUNCTION public.learn_assessment_answer();

REVOKE ALL ON FUNCTION public.learn_assessment_plan_fence(),
  public.learn_assessment_plan_current(public.learn_assessment_plans,timestamptz),
  public.learn_assessment_plan_view(public.learn_assessment_plans,timestamptz),
  public.learn_assessment_candidates(text,text,text,text),
  public.learn_assessment_resources(text,jsonb,jsonb,jsonb),
  public.learn_assessment_due(jsonb,timestamptz),
  public.learn_assessment_remediation(uuid,jsonb,jsonb,text),
  public.learn_assessment_answer() FROM PUBLIC;
COMMIT;
