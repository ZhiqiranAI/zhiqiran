BEGIN;

-- A tombstone can outlive the database snapshot that first contained the revision.
CREATE TABLE public.learn_question_safety (
  subject_id text NOT NULL,
  question_id text NOT NULL,
  revision bigint NOT NULL CHECK(revision>0),
  retired_at timestamptz,
  correction_id uuid UNIQUE,
  corrected_at timestamptz,
  reviewer_id text,
  reviewer_digest text,
  reason text,
  reason_digest text,
  impact_counts jsonb,
  PRIMARY KEY(subject_id,question_id,revision)
);
ALTER TABLE public.learn_question_safety ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_question_safety FROM PUBLIC;
ALTER TABLE public.learn_mock_validity_log ADD COLUMN correction_id uuid
  REFERENCES public.learn_question_safety(correction_id);
CREATE UNIQUE INDEX learn_mock_correction_once ON public.learn_mock_validity_log(attempt_id,correction_id)
  WHERE correction_id IS NOT NULL;

CREATE FUNCTION public.learn_question_safety_archive() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE head bigint;
BEGIN
  UPDATE public.learn_security_cursor SET seq=seq+1 WHERE id RETURNING seq INTO STRICT head;
  INSERT INTO public.learn_security_journal(seq,event) VALUES(head,jsonb_build_object(
    'table','learn_question_safety','operation','restrict',
    'row',jsonb_build_object('subjectId',NEW.subject_id,'questionId',NEW.question_id,'revision',NEW.revision,
      'retiredAt',NEW.retired_at,'correctionId',NEW.correction_id,'correctedAt',NEW.corrected_at,
      'reviewerDigest',NEW.reviewer_digest,'reasonDigest',NEW.reason_digest,'impactCounts',NEW.impact_counts)));
  RETURN NULL;
END $$;
CREATE TRIGGER learn_question_safety_archive AFTER INSERT OR UPDATE ON public.learn_question_safety
  FOR EACH ROW EXECUTE FUNCTION public.learn_question_safety_archive();

CREATE FUNCTION public.learn_question_capture_retirement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  INSERT INTO public.learn_question_safety(subject_id,question_id,revision,retired_at)
    VALUES(NEW.subject_id,NEW.id,NEW.revision,public.learn_mock_now()) ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_question_capture_retirement AFTER INSERT ON public.learn_question_retirements
  FOR EACH ROW EXECUTE FUNCTION public.learn_question_capture_retirement();

INSERT INTO public.learn_question_safety(subject_id,question_id,revision,retired_at)
  SELECT t.subject_id,t.id,t.revision,min(b.effective_at) FROM public.learn_question_retirements t
  LEFT JOIN public.learn_mock_blocks b ON b.scope='question'
    AND b.target=public.learn_mock_question_key(t.subject_id,t.id,t.revision)
  GROUP BY t.subject_id,t.id,t.revision;

CREATE FUNCTION public.learn_question_restore_retirement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  INSERT INTO public.learn_question_retirements(subject_id,id,revision)
    SELECT subject_id,question_id,revision FROM public.learn_question_safety
    WHERE (subject_id,question_id,revision)=(NEW.subject_id,NEW.id,NEW.revision) ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_question_restore_retirement AFTER INSERT ON public.learn_question_revisions
  FOR EACH ROW EXECUTE FUNCTION public.learn_question_restore_retirement();

-- Retired source or retest material fences all writes under the previous plan revision.
CREATE FUNCTION public.learn_assessment_close_old_session() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE public.learn_practice_sessions s SET access_generation='assessment-revoked'
    FROM public.learn_assessment_retests r WHERE r.plan_id=OLD.id AND r.revision=OLD.revision AND s.id=r.session_id;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_assessment_close_old_session AFTER UPDATE OF revision ON public.learn_assessment_plans
  FOR EACH ROW WHEN (NEW.revision IS DISTINCT FROM OLD.revision) EXECUTE FUNCTION public.learn_assessment_close_old_session();

