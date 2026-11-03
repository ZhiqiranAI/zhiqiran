BEGIN;
ALTER TABLE public.learn_first_retests
  ADD COLUMN IF NOT EXISTS schedule_state text NOT NULL DEFAULT 'awaiting_schedule'
    CHECK (schedule_state IN ('awaiting_schedule','scheduled','paused','replan_pending','cancelled')),
  ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  ADD COLUMN IF NOT EXISTS variant text,
  ADD COLUMN IF NOT EXISTS assistance_policy text CHECK (assistance_policy IN ('independent','original_limits')),
  ADD COLUMN IF NOT EXISTS due_at timestamptz,
  ADD COLUMN IF NOT EXISTS timezone text,
  ADD COLUMN IF NOT EXISTS last_command_digest text;

CREATE OR REPLACE FUNCTION public.learn_retest_feedback_current(a public.learn_attempts, feedback jsonb)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT coalesce(public.learn_review_context_valid(a)
    AND public.learn_review_history_allowed(a)
    AND feedback->>'currentResult' IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM jsonb_array_elements(feedback->'feedback') r
      WHERE r->>'id'=feedback->>'headId'
        AND r->>'valid'='true'
        AND r->>'historicalOnly' IS DISTINCT FROM 'true'
        AND r->>'method'=feedback->>'requiredKind'
        AND length(btrim(r->>'publicFeedback'))>0
    ), false)
$$;

