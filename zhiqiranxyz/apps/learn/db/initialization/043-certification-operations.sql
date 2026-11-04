BEGIN;

CREATE TABLE public.learn_certification_events (
  subject_id text NOT NULL,
  event_key text NOT NULL,
  kind text NOT NULL,
  owner_id text,
  cohort text NOT NULL CHECK(cohort IN ('test','learner','unclassified','catalog')),
  channel text NOT NULL,
  version bigint,
  score int,
  denominator int,
  repeated boolean,
  recorded_at timestamptz NOT NULL,
  PRIMARY KEY(subject_id,event_key)
);
CREATE INDEX learn_certification_event_owner ON public.learn_certification_events(subject_id,owner_id,recorded_at);
CREATE TABLE public.learn_question_feedback (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  subject_id text NOT NULL,
  source_kind text NOT NULL CHECK(source_kind IN ('mock','practice')),
  source_id uuid NOT NULL,
  position int NOT NULL CHECK(position BETWEEN 1 AND 60),
  question_id text NOT NULL,
  question_revision bigint NOT NULL,
  message text NOT NULL CHECK(length(btrim(message)) BETWEEN 1 AND 1200),
  state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','reviewing','closed')),
  revision bigint NOT NULL DEFAULT 1,
  reviewer_id text,
  disposition text CHECK(disposition IN ('no_issue','corrected')),
  correction_id uuid REFERENCES public.learn_question_safety(correction_id),
  resolution text,
  last_command text,
  created_at timestamptz NOT NULL,
  closed_at timestamptz,
  UNIQUE(owner_id,source_kind,source_id,position),
  CHECK((state='closed')=(closed_at IS NOT NULL AND disposition IS NOT NULL)),
  CHECK((disposition IS NOT DISTINCT FROM 'corrected')=(correction_id IS NOT NULL))
);
CREATE INDEX learn_question_feedback_queue ON public.learn_question_feedback(subject_id,state,created_at);
ALTER TABLE public.learn_certification_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_question_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_certification_events,public.learn_question_feedback FROM PUBLIC;

CREATE FUNCTION public.learn_certification_event(
  p_subject text,p_ref text,p_kind text,p_owner text,p_channel text,p_version bigint,
  p_score int DEFAULT NULL,p_denominator int DEFAULT NULL,p_repeated boolean DEFAULT NULL
) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  INSERT INTO public.learn_certification_events
  VALUES(p_subject,p_kind||'/'||p_ref,p_kind,p_owner,
    coalesce((SELECT e.cohort FROM public.learn_certification_events e
      WHERE e.subject_id=p_subject AND e.owner_id=p_owner AND e.event_key=(CASE
        WHEN p_kind='practice_submitted' THEN 'practice_started'
        WHEN p_kind IN ('mock_submitted','mock_invalidated','mock_interrupted') THEN 'mock_started'
        WHEN p_kind='retest_submitted' THEN 'retest_started'
        WHEN p_kind IN ('feedback_reviewing','feedback_closed') THEN 'feedback_open' END)||'/'||p_ref),
    CASE WHEN p_owner IS NULL THEN 'catalog'
      WHEN current_setting('learn.runtime_mode',true)='fixture' OR EXISTS(
        SELECT 1 FROM public.learn_trial_test_accounts WHERE user_id=p_owner) THEN 'test'
      WHEN current_setting('learn.runtime_mode',true)='real' THEN 'learner'
      ELSE 'unclassified' END),
    p_channel,p_version,p_score,p_denominator,p_repeated,public.learn_mock_now())
  ON CONFLICT DO NOTHING
$$;

CREATE FUNCTION public.learn_certification_capture() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE s public.learn_practice_sessions; p public.learn_assessment_plans;
  a public.learn_mock_attempts; n int; correct_count int;