CREATE FUNCTION public.learn_assessment_retirement_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE ref jsonb := jsonb_build_array(jsonb_build_object('id',NEW.id,'revision',NEW.revision));
BEGIN
  UPDATE public.learn_assessment_plans p SET state='replan_pending',revision=p.revision+1
  WHERE p.state IN ('scheduled','paused') AND (
    EXISTS(SELECT 1 FROM public.learn_mock_attempts a
      WHERE a.id=p.source_id AND a.subject_id=NEW.subject_id AND a.refs @> ref)
    OR EXISTS(SELECT 1 FROM public.learn_assessment_retests r JOIN public.learn_practice_sessions s ON s.id=r.session_id
      WHERE r.plan_id=p.id AND r.revision=p.revision AND s.subject_id=NEW.subject_id AND s.refs @> ref));
  RETURN NULL;
END $$;
CREATE TRIGGER learn_assessment_retirement_fence AFTER INSERT ON public.learn_question_retirements
  FOR EACH ROW EXECUTE FUNCTION public.learn_assessment_retirement_fence();

CREATE FUNCTION public.learn_assessment_goal_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.deleted AND NEW.objective='' THEN
    DELETE FROM public.learn_practice_marks m USING public.learn_assessment_retests r,public.learn_assessment_plans p
      WHERE p.goal_id=OLD.id AND r.plan_id=p.id AND m.source_id=r.session_id;
    DELETE FROM public.learn_practice_sessions s USING public.learn_assessment_retests r,public.learn_assessment_plans p
      WHERE p.goal_id=OLD.id AND r.plan_id=p.id AND s.id=r.session_id;
    DELETE FROM public.learn_assessment_plans WHERE goal_id=OLD.id;
  ELSIF NEW.deleted OR NEW.enrollment_id IS DISTINCT FROM OLD.enrollment_id THEN
    UPDATE public.learn_assessment_plans SET state='replan_pending',revision=revision+1
      WHERE goal_id=OLD.id AND state IN ('scheduled','paused');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_assessment_goal_fence AFTER UPDATE ON public.learn_goals
  FOR EACH ROW WHEN ((NEW.deleted,NEW.objective,NEW.enrollment_id) IS DISTINCT FROM
                     (OLD.deleted,OLD.objective,OLD.enrollment_id)) EXECUTE FUNCTION public.learn_assessment_goal_fence();

CREATE FUNCTION public.learn_assessment_erase() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text;
BEGIN
  SELECT user_id INTO actor FROM public.learn_accounts WHERE public.learn_private_id(user_id)=NEW.identity_hash FOR UPDATE;
  IF actor IS NOT NULL THEN
    DELETE FROM public.learn_practice_marks WHERE owner_id=actor;
    DELETE FROM public.learn_practice_sessions WHERE owner_id=actor;
    DELETE FROM public.learn_mock_attempts WHERE owner_id=actor;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_assessment_erase AFTER INSERT ON public.learn_erased_accounts
  FOR EACH ROW EXECUTE FUNCTION public.learn_assessment_erase();

-- Apply the privacy fence to retained rows that predate this migration.
DELETE FROM public.learn_practice_marks m USING public.learn_erased_accounts e
  WHERE m.owner_id='erased.'||e.identity_hash;
DELETE FROM public.learn_practice_sessions s USING public.learn_erased_accounts e
  WHERE s.owner_id='erased.'||e.identity_hash;
DELETE FROM public.learn_mock_attempts a USING public.learn_erased_accounts e
  WHERE a.owner_id='erased.'||e.identity_hash;

DELETE FROM public.learn_practice_marks m USING public.learn_assessment_retests r,public.learn_assessment_plans p,public.learn_goals g
  WHERE p.goal_id=g.id AND g.deleted AND g.objective='' AND r.plan_id=p.id AND m.source_id=r.session_id;
