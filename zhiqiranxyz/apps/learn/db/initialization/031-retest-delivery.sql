BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_retest_todos (
  plan_id uuid NOT NULL REFERENCES public.learn_first_retests(id) ON DELETE CASCADE,
  revision bigint NOT NULL,
  lease uuid NOT NULL,
  lease_until timestamptz NOT NULL,
  delivered_at timestamptz,
  PRIMARY KEY (plan_id,revision)
);
CREATE TABLE IF NOT EXISTS public.learn_practice_evidence (
  source_id text NOT NULL REFERENCES public.learn_attempts(id),
  target_id text NOT NULL UNIQUE REFERENCES public.learn_attempts(id),
  kind text NOT NULL CHECK (kind IN ('retest','transfer')),
  plan_id uuid REFERENCES public.learn_first_retests(id) ON DELETE CASCADE,
  plan_revision bigint,
  variant_digest text,
  PRIMARY KEY (source_id,kind),
  CHECK (source_id<>target_id AND (kind='retest')=(plan_id IS NOT NULL AND plan_revision IS NOT NULL AND variant_digest IS NOT NULL))
);
ALTER TABLE public.learn_retest_todos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_practice_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_retest_todos,public.learn_practice_evidence FROM PUBLIC;
CREATE INDEX IF NOT EXISTS learn_retest_due ON public.learn_first_retests(due_at,id)
  WHERE schedule_state='scheduled';

CREATE OR REPLACE FUNCTION public.learn_retest_delivery_allowed(plan public.learn_first_retests)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT plan.schedule_state='scheduled' AND NOT EXISTS (
    SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined
  ) AND EXISTS (
    SELECT 1 FROM public.learn_attempts a
    JOIN public.learn_review_states s ON s.attempt_id=a.id
    JOIN public.learn_reviews r ON r.id=s.head_id
    WHERE a.id=plan.attempt_id AND s.revision=plan.review_revision AND r.id=plan.review_id
      AND s.current_result IS NOT NULL AND r.valid AND NOT r.historical_only
      AND length(btrim(r.public_feedback))>0
      AND (r.method<>'mentor' OR public.learn_review_assignment_valid(a.id))
      AND (r.receipt_id IS NULL OR EXISTS (
        SELECT 1 FROM public.learn_prerequisite_receipts WHERE id=r.receipt_id AND NOT revoked
      ))
      AND public.learn_review_context_valid(a) AND public.learn_review_history_allowed(a)
  )
$$;

CREATE OR REPLACE FUNCTION public.learn_claim_retest()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  plan public.learn_first_retests;
  now_at timestamptz := public.learn_review_now();
  token uuid := gen_random_uuid();
BEGIN
  -- One claim per tick. A long outage does not replay expired reminders.
  SELECT p.* INTO plan FROM public.learn_first_retests p
  LEFT JOIN public.learn_retest_todos t ON t.plan_id=p.id AND t.revision=p.revision
  WHERE p.schedule_state='scheduled' AND p.due_at BETWEEN now_at-interval '24 hours' AND now_at
    AND t.delivered_at IS NULL AND (t.lease_until IS NULL OR t.lease_until<=now_at)
    AND NOT EXISTS (SELECT 1 FROM public.learn_practice_evidence e WHERE e.plan_id=p.id)
    AND public.learn_retest_delivery_allowed(p)
  ORDER BY p.due_at,p.id LIMIT 1 FOR UPDATE OF p SKIP LOCKED;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.learn_retest_todos(plan_id,revision,lease,lease_until)
    VALUES(plan.id,plan.revision,token,now_at+interval '60 seconds')
  ON CONFLICT(plan_id,revision) DO UPDATE SET lease=excluded.lease,lease_until=excluded.lease_until;
  RETURN jsonb_build_object('planId',plan.id,'revision',plan.revision,'lease',token);
END $$;