CREATE OR REPLACE FUNCTION public.learn_first_retest_status(
  a public.learn_attempts, feedback jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  plan public.learn_first_retests;
  eligible boolean;
BEGIN
  SELECT * INTO plan FROM public.learn_first_retests WHERE attempt_id=a.id;
  eligible := public.learn_retest_feedback_current(a,feedback);
  IF plan.id IS NOT NULL THEN
    IF eligible AND plan.review_id=feedback->>'headId'
        AND plan.review_revision=(feedback->>'revision')::bigint THEN
      RETURN jsonb_build_object('state','confirmed','planId',plan.id,'confirmedAt',plan.confirmed_at);
    END IF;
    RETURN jsonb_build_object('state','needs_review');
  END IF;
  IF eligible THEN
    RETURN jsonb_build_object('state','ready','reviewId',feedback->>'headId',
      'reviewRevision',(feedback->>'revision')::bigint);
  END IF;
  RETURN jsonb_build_object('state','unavailable');
END $$;

-- Incrementing the plan revision fences every older delivery, including paused plans.
CREATE OR REPLACE FUNCTION public.learn_retest_review_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF (NEW.revision,NEW.head_id) IS DISTINCT FROM (OLD.revision,OLD.head_id) THEN
    UPDATE public.learn_first_retests SET schedule_state='replan_pending',
      revision=revision+1,last_command_digest=NULL
    WHERE attempt_id=NEW.attempt_id AND schedule_state<>'cancelled';
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_retest_review_fence ON public.learn_review_states;
CREATE TRIGGER learn_retest_review_fence AFTER UPDATE ON public.learn_review_states
FOR EACH ROW EXECUTE FUNCTION public.learn_retest_review_fence();

CREATE OR REPLACE FUNCTION public.learn_retest_erase() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR (NEW.deleted AND NEW.objective='') THEN
    UPDATE public.learn_first_retests p SET variant=NULL,assistance_policy=NULL,
      due_at=NULL,timezone=NULL,last_command_digest=NULL,schedule_state='cancelled',revision=p.revision+1
    FROM public.learn_attempts a WHERE a.id=p.attempt_id AND a.goal_id=OLD.id;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_retest_erase ON public.learn_goals;
CREATE TRIGGER learn_retest_erase AFTER UPDATE ON public.learn_goals
FOR EACH ROW EXECUTE FUNCTION public.learn_retest_erase();

CREATE OR REPLACE FUNCTION public.learn_retest_schedule_view(
  a public.learn_attempts, feedback jsonb, plan public.learn_first_retests
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  eligible boolean := public.learn_retest_feedback_current(a,feedback);
  effective_state text := plan.schedule_state;
BEGIN
  IF plan.id IS NULL THEN RETURN NULL; END IF;
  IF effective_state<>'cancelled' AND (NOT eligible
    OR (plan.review_id,plan.review_revision) IS DISTINCT FROM
       (feedback->>'headId',(feedback->>'revision')::bigint)) THEN
    effective_state := 'replan_pending';
  END IF;
  RETURN jsonb_build_object('planId',plan.id,'revision',plan.revision,'state',effective_state,
    'variant',CASE WHEN eligible THEN plan.variant END,
    'assistance',CASE WHEN eligible THEN plan.assistance_policy END,
    'dueAt',to_char(plan.due_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'timezone',plan.timezone,
    'reviewId',CASE WHEN eligible THEN feedback->>'headId' END,
    'reviewRevision',CASE WHEN eligible THEN (feedback->>'revision')::bigint END,
    'criterion',CASE WHEN eligible THEN a.snapshot->>'rubric' END,
    'originalAssistance',CASE WHEN eligible THEN a.snapshot->>'allowedAssistance' END);
END $$;

CREATE OR REPLACE FUNCTION public.learn_first_retest_feedback(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  feedback jsonb;
  plan public.learn_first_retests;
BEGIN
  a := public.learn_attempt_owner(p_id);
  feedback := public.learn_review_owner_status(p_id);
  SELECT * INTO plan FROM public.learn_first_retests WHERE attempt_id=p_id;
  RETURN feedback || jsonb_build_object('firstRetest',public.learn_first_retest_status(a,feedback),
    'retestSchedule',public.learn_retest_schedule_view(a,feedback,plan));
END $$;

CREATE OR REPLACE FUNCTION public.learn_retest_schedule_command(p_id text, p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  plan public.learn_first_retests;
  feedback jsonb;
  view jsonb;
  action text := p->>'action';
  next_state text;
  due timestamptz;
  command_digest text := public.learn_publish_hash(p);
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  a := public.learn_attempt_owner(p_id);
  PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;
  PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;
  PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;
  PERFORM 1 FROM public.learn_attempts WHERE id=a.id FOR UPDATE;
  a := public.learn_attempt_owner(p_id);
  feedback := public.learn_review_owner_status(p_id);
  SELECT * INTO plan FROM public.learn_first_retests WHERE attempt_id=p_id FOR UPDATE;
  IF NOT FOUND OR plan.id::text IS DISTINCT FROM p->>'planId' THEN
    RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;
  view := public.learn_retest_schedule_view(a,feedback,plan);
  IF plan.last_command_digest=command_digest THEN RETURN view; END IF;
  IF plan.revision IS DISTINCT FROM (p->>'expectedRevision')::bigint
     OR plan.schedule_state='cancelled' THEN
    RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;

  IF action='cancel' THEN
    next_state := 'cancelled';
  ELSIF action='pause' AND view->>'state'='scheduled' THEN
    next_state := 'paused';
  ELSIF action IN ('schedule','replan','resume','postpone') THEN
    IF view->>'reviewId' IS NULL OR view->>'reviewId' IS DISTINCT FROM p->>'reviewId'
       OR (view->>'reviewRevision')::bigint IS DISTINCT FROM (p->>'reviewRevision')::bigint
       OR view->>'state' IS DISTINCT FROM (CASE action
         WHEN 'schedule' THEN 'awaiting_schedule' WHEN 'replan' THEN 'replan_pending'
         WHEN 'resume' THEN 'paused' ELSE 'scheduled' END) THEN
      RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
    END IF;
    IF coalesce(p->>'dueAt','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?(Z|[+-][0-9]{2}:[0-9]{2})$'
       OR NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name=p->>'timezone') THEN
      RAISE EXCEPTION 'INVALID_REVIEW' USING ERRCODE='22023';
    END IF;
    due := (p->>'dueAt')::timestamptz;
    IF due AT TIME ZONE (p->>'timezone') <> (p->>'dueAt')::timestamp
       OR due <= public.learn_review_now()
       OR (action='postpone' AND due <= plan.due_at) THEN
      RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
    END IF;
    IF action IN ('schedule','replan') THEN
      IF length(btrim(coalesce(p->>'variant',''))) NOT BETWEEN 1 AND 2000
         OR p->>'assistance' IS NULL OR p->>'assistance' NOT IN ('independent','original_limits')
         OR lower(btrim(p->>'variant')) IN (
           lower(btrim(a.snapshot->>'instructions')),lower(btrim(a.snapshot#>>'{task,title}'))
         ) THEN
        RAISE EXCEPTION 'INVALID_REVIEW' USING ERRCODE='22023';
      END IF;
      plan.variant := btrim(p->>'variant');
      plan.assistance_policy := p->>'assistance';
    END IF;
    plan.due_at := due;
    plan.timezone := p->>'timezone';
    plan.review_id := p->>'reviewId';
    plan.review_revision := (p->>'reviewRevision')::bigint;
    next_state := 'scheduled';
  ELSE
    RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;

  UPDATE public.learn_first_retests SET schedule_state=next_state,revision=revision+1,
    variant=plan.variant,assistance_policy=plan.assistance_policy,due_at=plan.due_at,
    timezone=plan.timezone,review_id=plan.review_id,review_revision=plan.review_revision,
    last_command_digest=command_digest
  WHERE attempt_id=p_id RETURNING * INTO plan;
  RETURN public.learn_retest_schedule_view(a,feedback,plan);
END $$;

REVOKE ALL ON FUNCTION public.learn_retest_feedback_current(public.learn_attempts,jsonb),
  public.learn_retest_review_fence(),public.learn_retest_erase(),
  public.learn_retest_schedule_view(public.learn_attempts,jsonb,public.learn_first_retests),
  public.learn_retest_schedule_command(text,jsonb) FROM PUBLIC;
COMMIT;