DELETE FROM public.learn_practice_sessions s USING public.learn_assessment_retests r,public.learn_assessment_plans p,public.learn_goals g
  WHERE p.goal_id=g.id AND g.deleted AND g.objective='' AND r.plan_id=p.id AND s.id=r.session_id;
DELETE FROM public.learn_assessment_plans p USING public.learn_goals g
  WHERE p.goal_id=g.id AND g.deleted AND g.objective='';
UPDATE public.learn_assessment_plans p SET state='replan_pending',revision=revision+1
  WHERE state IN ('scheduled','paused') AND EXISTS(SELECT 1 FROM public.learn_privacy_deletions d
    WHERE d.kind='goal' AND d.target_id=p.goal_id AND d.user_id=p.owner_id AND d.state IN ('pending','restored'));

CREATE FUNCTION public.learn_question_impact(p_subject text,p_question text,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE ref jsonb := jsonb_build_array(jsonb_build_object('id',p_question,'revision',p_revision));
  safety public.learn_question_safety;
  result jsonb;
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR SHARE;
  IF NOT EXISTS(SELECT 1 FROM public.learn_question_revisions
      WHERE (subject_id,id,revision)=(p_subject,p_question,p_revision)) THEN
    RAISE EXCEPTION 'QUESTION_CONFLICT' USING ERRCODE='23505';
  END IF;
  SELECT * INTO safety FROM public.learn_question_safety WHERE
    (subject_id,question_id,revision)=(p_subject,p_question,p_revision);
  WITH attempts AS (
    SELECT id,paper,validity,closed_at IS NOT NULL AS submitted
    FROM public.learn_mock_attempts WHERE subject_id=p_subject AND refs @> ref
  ), sessions AS (
    SELECT id,mode FROM public.learn_practice_sessions WHERE subject_id=p_subject AND refs @> ref
  ), plans AS (
    SELECT id,state FROM public.learn_assessment_plans p WHERE p.source_id IN(SELECT id FROM attempts)
      OR EXISTS(SELECT 1 FROM public.learn_assessment_retests r WHERE r.plan_id=p.id AND r.session_id IN(SELECT id FROM sessions))
  )
  SELECT jsonb_build_object('ref',ref->0,'retired',safety.subject_id IS NOT NULL,
    'correction',CASE WHEN safety.correction_id IS NOT NULL THEN
      jsonb_build_object('id',safety.correction_id,'recordedAt',safety.corrected_at,
        'reviewer',coalesce(safety.reviewer_id,safety.reviewer_digest),'reason',safety.reason,
        'reasonDigest',safety.reason_digest,'impactAtCorrection',safety.impact_counts) END,
    'blueprints',(SELECT coalesce(jsonb_agg(jsonb_build_object('revision',b.revision,'pool',m.key)
      ORDER BY b.revision,m.key),'[]') FROM public.learn_question_blueprints b
      CROSS JOIN LATERAL jsonb_each(b.manifest) m WHERE b.subject_id=p_subject AND m.value @> ref),
    'counts',jsonb_build_object('submitted',(SELECT count(*) FROM attempts WHERE submitted),
      'unsubmitted',(SELECT count(*) FROM attempts WHERE NOT submitted),
      'practice',(SELECT count(*) FROM sessions),'plans',(SELECT count(*) FROM plans)),
    'attempts',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]') FROM
      (SELECT * FROM attempts ORDER BY id LIMIT 100) x),
    'practice',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]') FROM
      (SELECT * FROM sessions ORDER BY id LIMIT 100) x),
    'plans',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]') FROM
      (SELECT * FROM plans ORDER BY id LIMIT 100) x)) INTO result;
  RETURN result;
END $$;

