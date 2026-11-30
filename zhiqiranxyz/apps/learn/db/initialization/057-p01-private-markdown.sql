-- Owner-provisioned, expiring development audience for the two P01 text lessons.
BEGIN;

CREATE TABLE public.learn_p01_private_trial (
  subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id)
    CHECK(subject_id='p01-markdown-trial'),
  offering_id text NOT NULL UNIQUE REFERENCES public.learn_offerings(id)
    CHECK(offering_id='p01-markdown-trial.online'),
  draft_digest text NOT NULL CHECK(draft_digest ~ '^[a-f0-9]{64}$'),
  learner_ids text[] NOT NULL CHECK(cardinality(learner_ids)=20 AND array_position(learner_ids,NULL) IS NULL),
  valid_from timestamptz NOT NULL DEFAULT statement_timestamp(),
  valid_until timestamptz NOT NULL CHECK(valid_until>valid_from AND valid_until<=valid_from+interval '24 hours')
);
ALTER TABLE public.learn_p01_private_trial ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_p01_private_trial FROM PUBLIC;

CREATE FUNCTION public.learn_p01_trial_window(p_subject text)
RETURNS SETOF public.learn_p01_private_trial
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT w.* FROM public.learn_p01_private_trial w
  WHERE w.subject_id=p_subject
    AND (current_database()='zhiqiranxyztest'
      OR (current_setting('learn.runtime_mode',true)='fixture' AND NOT public.learn_first_batch_enforced()))
    AND w.valid_from<=statement_timestamp() AND w.valid_until>statement_timestamp()
    AND NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
$$;

CREATE FUNCTION public.learn_p01_trial_plan(p_subject text,p_plan jsonb,p_payload jsonb,p_draft text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.learn_p01_trial_window(p_subject) w
    WHERE w.draft_digest=p_draft
      AND p_plan->>'target'='trial'
      AND p_plan->>'releaseScope'='L2-private-online-trial'
      AND p_plan->'offeringIds'=jsonb_build_array(w.offering_id)
      AND p_plan->'artifacts'='[]'
      AND (p_plan->>'trialUntil')::timestamptz BETWEEN statement_timestamp() AND w.valid_until
      AND p_plan->'trialUsers'=(
        SELECT jsonb_agg(jsonb_build_object('userId',u,'surface','learner') ORDER BY u)
        FROM (SELECT DISTINCT unnest(w.learner_ids) AS u) roster
        HAVING count(*)=20
      )
      AND p_payload#>>'{subject,contentStatus}'='synthetic'
      AND p_payload#>>'{markdownSource,offeringId}'=w.offering_id
      AND p_payload#>>'{markdownSource,access}'='paid'
      AND p_payload#>'{markdownSource,publicLessons}'='[]'
      AND p_payload#>'{markdownSource,media}'='[]'
      AND (SELECT jsonb_agg(jsonb_build_array(l->>'id',l->>'format') ORDER BY ordinal)
        FROM jsonb_array_elements(p_payload->'lessons') WITH ORDINALITY AS lesson(l,ordinal))
        ='[["p01-markdown-trial.check-required-fields","text"],["p01-markdown-trial.check-missing-fields","text"]]'
  )
$$;