BEGIN
  CASE TG_TABLE_NAME
  WHEN 'learn_mock_attempts' THEN
    IF TG_OP='INSERT' THEN
      PERFORM public.learn_certification_event(NEW.subject_id,NEW.id::text,'mock_started',NEW.owner_id,
        NEW.paper,NEW.blueprint_revision,NULL,NULL,NEW.repeated);
    ELSE
      IF OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL AND NEW.close_reason IN ('timeout','manual') THEN
        PERFORM public.learn_certification_event(NEW.subject_id,NEW.id::text,'mock_submitted',NEW.owner_id,
          NEW.paper,NEW.blueprint_revision,NEW.score_units,(NEW.rules->>'maxUnits')::int,NEW.repeated);
      END IF;
      IF NEW.validity IN ('invalidated','interrupted') AND NEW.validity IS DISTINCT FROM OLD.validity THEN
        PERFORM public.learn_certification_event(NEW.subject_id,NEW.id::text,'mock_'||NEW.validity,NEW.owner_id,
          NEW.paper,NEW.blueprint_revision,NULL,NULL,NEW.repeated);
      END IF;
    END IF;
  WHEN 'learn_practice_sessions' THEN
    PERFORM public.learn_certification_event(NEW.subject_id,NEW.id::text,'practice_started',NEW.owner_id,
      NEW.mode,NEW.blueprint_revision);
  WHEN 'learn_practice_answers' THEN
    SELECT * INTO s FROM public.learn_practice_sessions WHERE id=NEW.session_id;
    n := jsonb_array_length(s.refs);
    IF NEW.position=n THEN
      SELECT count(*) FILTER(WHERE answer.correct)::int INTO correct_count
        FROM public.learn_practice_answers answer WHERE answer.session_id=s.id;
      PERFORM public.learn_certification_event(s.subject_id,s.id::text,'practice_submitted',s.owner_id,
        s.mode,s.blueprint_revision,correct_count,n);
    END IF;
  WHEN 'learn_assessment_retests' THEN
    SELECT * INTO p FROM public.learn_assessment_plans WHERE id=NEW.plan_id;
    SELECT * INTO a FROM public.learn_mock_attempts WHERE id=NEW.source_id;
    IF TG_OP='INSERT' THEN
      PERFORM public.learn_certification_event(a.subject_id,NEW.session_id::text,'retest_started',p.owner_id,
        'assessment',NEW.revision,NULL,5);
    ELSIF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL THEN
      PERFORM public.learn_certification_event(a.subject_id,NEW.session_id::text,'retest_submitted',p.owner_id,
        'assessment',NEW.revision,NEW.score,5);
    END IF;
  WHEN 'learn_question_blueprints' THEN
    PERFORM public.learn_certification_event(NEW.subject_id,NEW.revision::text,'blueprint_published',NULL,
      'blueprint',NEW.revision);
  WHEN 'learn_question_revisions' THEN
    PERFORM public.learn_certification_event(NEW.subject_id,NEW.id||'/'||NEW.revision,'question_version',NULL,
      NEW.body->>'pool',NEW.revision);
  WHEN 'learn_question_safety' THEN
    IF TG_OP='INSERT' THEN
      PERFORM public.learn_certification_event(NEW.subject_id,NEW.question_id||'/'||NEW.revision,'question_retired',NULL,
        'question',NEW.revision);
    END IF;
    IF NEW.correction_id IS NOT NULL THEN
      PERFORM public.learn_certification_event(NEW.subject_id,NEW.correction_id::text,'question_corrected',NULL,
        'question',NEW.revision);
    END IF;
  WHEN 'learn_question_feedback' THEN
    PERFORM public.learn_certification_event(NEW.subject_id,NEW.id::text,'feedback_'||NEW.state,NEW.owner_id,
      NEW.source_kind,NEW.question_revision);
  END CASE;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_certification_capture AFTER INSERT OR UPDATE ON public.learn_mock_attempts
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT ON public.learn_practice_sessions
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT ON public.learn_practice_answers
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT OR UPDATE ON public.learn_assessment_retests
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT ON public.learn_question_blueprints
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT ON public.learn_question_revisions
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT OR UPDATE ON public.learn_question_safety
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();
CREATE TRIGGER learn_certification_capture AFTER INSERT OR UPDATE ON public.learn_question_feedback
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_capture();