-- Keep F14 cutoff ordering and atomic grading, then apply the separate
-- academic decision. Unknown time remains held until it can be resolved.
ALTER FUNCTION public.learn_mock_settle(public.learn_mock_attempts,timestamptz,boolean)
  RENAME TO learn_mock_settle_before_question_correction;

CREATE FUNCTION public.learn_mock_settle(a public.learn_mock_attempts,p_now timestamptz,p_manual boolean)
RETURNS public.learn_mock_attempts LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE correction public.learn_question_safety;
BEGIN
  a := public.learn_mock_settle_before_question_correction(a,p_now,p_manual);
  IF a.closed_at IS NULL AND a.validity<>'interrupted' THEN RETURN a; END IF;
  FOR correction IN SELECT s.* FROM public.learn_question_safety s
    WHERE s.subject_id=a.subject_id AND s.correction_id IS NOT NULL
      AND a.refs @> jsonb_build_array(jsonb_build_object('id',s.question_id,'revision',s.revision))
      AND NOT EXISTS(SELECT 1 FROM public.learn_mock_validity_log l
        WHERE l.attempt_id=a.id AND l.correction_id=s.correction_id)
    ORDER BY s.corrected_at,s.correction_id LOOP
    a.validity := CASE WHEN a.closed_at IS NULL THEN 'interrupted' ELSE 'invalidated' END;
    INSERT INTO public.learn_mock_validity_log(attempt_id,validity,effective_at,observed_at,processed_at,correction_id)
      VALUES(a.id,a.validity,correction.corrected_at,correction.corrected_at,p_now,correction.correction_id);
    UPDATE public.learn_mock_attempts SET validity=a.validity WHERE id=a.id;
  END LOOP;
  RETURN a;
END $$;

CREATE FUNCTION public.learn_question_apply_correction(safety public.learn_question_safety)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_mock_attempts;
  ref jsonb := jsonb_build_array(jsonb_build_object('id',safety.question_id,'revision',safety.revision));
  now_at timestamptz := public.learn_mock_now();
BEGIN
  FOR a IN SELECT * FROM public.learn_mock_attempts
    WHERE subject_id=safety.subject_id AND refs @> ref ORDER BY id FOR UPDATE LOOP
    PERFORM public.learn_mock_settle(a,now_at,false);
  END LOOP;
END $$;

CREATE FUNCTION public.learn_question_correct(p_subject text,p_question text,p_revision bigint,p_id uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text := current_setting('learn.actor_id',true);
  safety public.learn_question_safety;
  now_at timestamptz;
  ref jsonb := jsonb_build_array(jsonb_build_object('id',p_question,'revision',p_revision));
BEGIN
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  PERFORM 1 FROM public.learn_accounts u WHERE u.user_id=actor OR u.user_id IN (
    SELECT owner_id FROM public.learn_mock_attempts WHERE subject_id=p_subject AND refs @> ref
    UNION SELECT owner_id FROM public.learn_practice_sessions WHERE subject_id=p_subject AND refs @> ref
  ) ORDER BY u.user_id FOR SHARE;
  PERFORM 1 FROM public.learn_enrollments e WHERE e.id IN (
    SELECT enrollment_id FROM public.learn_mock_attempts WHERE subject_id=p_subject AND refs @> ref
    UNION SELECT enrollment_id FROM public.learn_practice_sessions WHERE subject_id=p_subject AND refs @> ref
  ) ORDER BY e.id FOR SHARE;
  PERFORM 1 FROM public.learn_recovery_boundary WHERE id FOR SHARE;
  PERFORM public.learn_study_admin(p_subject);
  now_at := public.learn_mock_now();
  IF coalesce(length(btrim(p_reason)),0) NOT BETWEEN 1 AND 1200 OR p_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_CORRECTION' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.learn_question_revisions q JOIN public.learn_question_review_grants g
    ON g.subject_id=q.subject_id AND g.reviewer=actor AND g.role='independent'
      AND NOT g.revoked AND g.expires_at>now_at
    WHERE (q.subject_id,q.id,q.revision)=(p_subject,p_question,p_revision) AND q.author<>actor) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  PERFORM public.learn_retire_question_revision(p_subject,p_question,p_revision);
  SELECT * INTO STRICT safety FROM public.learn_question_safety WHERE
    (subject_id,question_id,revision)=(p_subject,p_question,p_revision) FOR UPDATE;
  IF safety.correction_id IS NOT NULL THEN
    IF (safety.correction_id,safety.reviewer_digest,safety.reason_digest) IS DISTINCT FROM
      (p_id,public.learn_private_id(actor),public.learn_private_id(btrim(p_reason))) THEN
      RAISE EXCEPTION 'CORRECTION_CONFLICT' USING ERRCODE='23505';
    END IF;
  ELSE
    UPDATE public.learn_question_safety SET correction_id=p_id,corrected_at=now_at,reviewer_id=actor,
      reviewer_digest=public.learn_private_id(actor),reason=btrim(p_reason),
      reason_digest=public.learn_private_id(btrim(p_reason))
      WHERE (subject_id,question_id,revision)=(p_subject,p_question,p_revision) RETURNING * INTO safety;
    PERFORM public.learn_question_apply_correction(safety);
    UPDATE public.learn_question_safety SET impact_counts=public.learn_question_impact(p_subject,p_question,p_revision)->'counts'
      WHERE (subject_id,question_id,revision)=(p_subject,p_question,p_revision);
  END IF;
  RETURN public.learn_question_impact(p_subject,p_question,p_revision);
