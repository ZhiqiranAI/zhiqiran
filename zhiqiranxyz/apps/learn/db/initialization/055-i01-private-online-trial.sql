-- A closed, expiring review of the approved I01 sample. Provisioning is owner-only.
BEGIN;

CREATE TABLE public.learn_i01_private_trials (
  subject_id text PRIMARY KEY REFERENCES public.learn_subjects(id) CHECK(subject_id='prompt-basics'),
  offering_id text NOT NULL UNIQUE REFERENCES public.learn_offerings(id) CHECK(offering_id='prompt-basics.online'),
  draft_digest text NOT NULL CHECK(draft_digest ~ '^[a-f0-9]{64}$'),
  learner_id text NOT NULL REFERENCES public.learn_accounts(user_id),
  mentor_id text NOT NULL REFERENCES public.learn_accounts(user_id),
  valid_until timestamptz NOT NULL,
  CHECK(learner_id<>mentor_id)
);
ALTER TABLE public.learn_i01_private_trials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_i01_private_trials FROM PUBLIC;

CREATE FUNCTION public.learn_i01_trial_reserved(p_subject text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(SELECT 1 FROM public.learn_i01_private_trials WHERE subject_id=p_subject)
    OR EXISTS(SELECT 1 FROM public.learn_course_publications
      WHERE subject_id=p_subject AND release_scope='L2-private-online-trial')
$$;

CREATE FUNCTION public.learn_i01_trial_plan(p_subject text,p_plan jsonb,p_payload jsonb,p_draft text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.learn_i01_private_trials t
    JOIN public.learn_accounts a ON a.user_id=t.mentor_id AND a.active
    JOIN public.learn_trial_test_accounts m ON m.user_id=a.user_id AND NOT m.revoked
    WHERE t.subject_id=p_subject AND t.draft_digest=p_draft
      AND p_plan->>'target'='trial'
      AND p_plan->'offeringIds'=jsonb_build_array(t.offering_id)
      AND p_plan->'trialUsers'=jsonb_build_array(jsonb_build_object('userId',t.learner_id,'surface','learner'))
      AND (p_plan->>'trialUntil')::timestamptz > statement_timestamp()
      AND (p_plan->>'trialUntil')::timestamptz <= least(t.valid_until,m.expires_at)
      AND p_payload#>>'{subject,contentStatus}'='synthetic'
      AND p_payload#>>'{markdownSource,offeringId}'=t.offering_id
      AND p_payload#>'{markdownSource,publicLessons}'='[]'
      AND jsonb_array_length(p_payload->'lessons')=1
      AND p_payload#>>'{lessons,0,id}'='prompt-basics.rewrite-a-prompt'
      AND NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
  )
$$;

CREATE FUNCTION public.learn_i01_trial_release(p_subject text)
RETURNS TABLE(payload jsonb,digest text,offering_id text,learner_id text,mentor_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT cc.payload,cc.content_digest,t.offering_id,t.learner_id,t.mentor_id
  FROM public.learn_i01_private_trials t
  JOIN public.learn_subjects s ON s.id=t.subject_id
  JOIN public.learn_current_courses cc ON cc.subject_id=s.id AND cc.content_digest=s.current_digest
  JOIN public.learn_course_publications p ON p.subject_id=s.id AND p.site_state='trial'
    AND p.release_scope='L2-private-online-trial'
  JOIN public.learn_publish_candidates c ON c.id=p.candidate_id AND c.subject_id=s.id
    AND c.state='published' AND c.candidate_digest=cc.content_digest AND c.publish_nonce=p.publish_nonce
    AND c.plan->>'releaseScope'=p.release_scope
  WHERE s.id=p_subject AND public.learn_i01_trial_plan(s.id,c.plan,cc.payload,c.draft_digest)
    AND public.learn_publish_trial_audience(s.id,c.plan)
    AND EXISTS(SELECT 1 FROM public.learn_subject_grants g
      WHERE g.subject_id=s.id AND g.user_id=t.learner_id AND g.surface='learner'
        AND g.capability='trial_access' AND NOT g.revoked AND g.expires_at>statement_timestamp())
$$;

CREATE FUNCTION public.learn_i01_trial_member(p_subject text,p_actor text,p_mentor boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(SELECT 1 FROM public.learn_i01_trial_release(p_subject) r
    WHERE p_actor=CASE WHEN p_mentor THEN r.mentor_id ELSE r.learner_id END)
$$;

-- The formal projection continues to drive checkout, sale and old public links.
CREATE FUNCTION public.learn_course_reader_release(p_subject text)
RETURNS TABLE(payload jsonb,digest text,offering_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT * FROM public.learn_reader_release(p_subject)
  WHERE NOT public.learn_i01_trial_reserved(p_subject)
  UNION ALL
  SELECT r.payload,r.digest,r.offering_id FROM public.learn_i01_trial_release(p_subject) r
  WHERE current_setting('learn.surface',true)='learner'
    AND current_setting('learn.actor_id',true) IN (r.learner_id,r.mentor_id)
$$;

CREATE OR REPLACE FUNCTION public.learn_first_batch_offering(p_offering text,p_learner text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.learn_offerings o
    WHERE o.id=p_offering AND o.mode='self_paced_online' AND public.learn_i01_trial_reserved(o.subject_id)
      AND EXISTS(SELECT 1 FROM public.learn_i01_trial_release(o.subject_id) r
        WHERE r.offering_id=o.id AND r.learner_id=p_learner)
  ) OR (
    NOT EXISTS(SELECT 1 FROM public.learn_offerings o
      WHERE o.id=p_offering AND public.learn_i01_trial_reserved(o.subject_id))
    AND (NOT public.learn_first_batch_enforced() OR EXISTS (
      SELECT 1 FROM public.learn_offerings o
      JOIN public.learn_first_batch_offerings f ON f.offering_id=o.id
      JOIN public.learn_subjects s ON s.id=o.subject_id AND s.current_digest=f.content_digest
      JOIN public.learn_current_courses c ON c.subject_id=s.id AND c.content_digest=f.content_digest
      WHERE o.id=p_offering AND o.mode='self_paced_online'
        AND public.learn_first_batch_subject(o.subject_id)
        AND f.valid_until>statement_timestamp()
        AND NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
        AND (p_learner IS NULL OR EXISTS (
          SELECT 1 FROM public.learn_first_batch_audience a JOIN public.learn_accounts u
            ON u.user_id=a.user_id AND u.active
          WHERE a.offering_id=o.id AND a.user_id=p_learner AND a.valid_until>statement_timestamp()
        ))
    ))
  )
$$;

CREATE OR REPLACE FUNCTION public.learn_reader_legacy_allowed(p_subject text,p_context jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT CASE WHEN public.learn_i01_trial_reserved(p_subject) THEN EXISTS(
    SELECT 1 FROM public.learn_i01_trial_release(p_subject) r
    JOIN public.learn_enrollments e ON e.subject_id=p_subject AND e.offering_id=r.offering_id
    WHERE p_context->>'kind'='self_paced' AND e.id=p_context->>'enrollmentId'
      AND e.user_id=r.learner_id AND e.user_id=current_setting('learn.actor_id',true)
      AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp()
  ) ELSE NOT EXISTS (
    SELECT 1 FROM public.learn_current_courses c WHERE c.subject_id=p_subject AND c.payload?'markdownSource'
  ) OR EXISTS (
    SELECT 1 FROM public.learn_course_publications p JOIN public.learn_current_courses cc USING(subject_id)
    JOIN public.learn_publish_candidates c ON c.id=p.candidate_id AND c.subject_id=p.subject_id
      AND c.candidate_digest=cc.content_digest AND c.publish_nonce=p.publish_nonce
    WHERE p.subject_id=p_subject AND p.site_state='trial' AND c.state='published'
  ) OR EXISTS (
    SELECT 1 FROM public.learn_reader_release(p_subject) r
    JOIN public.learn_enrollments e ON e.subject_id=p_subject AND e.offering_id=r.offering_id
    WHERE e.id=p_context->>'enrollmentId' AND e.user_id=current_setting('learn.actor_id',true)
  ) END
$$;

CREATE OR REPLACE FUNCTION public.learn_review_assignment_valid(p_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT public.learn_first_batch_attempt(p_id) AND EXISTS(
    SELECT 1 FROM public.learn_review_assignments q
    JOIN public.learn_attempts a ON a.id=q.attempt_id
    JOIN public.learn_accounts m ON m.user_id=q.user_id AND m.active
    JOIN public.learn_accounts s ON s.user_id=q.recipient_id AND s.active
    WHERE q.attempt_id=p_id AND NOT q.revoked AND q.expires_at>public.learn_review_now()
      AND (NOT public.learn_i01_trial_reserved(a.subject_id)
        OR (a.task_id='study.submit' AND public.learn_i01_trial_member(a.subject_id,q.user_id,true)
          AND public.learn_i01_trial_member(a.subject_id,a.user_id,false)))
  )
$$;

CREATE OR REPLACE FUNCTION public.learn_file_approval_current(p_target text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT (
    NOT EXISTS(SELECT 1 FROM public.learn_file_approval_uses WHERE target_id=p_target)
    AND NOT EXISTS(SELECT 1 FROM public.learn_download_targets t
      JOIN public.learn_access_bindings b ON b.id=t.binding_id
      WHERE t.id=p_target AND public.learn_i01_trial_reserved(b.subject_id))
  ) OR EXISTS (
    SELECT 1 FROM public.learn_file_approval_uses u
    JOIN public.learn_file_review_requests r ON r.id=u.review_id
    JOIN public.learn_download_targets t ON t.id=u.target_id
    WHERE u.target_id=p_target AND r.state='approved'
      AND r.fingerprint=public.learn_file_review_fingerprint(r.binding_id)
      AND r.fingerprint=u.fingerprint AND t.approval_nonce=r.approval_nonce
      AND public.learn_file_use_valid(r.binding_id)
  )
$$;

-- Keep the new trial grant and editorial checks within the existing transactional
-- publication and online-reader paths. Fail if the expected baseline has changed.
DO $migration$
DECLARE patch record; definition text;
BEGIN
  FOR patch IN SELECT * FROM (VALUES
    ('public.learn_prepare_publish(text,text,text,jsonb,text,text)',
      $old$p_plan->>'releaseScope' IS DISTINCT FROM 'L2-self-paced-online'$old$,
      $new$coalesce(p_plan->>'releaseScope','') NOT IN ('L2-self-paced-online','L2-private-online-trial')$new$),
    ('public.learn_prepare_publish(text,text,text,jsonb,text,text)',
      $old$PERFORM public.learn_check_course_requirements(d.payload,p_plan);$old$,
      $new$IF (p_plan->>'releaseScope'='L2-private-online-trial'
          AND NOT public.learn_i01_trial_plan(p_subject,p_plan,d.payload,d.draft_digest))
        OR (p_plan->>'releaseScope'<>'L2-private-online-trial' AND public.learn_i01_trial_reserved(p_subject))
      THEN RAISE EXCEPTION 'INVALID_TRIAL_AUDIENCE' USING ERRCODE='23514'; END IF;
      PERFORM public.learn_check_course_requirements(d.payload,p_plan);$new$),
    ('public.learn_publish_subject(text,text,text,text,text,bigint)',
      $old$IF c.plan->>'releaseScope' IS DISTINCT FROM 'L2-self-paced-online' THEN$old$,
      $new$IF coalesce(c.plan->>'releaseScope','') NOT IN ('L2-self-paced-online','L2-private-online-trial')
        OR (c.plan->>'releaseScope'='L2-private-online-trial'
          AND NOT public.learn_i01_trial_plan(c.subject_id,c.plan,c.payload,c.draft_digest))
        OR (c.plan->>'releaseScope'<>'L2-private-online-trial' AND public.learn_i01_trial_reserved(c.subject_id))
      THEN$new$),
    ('public.learn_publish_subject(text,text,text,text,text,bigint)',
      $old$CASE WHEN c.plan->>'target'='trial' THEN 'trial' ELSE 'published' END$old$,
      $new$CASE WHEN c.plan->>'target'='trial' AND c.plan->>'releaseScope'<>'L2-private-online-trial'
        THEN 'trial' ELSE 'published' END$new$),
    ('public.learn_read_online_course(text,text,boolean)',
      $old$SELECT * INTO r FROM public.learn_reader_release(p_subject);$old$,
      $new$SELECT * INTO r FROM public.learn_course_reader_release(p_subject);
      IF NOT FOUND AND public.learn_i01_trial_reserved(p_subject) THEN RETURN '{"state":"not_found"}'; END IF;$new$),
    ('public.learn_read_online_course(text,text,boolean)',
      $old$is_free:=r.payload#>'{markdownSource,publicLessons}'?p_lesson;$old$,
      $new$is_free:=(r.payload#>'{markdownSource,publicLessons}'?p_lesson)
        OR public.learn_i01_trial_member(p_subject,actor,true);$new$)
  ) edits(signature, before_text, after_text) LOOP
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    IF length(definition)-length(replace(definition,patch.before_text,''))<>length(patch.before_text) THEN
      RAISE EXCEPTION 'I01_TRIAL_MIGRATION_BASELINE_MISMATCH: %',patch.signature;
    END IF;
    EXECUTE replace(definition,patch.before_text,patch.after_text);
  END LOOP;
END $migration$;

REVOKE ALL ON FUNCTION public.learn_i01_trial_reserved(text),public.learn_i01_trial_plan(text,jsonb,jsonb,text),
  public.learn_i01_trial_release(text),public.learn_i01_trial_member(text,text,boolean),
  public.learn_course_reader_release(text) FROM PUBLIC;

COMMIT;