CREATE FUNCTION public.learn_certification_drill(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE s public.learn_practice_sessions;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  SELECT * INTO STRICT s FROM public.learn_practice_sessions WHERE id=p_id
    AND owner_id=current_setting('learn.actor_id',true) AND mode='focused'
    AND access_generation=public.learn_qa_generation(enrollment_id,subject_id);
  PERFORM public.learn_certification_event(s.subject_id,s.id::text,'drill_started',s.owner_id,s.mode,s.blueprint_revision);
END $$;

CREATE FUNCTION public.learn_certification_erase() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM 1 FROM public.learn_accounts WHERE public.learn_private_id(user_id)=NEW.identity_hash FOR UPDATE;
  DELETE FROM public.learn_question_feedback f USING public.learn_accounts u
    WHERE f.owner_id=u.user_id AND public.learn_private_id(u.user_id)=NEW.identity_hash;
  DELETE FROM public.learn_certification_events e USING public.learn_accounts u
    WHERE e.owner_id=u.user_id AND public.learn_private_id(u.user_id)=NEW.identity_hash;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_certification_erase AFTER INSERT ON public.learn_erased_accounts
  FOR EACH ROW EXECUTE FUNCTION public.learn_certification_erase();

CREATE FUNCTION public.learn_certification_metrics(p_subject text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  WITH baseline AS (
    SELECT DISTINCT ON (owner_id,cohort) owner_id,cohort,
      CASE WHEN score*2<denominator THEN 'below_half' ELSE 'half_or_more' END AS starting
    FROM public.learn_certification_events WHERE subject_id=p_subject
      AND kind='practice_submitted' AND channel='diagnostic'
    ORDER BY owner_id,cohort,recorded_at,event_key
  ), observed_starts AS (
    SELECT cohort,owner_id,split_part(event_key,'/',2) ref,kind FROM public.learn_certification_events
    WHERE subject_id=p_subject AND kind IN ('practice_started','mock_started','retest_started','feedback_open')
  ), rows AS (
    SELECT e.cohort,coalesce(b.starting,'unmeasured') AS starting,
      count(DISTINCT e.owner_id) AS people,
      count(*) FILTER(WHERE e.kind='practice_started' AND e.channel='diagnostic') AS "diagnosticStarted",
      count(*) FILTER(WHERE e.kind='practice_submitted' AND e.channel='diagnostic' AND observed.kind IS NOT NULL) AS "diagnosticSubmitted",
      count(*) FILTER(WHERE e.kind='practice_started' AND e.channel<>'diagnostic') AS "practiceStarted",
      count(*) FILTER(WHERE e.kind='practice_submitted' AND e.channel<>'diagnostic' AND observed.kind IS NOT NULL) AS "practiceSubmitted",
      count(*) FILTER(WHERE e.kind='drill_started') AS "drillsStarted",
      count(*) FILTER(WHERE e.kind='retest_started') AS "retestsStarted",
      count(*) FILTER(WHERE e.kind='retest_submitted' AND observed.kind IS NOT NULL) AS "retestsSubmitted",
      count(*) FILTER(WHERE e.kind='mock_started') AS "mockStarted",
      count(*) FILTER(WHERE e.kind='mock_started' AND NOT e.repeated) AS "firstMockStarted",
      count(*) FILTER(WHERE e.kind='mock_started' AND e.repeated) AS "repeatMockStarted",
      count(*) FILTER(WHERE e.kind='mock_submitted' AND observed.kind IS NOT NULL) AS "mockSubmitted",
      count(*) FILTER(WHERE e.kind='mock_invalidated' AND observed.kind IS NOT NULL) AS "mockInvalidated",
      count(*) FILTER(WHERE e.kind='mock_interrupted' AND observed.kind IS NOT NULL) AS "mockInterrupted",
      count(*) FILTER(WHERE e.kind='feedback_open') AS "feedbackOpened",
      count(*) FILTER(WHERE e.kind='feedback_closed' AND observed.kind IS NOT NULL) AS "feedbackClosed"
    FROM public.learn_certification_events e LEFT JOIN baseline b USING(owner_id,cohort)
    LEFT JOIN observed_starts observed ON observed.cohort=e.cohort AND observed.owner_id=e.owner_id
      AND observed.ref=split_part(e.event_key,'/',2) AND observed.kind=CASE
        WHEN e.kind='practice_submitted' THEN 'practice_started'
        WHEN e.kind IN ('mock_submitted','mock_invalidated','mock_interrupted') THEN 'mock_started'
        WHEN e.kind='retest_submitted' THEN 'retest_started'
        WHEN e.kind='feedback_closed' THEN 'feedback_open' END
    WHERE e.subject_id=p_subject AND e.owner_id IS NOT NULL
    GROUP BY e.cohort,b.starting
  )
  SELECT jsonb_build_object('cohorts',(SELECT coalesce(jsonb_agg(to_jsonb(rows) ORDER BY cohort,starting),'[]') FROM rows),
    'catalog',(SELECT coalesce(jsonb_object_agg(kind,n),'{}') FROM (
      SELECT kind,count(*) n FROM public.learn_certification_events WHERE subject_id=p_subject AND cohort='catalog'
      GROUP BY kind
    ) changes))
$$;

CREATE FUNCTION public.learn_question_feedback_view(f public.learn_question_feedback,p_manage boolean,p_detail boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object('id',f.id,'state',f.state,'revision',f.revision,'position',f.position,
    'sourceKind',f.source_kind,'disposition',f.disposition,'createdAt',f.created_at,'closedAt',f.closed_at)
    || CASE WHEN p_manage THEN jsonb_build_object('ref',jsonb_build_object('id',f.question_id,'revision',f.question_revision),
      'assignedToMe',f.reviewer_id=current_setting('learn.actor_id',true),'correctionId',f.correction_id)
      ELSE '{}'::jsonb END
    || CASE WHEN p_manage AND p_detail THEN jsonb_build_object('message',f.message,'resolution',f.resolution)
      ELSE '{}'::jsonb END
$$;

CREATE FUNCTION public.learn_question_feedback_command(p_subject text,p_id uuid,p jsonb,p_spec text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := current_setting('learn.actor_id',true);
  surface text := current_setting('learn.surface',true);
  f public.learn_question_feedback;
  source uuid := (p->>'sourceId')::uuid;
  source_kind text := p->>'sourceKind';
  pos int := (p->>'position')::int;
  action text := p->>'action';
  note text := btrim(p->>'message');
  closure text := p->>'disposition';
  ctx jsonb; access jsonb; ref jsonb; enrollment text; refs jsonb;
  correction uuid;
  hash text := public.learn_publish_hash(p);
BEGIN
  IF surface='learner' THEN
    PERFORM public.learn_goal_actor();
    IF p IS NULL THEN
      RETURN (SELECT coalesce(jsonb_agg(public.learn_question_feedback_view(x,false,false)
          ORDER BY created_at DESC,id),'[]') FROM (
        SELECT * FROM public.learn_question_feedback WHERE owner_id=actor AND subject_id=p_subject
          AND (p_id IS NULL OR source_id=p_id)
        ORDER BY created_at DESC,id LIMIT 100
      ) x);
    END IF;
    IF action IS DISTINCT FROM 'submit' OR source_kind IS NULL OR source_kind NOT IN ('mock','practice') OR source IS NULL OR p_id IS NULL
      OR coalesce(length(note),0) NOT BETWEEN 1 AND 1200 OR pos IS NULL OR pos NOT BETWEEN 1 AND 60 THEN
      RAISE EXCEPTION 'INVALID_FEEDBACK' USING ERRCODE='22023';
    END IF;
    PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR SHARE;
    PERFORM 1 FROM public.learn_accounts WHERE user_id=actor AND active FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
    SELECT * INTO f FROM public.learn_question_feedback
      WHERE id=p_id AND owner_id=actor AND subject_id=p_subject;
    IF FOUND THEN
      IF (f.source_id,f.source_kind,f.position,f.message) IS DISTINCT FROM (source,source_kind,pos,note) THEN
        RAISE EXCEPTION 'FEEDBACK_CONFLICT' USING ERRCODE='23505';
      END IF;
      RETURN public.learn_question_feedback_view(f,false,false);
    END IF;
    IF source_kind='mock' THEN
      SELECT a.refs INTO refs FROM public.learn_mock_attempts a
        WHERE id=source AND owner_id=actor AND subject_id=p_subject;
      IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
      access := public.learn_mock_report(source,true,NULL,'{}',p_spec);
      IF access IS NULL THEN RETURN NULL; END IF;
    ELSE
      SELECT s.refs,s.enrollment_id INTO refs,enrollment FROM public.learn_practice_sessions s
        WHERE id=source AND owner_id=actor AND subject_id=p_subject;
      IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
      PERFORM 1 FROM public.learn_enrollments WHERE id=enrollment FOR SHARE;
      ctx := jsonb_build_object('kind','self_paced','enrollmentId',enrollment);
      access := public.learn_practice_session(p_subject,ctx,source,NULL,'[]',p_spec);
      IF (access->'questions'->(pos-1)->'response') IS NULL THEN RETURN NULL; END IF;
    END IF;
    ref := refs->(pos-1);
    IF ref IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
    INSERT INTO public.learn_question_feedback(id,owner_id,subject_id,source_kind,source_id,position,
      question_id,question_revision,message,created_at)
    VALUES(p_id,actor,p_subject,source_kind,source,pos,ref->>'id',(ref->>'revision')::bigint,note,public.learn_mock_now())
    RETURNING * INTO f;
    RETURN public.learn_question_feedback_view(f,false,false);
  END IF;

  PERFORM public.learn_study_admin(p_subject);
  IF p IS NULL AND p_id IS NULL THEN
    RETURN jsonb_build_object('metrics',public.learn_certification_metrics(p_subject),
      'pending',(SELECT count(*) FROM public.learn_question_feedback WHERE subject_id=p_subject AND state<>'closed'),
      'cases',(SELECT coalesce(jsonb_agg(public.learn_question_feedback_view(x,true,false)
        ORDER BY (state='closed'),CASE WHEN state<>'closed' THEN created_at END,created_at DESC,id),'[]') FROM (
        SELECT * FROM public.learn_question_feedback WHERE subject_id=p_subject
        ORDER BY (state='closed'),CASE WHEN state<>'closed' THEN created_at END,created_at DESC,id LIMIT 100
      ) x));
  END IF;
  IF p IS NULL THEN
    SELECT * INTO f FROM public.learn_question_feedback WHERE subject_id=p_subject AND id=p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
    RETURN public.learn_question_feedback_view(f,true,true);
  END IF;
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR UPDATE;
  PERFORM 1 FROM public.learn_accounts a JOIN public.learn_course_editors e USING(user_id)
    WHERE a.user_id=actor AND a.active AND e.subject_id=p_subject AND NOT e.revoked
      AND e.expires_at>statement_timestamp() FOR SHARE OF a,e;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  PERFORM public.learn_study_admin(p_subject);
  PERFORM 1 FROM public.learn_accounts a JOIN public.learn_question_feedback x ON x.owner_id=a.user_id
    WHERE x.subject_id=p_subject AND x.id=p_id FOR SHARE OF a;
  SELECT * INTO f FROM public.learn_question_feedback WHERE subject_id=p_subject AND id=p_id FOR UPDATE;
  IF NOT FOUND OR f.owner_id=actor THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  IF f.last_command=hash AND f.reviewer_id=actor THEN RETURN public.learn_question_feedback_view(f,true,true); END IF;
  IF f.revision IS DISTINCT FROM (p->>'expectedRevision')::bigint THEN
    RAISE EXCEPTION 'FEEDBACK_CONFLICT' USING ERRCODE='23505';
  END IF;
  IF action='claim' AND (f.state='open' OR f.state='reviewing' AND NOT EXISTS(
      SELECT 1 FROM public.learn_course_editors c JOIN public.learn_accounts u ON u.user_id=c.user_id AND u.active
      WHERE c.subject_id=p_subject AND c.user_id=f.reviewer_id AND NOT c.revoked AND c.expires_at>statement_timestamp())) THEN
    UPDATE public.learn_question_feedback SET state='reviewing',reviewer_id=actor,revision=revision+1,last_command=hash
      WHERE id=f.id RETURNING * INTO f;
  ELSIF action='close' AND f.state='reviewing' AND f.reviewer_id=actor
    AND closure IN ('no_issue','corrected') AND coalesce(length(note),0) BETWEEN 1 AND 1200 THEN
    IF closure='corrected' THEN
      SELECT correction_id INTO correction FROM public.learn_question_safety WHERE
        (subject_id,question_id,revision)=(p_subject,f.question_id,f.question_revision);
      IF correction IS NULL THEN
        correction := f.id;
        PERFORM public.learn_question_correct(p_subject,f.question_id,f.question_revision,correction,note);
      END IF;
    END IF;
    UPDATE public.learn_question_feedback SET state='closed',disposition=closure,correction_id=correction,
      resolution=note,closed_at=public.learn_mock_now(),revision=revision+1,last_command=hash
      WHERE id=f.id RETURNING * INTO f;
  ELSE
    RAISE EXCEPTION 'FEEDBACK_CONFLICT' USING ERRCODE='23505';
  END IF;
  RETURN public.learn_question_feedback_view(f,true,true);
END $$;

REVOKE ALL ON FUNCTION public.learn_certification_event(text,text,text,text,text,bigint,int,int,boolean),
  public.learn_certification_capture(),public.learn_certification_drill(uuid),public.learn_certification_erase(),
  public.learn_certification_metrics(text),public.learn_question_feedback_view(public.learn_question_feedback,boolean,boolean),
  public.learn_question_feedback_command(text,uuid,jsonb,text) FROM PUBLIC;
COMMIT;