CREATE FUNCTION public.learn_p01_trial_release(p_subject text,p_learner text)
RETURNS TABLE(payload jsonb,digest text,offering_id text,enrollment_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT cc.payload,cc.content_digest,w.offering_id,e.id
  FROM public.learn_p01_trial_window(p_subject) w
  JOIN public.learn_subjects s ON s.id=w.subject_id
  JOIN public.learn_current_courses cc ON cc.subject_id=s.id AND cc.content_digest=s.current_digest
  JOIN public.learn_course_publications p ON p.subject_id=s.id AND p.site_state='trial'
    AND p.release_scope='L2-private-online-trial'
  JOIN public.learn_publish_candidates c ON c.id=p.candidate_id AND c.subject_id=s.id
    AND c.state='published' AND c.draft_digest=w.draft_digest
    AND c.candidate_digest=cc.content_digest AND c.publish_nonce=p.publish_nonce
  JOIN public.learn_accounts a ON a.user_id=p_learner AND a.active
  JOIN public.learn_trial_test_accounts t ON t.user_id=a.user_id AND NOT t.revoked
    AND t.expires_at>statement_timestamp()
  JOIN public.learn_subject_grants g ON g.subject_id=s.id AND g.user_id=a.user_id
    AND g.surface='learner' AND g.capability='trial_access' AND NOT g.revoked
    AND g.expires_at>statement_timestamp()
  JOIN public.learn_enrollments e ON e.subject_id=s.id AND e.offering_id=w.offering_id
    AND e.user_id=a.user_id AND e.mode='self_paced_online' AND e.active
    AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp()
  WHERE a.user_id=ANY(w.learner_ids)
    AND c.plan->'trialUsers' @> jsonb_build_array(jsonb_build_object('userId',a.user_id,'surface','learner'))
    AND (c.plan->>'trialUntil')::timestamptz>statement_timestamp()
$$;

REVOKE ALL ON FUNCTION public.learn_p01_trial_window(text),
  public.learn_p01_trial_plan(text,jsonb,jsonb,text),public.learn_p01_trial_release(text,text) FROM PUBLIC;

-- Update the existing readers and entitlement checks in place, retaining their grants.
DO $migration$
DECLARE patch record; definition text;
BEGIN
  FOR patch IN SELECT * FROM (VALUES
    ('public.learn_i01_trial_reserved(text)',
      $old$SELECT EXISTS(SELECT 1 FROM public.learn_i01_private_trials$old$,
      $new$SELECT coalesce(p_subject='p01-markdown-trial',false)
        OR EXISTS(SELECT 1 FROM public.learn_i01_private_trials$new$),
    ('public.learn_i01_trial_plan(text,jsonb,jsonb,text)',
      $old$SELECT EXISTS($old$,
      $new$SELECT public.learn_p01_trial_plan(p_subject,p_plan,p_payload,p_draft) OR EXISTS($new$),
    ('public.learn_course_reader_release(text)',
      $old$WHERE access.development OR access.participant$old$,
      $new$WHERE access.development OR access.participant
        UNION ALL
        SELECT r.payload,r.digest,r.offering_id
        FROM public.learn_p01_trial_release(p_subject,current_setting('learn.actor_id',true)) r
        WHERE current_setting('learn.surface',true)='learner'$new$),
    ('public.learn_first_batch_offering(text,text)',
      $old$SELECT EXISTS ($old$,
      $new$SELECT EXISTS(
        SELECT 1 FROM public.learn_p01_trial_release('p01-markdown-trial',p_learner)
        WHERE p_offering='p01-markdown-trial.online'
      ) OR EXISTS ($new$),
    ('public.learn_reader_legacy_allowed(text,jsonb)',
      $old$SELECT CASE WHEN public.learn_i01_trial_reserved(p_subject) THEN EXISTS($old$,
      $new$SELECT CASE WHEN p_subject='p01-markdown-trial' THEN EXISTS(
        SELECT 1 FROM public.learn_p01_trial_release(p_subject,current_setting('learn.actor_id',true)) r
        WHERE p_context->>'kind'='self_paced' AND r.enrollment_id=p_context->>'enrollmentId'
      ) WHEN public.learn_i01_trial_reserved(p_subject) THEN EXISTS($new$),
    ('public.learn_claim_retest()',
      $old$AND public.learn_retest_delivery_allowed(p)$old$,
      $new$AND public.learn_retest_delivery_allowed(p)
        AND (session_user<>'zrdev_learn_collector' OR EXISTS(
          SELECT 1 FROM public.learn_attempts a
          CROSS JOIN LATERAL public.learn_p01_trial_release(a.subject_id,a.user_id) r
          WHERE a.id=p.attempt_id AND r.enrollment_id=a.enrollment_id
        ))$new$),
    ('public.learn_deliver_retest(uuid,bigint,uuid)',
      $old$IF NOT FOUND OR plan.revision<>p_revision OR NOT public.learn_retest_delivery_allowed(plan)$old$,
      $new$IF NOT FOUND OR plan.revision<>p_revision OR NOT public.learn_retest_delivery_allowed(plan)
     OR (session_user='zrdev_learn_collector' AND NOT EXISTS(
       SELECT 1 FROM public.learn_p01_trial_release(a.subject_id,a.user_id) r
       WHERE r.enrollment_id=a.enrollment_id
     ))$new$)
  ) edits(signature,before_text,after_text) LOOP
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    IF length(definition)-length(replace(definition,patch.before_text,''))<>length(patch.before_text) THEN
      RAISE EXCEPTION 'P01_TRIAL_MIGRATION_BASELINE_MISMATCH: %',patch.signature;
    END IF;
    EXECUTE replace(definition,patch.before_text,patch.after_text);
  END LOOP;
END $migration$;

DO $grant$
BEGIN
  IF current_database()='zhiqiranxyztest'
    AND EXISTS(SELECT 1 FROM pg_roles WHERE rolname='zrdev_learn_collector') THEN
    GRANT EXECUTE ON FUNCTION public.learn_claim_retest(),public.learn_deliver_retest(uuid,bigint,uuid)
      TO zrdev_learn_collector;
  END IF;
END $grant$;

COMMIT;