CREATE OR REPLACE FUNCTION public.learn_deliver_retest(p_id uuid,p_revision bigint,p_lease uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  plan public.learn_first_retests;
  a public.learn_attempts;
  now_at timestamptz := public.learn_review_now();
BEGIN
  SELECT x.* INTO a FROM public.learn_attempts x
    JOIN public.learn_first_retests p ON p.attempt_id=x.id WHERE p.id=p_id;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;
  PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;
  PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;
  PERFORM 1 FROM public.learn_attempts WHERE id=a.id FOR UPDATE;
  SELECT * INTO plan FROM public.learn_first_retests WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR plan.revision<>p_revision OR NOT public.learn_retest_delivery_allowed(plan)
     OR plan.due_at NOT BETWEEN now_at-interval '24 hours' AND now_at
     OR EXISTS (SELECT 1 FROM public.learn_practice_evidence WHERE plan_id=p_id) THEN RETURN false; END IF;
  UPDATE public.learn_retest_todos SET delivered_at=now_at
    WHERE plan_id=p_id AND revision=p_revision AND lease=p_lease
      AND lease_until>now_at AND delivered_at IS NULL;
  RETURN FOUND;
END $$;

-- A quarantined backup cannot resume a schedule from an older database generation.
CREATE OR REPLACE FUNCTION public.learn_retest_recovery_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.quarantined THEN
    UPDATE public.learn_first_retests SET schedule_state='replan_pending',revision=revision+1,
      last_command_digest=NULL WHERE schedule_state IN ('scheduled','paused');
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_retest_recovery_fence ON public.learn_recovery_boundary;
CREATE TRIGGER learn_retest_recovery_fence AFTER UPDATE ON public.learn_recovery_boundary
FOR EACH ROW WHEN (NEW.quarantined AND NOT OLD.quarantined)
EXECUTE FUNCTION public.learn_retest_recovery_fence();

CREATE OR REPLACE FUNCTION public.learn_retest_enrollment_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE public.learn_first_retests p SET schedule_state='replan_pending',revision=p.revision+1,
    last_command_digest=NULL
  FROM public.learn_attempts a WHERE p.attempt_id=a.id AND a.enrollment_id=NEW.id
    AND p.schedule_state IN ('scheduled','paused');
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_retest_enrollment_fence ON public.learn_enrollments;
CREATE TRIGGER learn_retest_enrollment_fence AFTER UPDATE ON public.learn_enrollments
FOR EACH ROW WHEN (
  (OLD.active AND NOT NEW.active) OR NEW.valid_until<OLD.valid_until
  OR (OLD.valid_until<=statement_timestamp() AND NEW.valid_until>OLD.valid_until)
  OR NEW.valid_from>OLD.valid_from
) EXECUTE FUNCTION public.learn_retest_enrollment_fence();

CREATE OR REPLACE FUNCTION public.learn_retest_todo_view(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  plan public.learn_first_retests;
  linked text;
BEGIN
  a := public.learn_attempt_owner(p_id);
  SELECT * INTO plan FROM public.learn_first_retests WHERE attempt_id=a.id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT target_id INTO linked FROM public.learn_practice_evidence WHERE source_id=a.id AND kind='retest';
  RETURN jsonb_build_object(
    'state',CASE WHEN linked IS NOT NULL THEN 'recorded'
      WHEN NOT public.learn_retest_delivery_allowed(plan) OR plan.due_at>public.learn_review_now() THEN 'inactive'
      WHEN EXISTS (SELECT 1 FROM public.learn_retest_todos t WHERE t.plan_id=plan.id
                    AND t.revision=plan.revision AND t.delivered_at IS NOT NULL) THEN 'open'
      ELSE 'due' END
  );
END $$;

CREATE OR REPLACE FUNCTION public.learn_retest_inbox()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_assert_actor();
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'attemptId',x.attempt_id,'dueAt',x.due_at,'timezone',x.timezone
  ) ORDER BY x.due_at,x.attempt_id),'[]')
  FROM (SELECT p.attempt_id,p.due_at,p.timezone
    FROM public.learn_first_retests p JOIN public.learn_attempts a ON a.id=p.attempt_id
    JOIN public.learn_retest_todos t ON t.plan_id=p.id AND t.revision=p.revision
    WHERE a.user_id=current_setting('learn.actor_id',true) AND t.delivered_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.learn_practice_evidence e WHERE e.plan_id=p.id)
      AND public.learn_retest_delivery_allowed(p)
    ORDER BY p.due_at,p.attempt_id LIMIT 50) x);
END $$;

