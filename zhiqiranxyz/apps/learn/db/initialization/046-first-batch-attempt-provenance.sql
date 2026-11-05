-- A personal attempt can inherit a deferred course from its goal even without its own enrollment.
BEGIN;

CREATE OR REPLACE FUNCTION public.learn_first_batch_goal(p_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.learn_goals g WHERE g.id=p_id
      AND NOT public.learn_first_batch_enrollment(g.enrollment_id,false)
  )
$$;

CREATE OR REPLACE FUNCTION public.learn_first_batch_attempt(p_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.learn_attempts a WHERE a.id=p_id
      AND (NOT public.learn_first_batch_subject(a.subject_id) OR NOT public.learn_first_batch_goal(a.goal_id))
  )
$$;

-- Inbox and worker checks receive the attempt row directly, without the owner facade.
CREATE OR REPLACE FUNCTION public.learn_review_context_valid(a public.learn_attempts) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NOT (public.learn_first_batch_subject(a.subject_id) AND public.learn_first_batch_goal(a.goal_id)) THEN
    RETURN false;
  END IF;
  RETURN public.learn_review_context_valid_pre_batch(a);
END $$;

CREATE OR REPLACE FUNCTION public.learn_review_history_allowed(a public.learn_attempts) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NOT (public.learn_first_batch_subject(a.subject_id) AND public.learn_first_batch_goal(a.goal_id)) THEN
    RETURN false;
  END IF;
  RETURN public.learn_review_history_allowed_pre_batch(a);
END $$;

CREATE OR REPLACE FUNCTION public.learn_first_batch_guard_attempt_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_first_batch_assert(public.learn_first_batch_goal(NEW.goal_id));
  RETURN NEW;
END $$;
-- Gate user commands without interfering with historical data replay by recovery operators.
DROP TRIGGER IF EXISTS learn_first_batch_guard_attempt_insert ON public.learn_attempts;
CREATE TRIGGER learn_first_batch_guard_attempt_insert BEFORE INSERT ON public.learn_attempts
  FOR EACH ROW WHEN (current_setting('learn.surface',true)='learner')
  EXECUTE FUNCTION public.learn_first_batch_guard_attempt_insert();

CREATE OR REPLACE FUNCTION public.learn_attempt_index(p_before text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_assert_actor();
  PERFORM public.learn_first_batch_assert(current_setting('learn.surface',true)='learner');
  RETURN jsonb_build_object('attempts',(
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',a.id,'goalId',a.goal_id,'taskId',a.task_id,'state',a.state,
      'mode',public.learn_attempt_course_mode(a.enrollment_id),'createdAt',a.created_at
    ) ORDER BY a.id DESC),'[]')
    FROM (
      SELECT x.* FROM public.learn_attempts x JOIN public.learn_goals g ON g.id=x.goal_id
      WHERE x.user_id=current_setting('learn.actor_id',true) AND NOT g.deleted
        AND (p_before IS NULL OR x.id<p_before) AND public.learn_first_batch_attempt(x.id)
      ORDER BY x.id DESC LIMIT 50
    ) a
  ));
END $$;

CREATE OR REPLACE FUNCTION public.learn_attempt_export() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_assert_actor();
  PERFORM public.learn_first_batch_assert(current_setting('learn.surface',true)='account');
  RETURN (SELECT coalesce(jsonb_agg(public.learn_attempt_read(a.id) ORDER BY a.id),'[]')
    FROM public.learn_attempts a JOIN public.learn_goals g ON g.id=a.goal_id
    WHERE a.user_id=current_setting('learn.actor_id',true) AND NOT g.deleted
      AND public.learn_first_batch_attempt(a.id));
END $$;

REVOKE ALL ON FUNCTION public.learn_first_batch_goal(text),public.learn_first_batch_guard_attempt_insert() FROM PUBLIC;
COMMIT;