END $$;

ALTER FUNCTION public.learn_recovery_replay(jsonb) RENAME TO learn_recovery_replay_before_question_safety;
DO $$BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_recovery_runtime') THEN
    REVOKE EXECUTE ON FUNCTION public.learn_recovery_replay_before_question_safety(jsonb) FROM learn_recovery_runtime;
  END IF;
END $$;

CREATE FUNCTION public.learn_recovery_replay(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item jsonb; safety public.learn_question_safety; prior uuid;
BEGIN
  PERFORM public.learn_recovery_replay_before_question_safety(p);
  FOR item IN SELECT DISTINCT ON (r->>'subjectId',r->>'questionId',r->>'revision') r
    FROM jsonb_array_elements(p->'events') e CROSS JOIN LATERAL (SELECT e#>'{event,row}' r) x
    WHERE e#>>'{event,table}'='learn_question_safety' AND e#>>'{event,operation}'='restrict'
    ORDER BY r->>'subjectId',r->>'questionId',r->>'revision',(e->>'seq')::bigint DESC
  LOOP
    PERFORM 1 FROM public.learn_subjects WHERE id=item->>'subjectId' FOR UPDATE;
    SELECT correction_id INTO prior FROM public.learn_question_safety WHERE (subject_id,question_id,revision)
      =(item->>'subjectId',item->>'questionId',(item->>'revision')::bigint);
    IF prior IS NOT NULL AND prior IS DISTINCT FROM (item->>'correctionId')::uuid THEN
      RAISE EXCEPTION 'CORRECTION_CONFLICT' USING ERRCODE='23505';
    END IF;
    INSERT INTO public.learn_question_safety(subject_id,question_id,revision,retired_at,correction_id,
      corrected_at,reviewer_digest,reason_digest,impact_counts)
    VALUES(item->>'subjectId',item->>'questionId',(item->>'revision')::bigint,(item->>'retiredAt')::timestamptz,
      (item->>'correctionId')::uuid,(item->>'correctedAt')::timestamptz,item->>'reviewerDigest',item->>'reasonDigest',item->'impactCounts')
    ON CONFLICT(subject_id,question_id,revision) DO UPDATE SET correction_id=excluded.correction_id,
      corrected_at=excluded.corrected_at,reviewer_digest=excluded.reviewer_digest,reason_digest=excluded.reason_digest,
      impact_counts=excluded.impact_counts
      WHERE learn_question_safety.correction_id IS NULL AND excluded.correction_id IS NOT NULL
    RETURNING * INTO safety;
    IF NOT FOUND THEN CONTINUE; END IF;
    INSERT INTO public.learn_question_retirements(subject_id,id,revision)
      SELECT subject_id,id,revision FROM public.learn_question_revisions WHERE
        (subject_id,id,revision)=(safety.subject_id,safety.question_id,safety.revision)
      ON CONFLICT DO NOTHING;
    IF FOUND THEN
      PERFORM public.learn_mock_record_block(
        md5(public.learn_mock_question_key(safety.subject_id,safety.question_id,safety.revision))::uuid,
        'question',public.learn_mock_question_key(safety.subject_id,safety.question_id,safety.revision),safety.retired_at);
    END IF;
    UPDATE public.learn_questions SET state='retired',published_source_digest=NULL
      WHERE (subject_id,id,revision)=(safety.subject_id,safety.question_id,safety.revision) AND state='published';
    IF safety.correction_id IS NOT NULL THEN PERFORM public.learn_question_apply_correction(safety); END IF;
  END LOOP;
END $$;

CREATE FUNCTION public.learn_assessment_export() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text := current_setting('learn.actor_id',true);
  now_at timestamptz;
  a public.learn_mock_attempts;
  summaries jsonb := '[]';
BEGIN
  PERFORM public.learn_assert_actor();
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'account' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  PERFORM 1 FROM public.learn_subjects s WHERE EXISTS(SELECT 1 FROM public.learn_mock_attempts x
    WHERE x.subject_id=s.id AND x.owner_id=actor) ORDER BY s.id FOR SHARE;
  PERFORM 1 FROM public.learn_accounts WHERE user_id=actor AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  FOR a IN SELECT * FROM public.learn_mock_attempts WHERE owner_id=actor ORDER BY started_at,id LOOP
    a := public.learn_mock_lock(a.id);
    IF a.id IS NULL OR a.owner_id<>actor THEN CONTINUE; END IF;
    now_at := public.learn_mock_now();
    a := public.learn_mock_settle(a,now_at,false);
    summaries := summaries || jsonb_build_array(jsonb_build_object('id',a.id,'paper',a.paper,
      'validity',a.validity,'blueprintRevision',a.blueprint_revision,'startedAt',a.started_at,
      'closedAt',a.closed_at,'repeated',a.repeated,'seen',a.seen,
      'scoreUnits',CASE WHEN a.validity='valid' THEN a.score_units END,
      'originalScoreUnits',a.score_units,'unitsPerPoint',a.rules->'unitsPerPoint'));
  END LOOP;
  RETURN jsonb_build_object('reports',summaries,'plans',(SELECT coalesce(jsonb_agg(
      public.learn_assessment_plan_view(p,public.learn_mock_now())-'result' ORDER BY p.id),'[]')
    FROM public.learn_assessment_plans p LEFT JOIN public.learn_goals g ON g.id=p.goal_id
    WHERE p.owner_id=actor AND (p.goal_id IS NULL OR (g.user_id=actor AND NOT g.deleted))));
END $$;

REVOKE ALL ON FUNCTION public.learn_question_safety_archive(),public.learn_question_capture_retirement(),
  public.learn_question_restore_retirement(),public.learn_assessment_close_old_session(),
  public.learn_assessment_retirement_fence(),public.learn_assessment_goal_fence(),public.learn_assessment_erase(),
  public.learn_question_impact(text,text,bigint),public.learn_question_apply_correction(public.learn_question_safety),
  public.learn_question_correct(text,text,bigint,uuid,text),public.learn_assessment_export(),
  public.learn_mock_settle(public.learn_mock_attempts,timestamptz,boolean),public.learn_recovery_replay(jsonb) FROM PUBLIC;
COMMIT;