CREATE OR REPLACE FUNCTION public.learn_record_practice_evidence(p_source text,p_target text,p_kind text,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  b public.learn_attempts;
  plan public.learn_first_retests;
  previous public.learn_practice_evidence;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  a := public.learn_attempt_owner(p_source);
  b := public.learn_attempt_owner(p_target);
  PERFORM 1 FROM public.learn_subjects WHERE id IN(a.subject_id,b.subject_id) ORDER BY id FOR UPDATE;
  PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;
  PERFORM 1 FROM public.learn_enrollments WHERE id IN(a.enrollment_id,b.enrollment_id) ORDER BY id FOR UPDATE;
  PERFORM 1 FROM public.learn_attempts WHERE id IN(a.id,b.id) ORDER BY id FOR UPDATE;
  a := public.learn_attempt_owner(p_source);
  b := public.learn_attempt_owner(p_target);
  IF p_kind NOT IN ('retest','transfer') OR a.id=b.id OR a.goal_id<>b.goal_id
     OR a.state<>'submitted' OR b.state<>'submitted' OR b.submitted_at<a.submitted_at
     OR ((a.submission->'text',a.submission->'links') IS NOT DISTINCT FROM
         (b.submission->'text',b.submission->'links')
       AND ARRAY(SELECT f->>'sha256' FROM jsonb_array_elements(a.submission->'files') f ORDER BY 1)
         = ARRAY(SELECT f->>'sha256' FROM jsonb_array_elements(b.submission->'files') f ORDER BY 1))
     OR NOT public.learn_review_history_allowed(a) OR NOT public.learn_review_history_allowed(b) THEN
    RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;
  SELECT * INTO previous FROM public.learn_practice_evidence WHERE source_id=a.id AND kind=p_kind;
  IF FOUND THEN
    IF previous.target_id<>b.id OR previous.plan_revision IS DISTINCT FROM p_revision THEN
      RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
    END IF;
    RETURN jsonb_build_object('attemptId',b.id,'kind',p_kind);
  END IF;
  IF p_kind='retest' THEN
    SELECT * INTO plan FROM public.learn_first_retests WHERE attempt_id=a.id FOR UPDATE;
    IF NOT FOUND OR plan.revision IS DISTINCT FROM p_revision
       OR NOT public.learn_retest_delivery_allowed(plan) OR b.submitted_at<plan.due_at
       OR (a.enrollment_id,a.subject_id,a.task_id) IS DISTINCT FROM (b.enrollment_id,b.subject_id,b.task_id)
       OR public.learn_attempt_conditions(a.snapshot) IS DISTINCT FROM public.learn_attempt_conditions(b.snapshot)
       OR b.assistance->>'sourceKind' IS DISTINCT FROM 'independent_retest'
       OR (plan.assistance_policy='independent' AND (
         b.assistance->>'aiUsed' IS DISTINCT FROM 'false' OR length(btrim(b.assistance->>'helpNotes'))>0
         OR lower(btrim(b.assistance->>'toolsUsed')) NOT IN ('无','none')
       )) THEN RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505'; END IF;
  ELSIF p_revision IS NOT NULL OR (
    (a.enrollment_id,a.subject_id,a.task_id) IS NOT DISTINCT FROM (b.enrollment_id,b.subject_id,b.task_id)
    AND public.learn_attempt_conditions(a.snapshot)=public.learn_attempt_conditions(b.snapshot)
  ) THEN RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;
  INSERT INTO public.learn_practice_evidence(source_id,target_id,kind,plan_id,plan_revision,variant_digest)
  VALUES(a.id,b.id,p_kind,plan.id,p_revision,
    CASE WHEN p_kind='retest' THEN public.learn_publish_hash(to_jsonb(plan.variant)) END);
  RETURN jsonb_build_object('attemptId',b.id,'kind',p_kind);
END $$;

CREATE OR REPLACE FUNCTION public.learn_practice_comparison(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_attempts;
BEGIN
  a := public.learn_attempt_owner(p_id);
  RETURN (SELECT coalesce(jsonb_agg(
    CASE WHEN g.deleted OR NOT public.learn_review_history_allowed(a)
      OR NOT public.learn_review_history_allowed(b) THEN jsonb_build_object('kind',e.kind,'state','missing')
    ELSE jsonb_build_object('kind',e.kind,'state','available','attemptId',b.id,
      'text',b.submission->>'text','sourceText',a.submission->>'text','assistance',b.submission->'assistance',
      'submittedAt',b.submitted_at,'feedback',s->'feedback',
      'conditionsChanged',(a.enrollment_id,a.subject_id,a.task_id) IS DISTINCT FROM
        (b.enrollment_id,b.subject_id,b.task_id)
        OR public.learn_attempt_conditions(a.snapshot) IS DISTINCT FROM public.learn_attempt_conditions(b.snapshot),
      'historical',e.kind='retest' AND (p.revision IS DISTINCT FROM e.plan_revision
        OR NOT public.learn_retest_delivery_allowed(p)))
    END ORDER BY e.kind),'[]')
    FROM public.learn_practice_evidence e JOIN public.learn_attempts b ON b.id=e.target_id
    JOIN public.learn_goals g ON g.id=b.goal_id
    LEFT JOIN public.learn_first_retests p ON p.id=e.plan_id
    LEFT JOIN LATERAL (SELECT public.learn_review_owner_status(b.id) s WHERE NOT g.deleted
      AND public.learn_review_history_allowed(a) AND public.learn_review_history_allowed(b)) review ON true
    WHERE e.source_id=a.id AND b.user_id=a.user_id);
END $$;

REVOKE ALL ON FUNCTION public.learn_retest_delivery_allowed(public.learn_first_retests),
 public.learn_claim_retest(),public.learn_deliver_retest(uuid,bigint,uuid),
 public.learn_retest_recovery_fence(),public.learn_retest_enrollment_fence(),public.learn_retest_todo_view(text),public.learn_retest_inbox(),
 public.learn_record_practice_evidence(text,text,text,bigint),public.learn_practice_comparison(text) FROM PUBLIC;
COMMIT;
