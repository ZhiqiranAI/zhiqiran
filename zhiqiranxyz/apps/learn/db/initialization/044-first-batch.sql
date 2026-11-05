-- Forward-only first-release boundary. The web and worker identities cannot register content or audiences.
BEGIN;

CREATE TABLE public.learn_first_batch_offerings (
  offering_id text PRIMARY KEY REFERENCES public.learn_offerings(id),
  content_digest text NOT NULL CHECK(content_digest ~ '^[a-f0-9]{64}$'),
  review_ref text NOT NULL CHECK(length(btrim(review_ref)) BETWEEN 1 AND 200),
  valid_until timestamptz NOT NULL
);
CREATE TABLE public.learn_first_batch_audience (
  offering_id text NOT NULL REFERENCES public.learn_first_batch_offerings(offering_id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES public.learn_accounts(user_id) ON UPDATE CASCADE,
  valid_until timestamptz NOT NULL,
  PRIMARY KEY(offering_id,user_id)
);
ALTER TABLE public.learn_first_batch_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_first_batch_audience ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_first_batch_offerings,public.learn_first_batch_audience FROM PUBLIC;

CREATE FUNCTION public.learn_first_batch_enforced() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT (current_setting('learn.runtime_mode',true) IS DISTINCT FROM 'real'
    AND EXISTS(SELECT 1 FROM public.learn_runtime_boundary WHERE id AND allow_local_controlled))
$$;

CREATE FUNCTION public.learn_first_batch_subject(p_subject text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT public.learn_first_batch_enforced() OR coalesce(lower(p_subject) !~ '^adp-fde($|[._-])',true)
$$;

CREATE FUNCTION public.learn_first_batch_offering(p_offering text,p_learner text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT public.learn_first_batch_enforced() OR EXISTS (
    SELECT 1 FROM public.learn_offerings o
    JOIN public.learn_first_batch_offerings f ON f.offering_id=o.id
    JOIN public.learn_subjects s ON s.id=o.subject_id AND s.current_digest=f.content_digest
    JOIN public.learn_current_courses c ON c.subject_id=s.id AND c.content_digest=f.content_digest
    WHERE o.id=p_offering AND o.mode='self_paced_online'
      AND public.learn_first_batch_subject(o.subject_id)
      AND f.valid_until>statement_timestamp()
      AND NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
      AND (p_learner IS NULL OR EXISTS (
        SELECT 1 FROM public.learn_first_batch_audience a JOIN public.learn_accounts u ON u.user_id=a.user_id AND u.active
        WHERE a.offering_id=o.id AND a.user_id=p_learner AND a.valid_until>statement_timestamp()
      ))
  )
$$;

CREATE FUNCTION public.learn_first_batch_context(p_subject text,p_context jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT public.learn_first_batch_subject(p_subject)
    AND (NOT public.learn_first_batch_enforced() OR p_context->>'kind' IS DISTINCT FROM 'self_paced' OR EXISTS(
      SELECT 1 FROM public.learn_enrollments e WHERE e.id=p_context->>'enrollmentId'
        AND e.subject_id=p_subject AND e.mode='self_paced_online'
        AND e.user_id=current_setting('learn.actor_id',true)
        AND public.learn_first_batch_offering(e.offering_id,e.user_id)
    ))
$$;

CREATE FUNCTION public.learn_first_batch_attempt(p_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT EXISTS(SELECT 1 FROM public.learn_attempts a
    WHERE a.id=p_id AND NOT public.learn_first_batch_subject(a.subject_id))
$$;

CREATE FUNCTION public.learn_first_batch_enrollment(p_id text,p_check_audience boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT EXISTS(SELECT 1 FROM public.learn_enrollments e WHERE e.id=p_id
    AND (NOT public.learn_first_batch_subject(e.subject_id) OR (p_check_audience AND e.mode='self_paced_online'
      AND NOT public.learn_first_batch_offering(e.offering_id,e.user_id))))
$$;

CREATE FUNCTION public.learn_first_batch_filter(p_items jsonb,p_kind text,p_key text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT coalesce(jsonb_agg(v ORDER BY n),'[]')
  FROM jsonb_array_elements(p_items) WITH ORDINALITY x(v,n)
  WHERE CASE p_kind
    WHEN 'attempt' THEN public.learn_first_batch_attempt(v->>p_key)
    WHEN 'subject' THEN public.learn_first_batch_subject(v->>p_key)
    WHEN 'enrollment' THEN public.learn_first_batch_enrollment(v->>p_key,false)
    WHEN 'audience' THEN public.learn_first_batch_enrollment(v->>p_key,true)
    WHEN 'goal' THEN NOT EXISTS(SELECT 1 FROM public.learn_goals g WHERE g.id=v->>p_key
      AND NOT public.learn_first_batch_enrollment(g.enrollment_id,false))
    WHEN 'asset' THEN NOT EXISTS(SELECT 1 FROM public.learn_attempt_files f WHERE f.id=v->>p_key
      AND NOT public.learn_first_batch_attempt(f.attempt_id))
    ELSE false END
$$;

-- An older snapshot carries an older audience. Require an explicit new admission after recovery.
CREATE FUNCTION public.learn_first_batch_stop() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.quarantined THEN DELETE FROM public.learn_first_batch_offerings; END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_first_batch_stop AFTER UPDATE OF quarantined ON public.learn_recovery_boundary
  FOR EACH ROW EXECUTE FUNCTION public.learn_first_batch_stop();

-- The established course/read and resource authorization paths already call this predicate.
CREATE OR REPLACE FUNCTION public.learn_controlled_allowed(p_subject text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT public.learn_first_batch_subject(p_subject) AND (
    NOT EXISTS(SELECT 1 FROM public.learn_controlled_courses WHERE subject_id=p_subject) OR
    (current_setting('learn.runtime_mode',true)='fixture'
      AND EXISTS(SELECT 1 FROM public.learn_runtime_boundary WHERE id AND allow_local_controlled)
      AND EXISTS(SELECT 1 FROM public.learn_controlled_courses c JOIN public.learn_course_source_imports s
        ON s.subject_id=c.source_subject_id WHERE c.subject_id=p_subject AND s.manifest_digest=c.source_digest))
  )
$$;

-- Replace the narrow SQL facades together. This list is migration code, not caller input.
-- Original functions remain private so a runtime role cannot call around a guard.
DO $migration$
DECLARE
  item record; original oid; routine record; private_name text; args text; call_args text;
  invocation text; body text; grant_row record;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('learn_certification_inventory(text)', '@cert'),
    ('learn_question_bank(text,text)', '@cert'), ('learn_question_write(text,jsonb,bigint,text)', '@cert'),
    ('learn_question_stem_conflicts(text,jsonb)', '@cert'), ('learn_question_transition(text,jsonb,text,text)', '@cert'),
    ('learn_blueprint_candidates(text,jsonb,text)', '@cert'), ('learn_blueprint_publish(text,bigint,text,jsonb,jsonb)', '@cert'),
    ('learn_blueprint_read(text,bigint)', '@cert'), ('learn_retire_question_revision(text,text,bigint)', '@cert'),
    ('learn_question_impact(text,text,bigint)', '@cert'), ('learn_question_correct(text,text,bigint,uuid,text)', '@cert'),
    ('learn_question_feedback_command(text,uuid,jsonb,text)', '@cert'), ('learn_certification_drill(uuid)', '@cert'),
    ('learn_practice_questions(text,jsonb,text)', '@cert'), ('learn_practice_session(text,jsonb,uuid,jsonb,jsonb,text)', '@cert'),
    ('learn_practice_report(text,jsonb,uuid)', '@cert'), ('learn_practice_review(text,jsonb,jsonb,jsonb,text)', '@cert'),
    ('learn_mock_snapshot(text,jsonb,uuid,text,jsonb,text,bigint)', '@cert'),
    ('learn_mock_delivery(text,jsonb,uuid,jsonb)', '@cert'), ('learn_mock_report(uuid,boolean,jsonb,jsonb,text)', '@cert'),
    ('learn_assessment_remediation(uuid,jsonb,jsonb,text)', '@cert'),
    ('learn_mock_sweep()', 'IF public.learn_first_batch_enforced() THEN RETURN false; END IF;'),
    ('learn_assessment_export()', $guard$IF public.learn_first_batch_enforced() THEN
      PERFORM public.learn_assert_actor();
      PERFORM public.learn_first_batch_assert(current_setting('learn.surface',true)='account');
      RETURN '{"reports":[],"plans":[]}'::jsonb;
    END IF;$guard$),
    ('learn_publish_can_read(text)', 'IF NOT public.learn_first_batch_subject($1) THEN RETURN false; END IF;'),
    ('learn_publish_capability(text,text)', 'IF NOT public.learn_first_batch_subject($1) THEN RETURN false; END IF;'),
    ('learn_import_course_sources(jsonb,text,text,jsonb,text,text)', $guard$PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject($1#>>'{subject,id}'));$guard$),
    ('learn_people_allowed(text,text)',  'IF NOT public.learn_first_batch_subject($1) THEN RETURN false; END IF;'),
    ('learn_import_course(jsonb,text,text)', $guard$PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject($1#>>'{subject,id}'));$guard$),
    ('learn_prepare_publish(text,text,text,jsonb,text,text)', '@subject'),
    ('learn_review_publish(text,text,text,text,text,boolean,text)', '@candidate'),
    ('learn_publish_subject(text,text,text,text,text,bigint)', '@candidate'),
    ('learn_study_admin(text)', '@subject'), ('learn_prerequisite_admin(text)', '@subject'),
    ('learn_read_current_course(text,jsonb)', 'PERFORM public.learn_first_batch_assert(public.learn_first_batch_context($1,$2));'),
    ('learn_prerequisite_allowed(text,text,jsonb)', 'IF NOT public.learn_first_batch_context($1,$3) THEN RETURN false; END IF;'),
    ('learn_prerequisite_task(text,text,jsonb)', 'PERFORM public.learn_first_batch_assert(public.learn_first_batch_context($1,$3));'),
    ('learn_qa_generation(text,text)', $guard$IF NOT public.learn_first_batch_context($2,jsonb_build_object('kind','self_paced','enrollmentId',$1)) THEN RETURN NULL; END IF;$guard$),
    ('learn_resolve_access_base(text,text,text,jsonb)', $guard$
      PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject(
        CASE $1 WHEN 'content' THEN (SELECT subject_id FROM public.learn_content_items WHERE id=$2)
          WHEN 'object' THEN (SELECT subject_id FROM public.learn_assets WHERE id=$2) END)
        AND public.learn_first_batch_context(
          (SELECT subject_id FROM public.learn_enrollments WHERE id=$4->>'enrollmentId'),$4)
        AND public.learn_first_batch_subject(
          (SELECT subject_id FROM public.learn_access_bindings WHERE id=$4->>'bindingId')));
    $guard$),
    ('learn_self_available(text)', $guard$
      IF NOT public.learn_first_batch_offering($1,CASE WHEN current_setting('learn.surface',true)='learner'
        THEN current_setting('learn.actor_id',true) END) THEN RETURN false; END IF;
    $guard$),
    ('learn_self_command(jsonb,text)', $guard$
      IF $1->>'action' IS DISTINCT FROM 'revoke' THEN
        PERFORM public.learn_first_batch_assert(public.learn_first_batch_offering($1->>'offeringId',$1->>'userId'));
      END IF;
    $guard$),
    ('learn_self_index(boolean)', $project$@project
      RETURN jsonb_set(data,'{offerings}',(SELECT coalesce(jsonb_agg(v ORDER BY n),'[]')
        FROM jsonb_array_elements(data->'offerings') WITH ORDINALITY x(v,n)
        WHERE public.learn_first_batch_offering(v->>'id',CASE WHEN NOT $1 THEN current_setting('learn.actor_id',true) END)));
    $project$),
    ('learn_workspace_summary()', $project$@project
      RETURN data||jsonb_build_object('selfPaced',(SELECT count(*) FROM public.learn_enrollments e
        WHERE e.user_id=current_setting('learn.actor_id',true) AND e.mode='self_paced_online'
          AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp()
          AND public.learn_first_batch_offering(e.offering_id,e.user_id)),
        'personalGoals',(SELECT count(*) FROM public.learn_goals g
          WHERE g.user_id=current_setting('learn.actor_id',true) AND NOT g.deleted
            AND public.learn_first_batch_enrollment(g.enrollment_id,false)));
    $project$),
    ('learn_my_classes()', $project$@project
      RETURN jsonb_build_object('learner',public.learn_first_batch_filter(data->'learner','subject','subjectId'),
        'teacher',public.learn_first_batch_filter(data->'teacher','subject','subjectId'));
    $project$),
    ('learn_goal_index(text)', $project$@project
      RETURN data||jsonb_build_object('courses',public.learn_first_batch_filter(data->'courses','audience','enrollmentId'),
        'goals',public.learn_first_batch_filter(data->'goals','goal','id'));
    $project$),
    ('learn_goal_export()', $project$@project
      RETURN jsonb_build_object('plans',public.learn_first_batch_filter(data->'plans','goal','id'),
        'baselines',public.learn_first_batch_filter(data->'baselines','goal','goalId'));
    $project$),
    ('learn_attempt_index(text)', $project$@project
      RETURN jsonb_set(data,'{attempts}',public.learn_first_batch_filter(data->'attempts','attempt','id'));
    $project$),
    ('learn_account_data(boolean)', $project$@project
      data:=data||jsonb_build_object('goals',public.learn_first_batch_filter(data->'goals','goal','id'));
      IF data?'assets' THEN data:=jsonb_set(data,'{assets}',public.learn_first_batch_filter(data->'assets','asset','id')); END IF;
      IF $1 THEN data:=data||jsonb_build_object(
        'enrollments',public.learn_first_batch_filter(data->'enrollments','enrollment','id'),
        'outcomes',public.learn_first_batch_filter(data->'outcomes','enrollment','enrollment_id'),
        'checkpoints',public.learn_first_batch_filter(data->'checkpoints','enrollment','enrollment_id')); END IF;
      RETURN data;
    $project$),
    ('learn_continuation_export()', $project$@project RETURN public.learn_first_batch_filter(data,'enrollment','enrollmentId');$project$),
    ('learn_continuation_lifecycle_export()', $project$@project RETURN public.learn_first_batch_filter(data,'enrollment','enrollmentId');$project$),
    ('learn_prerequisite_account_data()', $project$@project RETURN public.learn_first_batch_filter(data,'enrollment','enrollmentId');$project$),
    ('learn_review_queue(boolean)', $project$@project RETURN public.learn_first_batch_filter(data,'attempt','attemptId');$project$),
    ('learn_attempt_owner(text,boolean)', '@attempt'), ('learn_review_read(text,boolean)', '@attempt'),
    ('learn_review_decide(text,jsonb)', '@attempt'),
    ('learn_review_assignment_valid(text)', 'IF NOT public.learn_first_batch_attempt($1) THEN RETURN false; END IF;'),
    ('learn_review_manage(text)', 'IF NOT public.learn_first_batch_subject($1) THEN RETURN false; END IF;'),
    ('learn_review_context_valid(public.learn_attempts)', 'IF NOT public.learn_first_batch_subject(($1).subject_id) THEN RETURN false; END IF;'),
    ('learn_review_history_allowed(public.learn_attempts)', 'IF NOT public.learn_first_batch_subject(($1).subject_id) THEN RETURN false; END IF;'),
    ('learn_attempt_snapshot(text,text,text,text)', $guard$
      PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject($1) AND public.learn_first_batch_enrollment($2,true));
    $guard$),
    ('learn_goal_command(jsonb)', $guard$
      PERFORM public.learn_first_batch_assert(public.learn_first_batch_enrollment($1->>'enrollmentId',true)
        AND NOT EXISTS(SELECT 1 FROM public.learn_goals g WHERE g.id=$1->>'goalId'
          AND NOT public.learn_first_batch_enrollment(g.enrollment_id,false)));
    $guard$),
    ('learn_goal_detail(text,bigint)', $guard$
      PERFORM public.learn_first_batch_assert(NOT EXISTS(SELECT 1 FROM public.learn_goals g WHERE g.id=$1
        AND NOT public.learn_first_batch_enrollment(g.enrollment_id,false)));
    $guard$),
    ('learn_personal_resource(text)', $guard$
      PERFORM public.learn_first_batch_assert(NOT EXISTS(SELECT 1 FROM public.learn_attempt_files f WHERE f.id=$1
        AND NOT public.learn_first_batch_attempt(f.attempt_id)));
    $guard$),
    ('learn_retest_schedule_command(text,jsonb)', '@attempt'),
    ('learn_first_retest_feedback(text)', '@attempt'), ('learn_confirm_first_retest(text,text,bigint)', '@attempt'),
    ('learn_practice_comparison(text)', '@attempt'),
    ('learn_package_valid(public.learn_package_jobs,boolean)', 'IF NOT public.learn_first_batch_subject(($1).subject_id) THEN RETURN false; END IF;')
  ) AS policy(signature,guard)
  LOOP
    original := to_regprocedure('public.'||item.signature);
    IF original IS NULL THEN RAISE EXCEPTION 'Missing first batch boundary: %',item.signature; END IF;
    SELECT proname,pronargs,prorettype,proretset,provolatile,pg_get_function_arguments(oid) declaration,
      pg_get_function_identity_arguments(oid) identity,pg_get_function_result(oid) result
    INTO STRICT routine FROM pg_proc WHERE oid=original;
    IF routine.proretset THEN RAISE EXCEPTION 'Unexpected set-returning first batch facade: %',item.signature; END IF;
    private_name := routine.proname||'_pre_batch';
    SELECT coalesce(string_agg('$'||i,',' ORDER BY i),'') INTO call_args
      FROM generate_series(1,routine.pronargs::int) i;
    args := routine.identity;
    invocation := format('public.%I(%s)',private_name,call_args);
    body := CASE item.guard
      WHEN '@cert' THEN 'PERFORM public.learn_first_batch_assert(NOT public.learn_first_batch_enforced());'
      WHEN '@subject' THEN 'PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject($1));'
      WHEN '@attempt' THEN 'PERFORM public.learn_first_batch_assert(public.learn_first_batch_attempt($1));'
      WHEN '@candidate' THEN 'PERFORM public.learn_first_batch_assert(public.learn_first_batch_subject((SELECT subject_id FROM public.learn_publish_candidates WHERE id=$1)));'
      ELSE item.guard END;
    IF left(body,8)='@project' THEN
      body := 'DECLARE data jsonb; BEGIN data:='||invocation
        ||'; IF NOT public.learn_first_batch_enforced() THEN RETURN data; END IF; '||substr(body,9)||' END';
    ELSE
      body := 'BEGIN '||body||CASE WHEN routine.result='void'
        THEN ' PERFORM '||invocation||'; RETURN;' ELSE ' RETURN '||invocation||';' END||' END';
    END IF;
    EXECUTE format('ALTER FUNCTION public.%I(%s) RENAME TO %I',routine.proname,args,private_name);
    EXECUTE format('CREATE FUNCTION public.%I(%s) RETURNS %s LANGUAGE plpgsql %s SECURITY DEFINER SET search_path=pg_catalog AS %L',
      routine.proname,routine.declaration,routine.result,CASE WHEN routine.provolatile='s' THEN 'STABLE' ELSE 'VOLATILE' END,body);
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC',routine.proname,args);
    FOR grant_row IN SELECT r.rolname,a.is_grantable FROM pg_proc p
      CROSS JOIN LATERAL aclexplode(p.proacl) a JOIN pg_roles r ON r.oid=a.grantee
      WHERE p.oid=original AND a.grantee<>p.proowner AND a.privilege_type='EXECUTE'
    LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM %I',private_name,args,grant_row.rolname);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO %I%s',routine.proname,args,grant_row.rolname,
        CASE WHEN grant_row.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END);
    END LOOP;
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC',private_name,args);
  END LOOP;
END $migration$;

CREATE FUNCTION public.learn_first_batch_assert(p_allowed boolean) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog AS $$
BEGIN
  IF p_allowed IS DISTINCT FROM true THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.learn_review_escalate() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n int;
BEGIN
  IF EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined) THEN RETURN 0; END IF;
  WITH changed AS (
    UPDATE public.learn_review_assignments q SET escalated_at=public.learn_review_now()
    WHERE q.initial_feedback_at IS NULL AND q.escalated_at IS NULL
      AND q.first_due_at<=public.learn_review_now() AND NOT q.revoked
      AND EXISTS(SELECT 1 FROM public.learn_attempts a
        JOIN public.learn_accounts u ON u.user_id=a.user_id AND u.active
        JOIN public.learn_goals g ON g.id=a.goal_id AND NOT g.deleted
        JOIN public.learn_accounts s ON s.user_id=q.recipient_id AND s.active
        WHERE a.id=q.attempt_id AND a.state='submitted' AND public.learn_first_batch_subject(a.subject_id))
    RETURNING *
  )
  INSERT INTO public.learn_review_notifications SELECT attempt_id,recipient_id,'open',escalated_at
    FROM changed ON CONFLICT(attempt_id) DO NOTHING;
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN n;
END $$;

-- Keep the personal export usable even if an older snapshot contains held attempts.
CREATE OR REPLACE FUNCTION public.learn_attempt_export() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_assert_actor();
  PERFORM public.learn_first_batch_assert(current_setting('learn.surface',true)='account');
  RETURN (SELECT coalesce(jsonb_agg(public.learn_attempt_read(a.id) ORDER BY a.id),'[]')
    FROM public.learn_attempts a JOIN public.learn_goals g ON g.id=a.goal_id
    WHERE a.user_id=current_setting('learn.actor_id',true) AND NOT g.deleted
      AND public.learn_first_batch_subject(a.subject_id));
END $$;

-- Record actual first accepted study work, separately from the date access was granted.
CREATE TABLE public.learn_first_batch_starts (
  enrollment_id text PRIMARY KEY REFERENCES public.learn_enrollments(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL
);
ALTER TABLE public.learn_first_batch_starts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_first_batch_starts FROM PUBLIC;

CREATE FUNCTION public.learn_first_batch_capture_start() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF public.learn_first_batch_enforced() AND current_setting('learn.surface',true)='learner' AND EXISTS (
    SELECT 1 FROM public.learn_enrollments e WHERE e.id=NEW.enrollment_id AND e.mode='self_paced_online'
      AND e.user_id=current_setting('learn.actor_id',true)
      AND public.learn_first_batch_offering(e.offering_id,e.user_id)
  ) THEN
    INSERT INTO public.learn_first_batch_starts VALUES(NEW.enrollment_id,statement_timestamp())
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_first_batch_start AFTER INSERT OR UPDATE OF updated_at ON public.learn_lesson_continuations
  FOR EACH ROW EXECUTE FUNCTION public.learn_first_batch_capture_start();
CREATE TRIGGER learn_first_batch_start AFTER INSERT ON public.learn_attempts
  FOR EACH ROW EXECUTE FUNCTION public.learn_first_batch_capture_start();

CREATE FUNCTION public.learn_first_batch_metrics() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF public.learn_operations_allowed() IS DISTINCT FROM true THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  RETURN (
    WITH eligible AS (
      SELECT e.id,e.user_id FROM public.learn_enrollments e JOIN public.learn_first_batch_audience a
        ON a.offering_id=e.offering_id AND a.user_id=e.user_id
      WHERE e.mode='self_paced_online' AND e.active AND e.valid_from<=statement_timestamp()
        AND e.valid_until>statement_timestamp() AND public.learn_first_batch_offering(e.offering_id,e.user_id)
        AND public.learn_first_batch_subject(e.subject_id)
    ), people AS (
      SELECT e.user_id,min(s.started_at) first_start FROM eligible e
      LEFT JOIN public.learn_first_batch_starts s ON s.enrollment_id=e.id GROUP BY e.user_id
    ), plans AS (
      SELECT r.schedule_state,EXISTS(SELECT 1 FROM public.learn_practice_evidence p WHERE p.plan_id=r.id) recorded
      FROM public.learn_first_retests r JOIN public.learn_attempts a ON a.id=r.attempt_id JOIN eligible e ON e.id=a.enrollment_id
    )
    SELECT jsonb_build_object('learners',(SELECT count(*) FROM people),
      'started',(SELECT count(*) FROM people WHERE first_start IS NOT NULL),
      'startsByDay',(SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.day),'[]') FROM (
        SELECT (first_start AT TIME ZONE 'Asia/Shanghai')::date AS "day",count(*) learners
        FROM people WHERE first_start>=statement_timestamp()-interval '30 days' GROUP BY 1
      ) d),
      'confirmedRetests',(SELECT count(*) FROM plans),
      'scheduledRetests',(SELECT count(*) FROM plans WHERE schedule_state='scheduled' AND NOT recorded),
      'recordedRetests',(SELECT count(*) FROM plans WHERE recorded))
  );
END $$;

REVOKE ALL ON FUNCTION public.learn_first_batch_enforced(),public.learn_first_batch_subject(text),
  public.learn_first_batch_offering(text,text),public.learn_first_batch_context(text,jsonb),public.learn_first_batch_attempt(text),
  public.learn_first_batch_enrollment(text,boolean),public.learn_first_batch_filter(jsonb,text,text),public.learn_first_batch_stop(),public.learn_first_batch_assert(boolean),
  public.learn_first_batch_capture_start(),public.learn_first_batch_metrics() FROM PUBLIC;
COMMIT;
