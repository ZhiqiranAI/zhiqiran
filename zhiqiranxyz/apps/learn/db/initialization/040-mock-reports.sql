BEGIN;

ALTER TABLE public.learn_mock_attempts ADD COLUMN repeated boolean NOT NULL DEFAULT false;
WITH ordered AS (
  SELECT id,row_number() OVER(PARTITION BY owner_id,subject_id,paper ORDER BY started_at,id) AS n
  FROM public.learn_mock_attempts
)
UPDATE public.learn_mock_attempts a SET repeated=true FROM ordered o WHERE a.id=o.id AND o.n>1;
CREATE INDEX learn_mock_owner_history ON public.learn_mock_attempts(owner_id,started_at DESC,id DESC);

CREATE FUNCTION public.learn_mock_classify_start() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  -- Update the scope row so concurrent starts under repeatable read cannot both
  -- classify themselves as the first exposure from a stale snapshot.
  UPDATE public.learn_accounts SET user_id=user_id WHERE user_id=NEW.owner_id;
  NEW.repeated := EXISTS(SELECT 1 FROM public.learn_mock_attempts
    WHERE owner_id=NEW.owner_id AND subject_id=NEW.subject_id AND paper=NEW.paper);
  RETURN NEW;
END $$;
CREATE TRIGGER learn_mock_classify_start BEFORE INSERT ON public.learn_mock_attempts
  FOR EACH ROW EXECUTE FUNCTION public.learn_mock_classify_start();

CREATE FUNCTION public.learn_mock_report(
  p_id uuid,p_review boolean,p_command jsonb,p_resources jsonb,p_spec text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  actor text := current_setting('learn.actor_id',true);
  a public.learn_mock_attempts;
  now_at timestamptz;
  ctx jsonb;
  access jsonb;
  enrollment text;
  subject text;
  review_allowed boolean := false;
  summary jsonb;
  detail jsonb;
  count_items integer;
  score integer;
  eligible jsonb;
  item jsonb;
  action text := p_command->>'action';
  session jsonb;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' OR actor IS NULL THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF p_id IS NULL THEN
    PERFORM 1 FROM public.learn_accounts WHERE user_id=actor AND active FOR SHARE;
    IF NOT FOUND OR p_review OR p_command IS NOT NULL THEN
      RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
    END IF;
    RETURN (SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h."startedAt" DESC,h.id DESC),'[]')
      FROM (SELECT id,paper,started_at "startedAt",repeated,seen FROM public.learn_mock_attempts
        WHERE owner_id=actor ORDER BY started_at DESC,id DESC LIMIT 100) h);
  END IF;

  SELECT subject_id,enrollment_id INTO subject,enrollment FROM public.learn_mock_attempts
    WHERE id=p_id AND owner_id=actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
  IF p_command IS NOT NULL THEN
    -- Practice writes use exclusive account/enrollment locks in the same order.
    PERFORM 1 FROM public.learn_subjects WHERE id=subject FOR SHARE;
    PERFORM 1 FROM public.learn_accounts WHERE user_id=actor FOR UPDATE;
    PERFORM 1 FROM public.learn_enrollments WHERE id=enrollment FOR UPDATE;
  END IF;
  a := public.learn_mock_lock(p_id);
  IF a.id IS NULL OR a.owner_id IS DISTINCT FROM actor OR NOT EXISTS(
    SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active
  ) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;

  now_at := public.learn_mock_now();
  a := public.learn_mock_settle(a,now_at,false);
  ctx := jsonb_build_object('kind','self_paced','enrollmentId',enrollment);
  IF a.validity='valid'
    AND EXISTS(SELECT 1 FROM public.learn_enrollments WHERE id=enrollment AND active
      AND now_at>=valid_from AND now_at<valid_until)
    AND NOT EXISTS(SELECT 1 FROM public.learn_mock_blocks b
      WHERE public.learn_mock_block_matches(a,b))
    AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.refs) r
      JOIN public.learn_question_retirements t ON t.subject_id=subject
        AND t.id=r->>'id' AND t.revision=(r->>'revision')::bigint) THEN
    BEGIN
      access := public.learn_prerequisite_view(subject,ctx);
      review_allowed := access->>'status' IS NOT DISTINCT FROM 'ready';
    EXCEPTION WHEN insufficient_privilege THEN
      review_allowed := false;
    END;
  END IF;

  IF (p_review OR p_command IS NOT NULL) AND NOT review_allowed THEN
    -- Return a sentinel so a newly observed validity correction still commits.
    RETURN NULL;
  END IF;
  summary := jsonb_build_object('id',a.id,'paper',a.paper,'blueprintRevision',a.blueprint_revision,
    'startedAt',a.started_at,'deadline',a.deadline,'closedAt',a.closed_at,'closeReason',a.close_reason,
    'validity',a.validity,'seen',a.seen,'repeated',a.repeated,'reviewAllowed',review_allowed);
  IF a.validity<>'valid' THEN RETURN summary; END IF;

  WITH items AS (
    SELECT x.n AS position,q.body,
      a.rules->'pointDomains'->>(q.body->>'pointId') AS domain,
      (a.rules->'scoreUnits'->>(q.body->>'type'))::int AS units,
      coalesce(a.answers->(x.n::text),'[]') AS selected,
      coalesce(a.answers->(x.n::text) @> (q.body->'answer')
        AND a.answers->(x.n::text) <@ (q.body->'answer'),false) AS correct,
      q.spec_digest=p_spec AS current_spec
    FROM jsonb_array_elements(a.refs) WITH ORDINALITY x(ref,n)
    JOIN public.learn_question_revisions q ON q.subject_id=a.subject_id AND q.id=x.ref->>'id'
      AND q.revision=(x.ref->>'revision')::bigint AND q.body->>'pool'=a.paper
  ), stats AS (
    SELECT 'domains' AS group_id,domain AS id,count(*) AS total,
      count(*) FILTER(WHERE selected<>'[]') AS answered,count(*) FILTER(WHERE correct) AS correct,
      coalesce(sum(units) FILTER(WHERE correct),0) AS units,sum(units) AS maximum
    FROM items GROUP BY domain
    UNION ALL
    SELECT 'types',body->>'type',count(*),count(*) FILTER(WHERE selected<>'[]'),
      count(*) FILTER(WHERE correct),coalesce(sum(units) FILTER(WHERE correct),0),sum(units)
    FROM items GROUP BY body->>'type'
  )
  SELECT count(*),coalesce(sum(i.units) FILTER(WHERE i.correct),0)::int,
    jsonb_build_object('answered',count(*) FILTER(WHERE i.selected<>'[]'),
      'scoreUnits',a.score_units,'unitsPerPoint',a.rules->'unitsPerPoint','maxUnits',a.rules->'maxUnits',
      'elapsedSeconds',floor(extract(epoch FROM (a.closed_at-a.started_at))),
      'domains',(SELECT jsonb_agg(to_jsonb(s)-'group_id'||jsonb_build_object('label',d.value->>'label') ORDER BY d.n)
        FROM jsonb_array_elements(a.rules->'domainOrder') WITH ORDINALITY d(value,n)
        JOIN stats s ON s.group_id='domains' AND s.id=d.value->>'id'),
      'types',(SELECT jsonb_agg(to_jsonb(s)-'group_id' ORDER BY s.id DESC) FROM stats s WHERE s.group_id='types')),
    CASE WHEN p_review OR p_command IS NOT NULL THEN
      coalesce(jsonb_agg(jsonb_build_object('position',i.position,'stem',i.body->>'stem','type',i.body->>'type',
        'pointId',i.body->>'pointId','options',i.body->'options','answer',i.body->'answer',
        'explanation',i.body->>'explanation','selected',i.selected,'correct',i.correct,'maxUnits',i.units,
        'canDrill',i.current_spec AND NOT i.correct AND p_resources ? (i.body->>'pointId'),
        'lessonIds',CASE WHEN i.current_spec THEN
          (SELECT coalesce(jsonb_agg(l->>'lessonId' ORDER BY l->>'lessonId'),'[]')
            FROM jsonb_array_elements(access->'lessons') l WHERE l->>'allowed'='true'
              AND (p_resources->(i.body->>'pointId')) ? (l->>'lessonId'))
          ELSE '[]'::jsonb END) ORDER BY i.position),'[]') END
    INTO count_items,score,detail,eligible FROM items i;
  IF count_items<>60 OR score IS DISTINCT FROM a.score_units
    OR jsonb_array_length(detail->'domains') IS DISTINCT FROM 7
    OR (SELECT sum((d->>'total')::int) FROM jsonb_array_elements(detail->'domains') d)<>60 THEN
    RAISE EXCEPTION 'MOCK_REPORT_CONFLICT' USING ERRCODE='23505';
  END IF;
  IF p_command IS NOT NULL THEN
    SELECT q INTO item FROM jsonb_array_elements(eligible) q WHERE q->>'position'=p_command->>'position';
    IF action='drill' AND item->>'canDrill'='true' THEN
      session := public.learn_practice_session(subject,ctx,(p_command->>'sessionId')::uuid,
        jsonb_build_object('action','start','mode','focused','target',item->>'pointId'),
        jsonb_build_array(item->>'pointId'),p_spec);
      RETURN jsonb_build_object('sessionId',session->>'id','enrollmentId',enrollment);
    ELSIF action='favorite' AND (item->'lessonIds') ? (p_command->>'lessonId') THEN
      RETURN public.learn_practice_review(subject,ctx,jsonb_build_object('action','mark','kind','lesson',
        'target',p_command->>'lessonId','enabled',p_command->'enabled'),p_resources,p_spec);
    END IF;
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF p_review THEN
    RETURN jsonb_build_object('enrollmentId',enrollment,'items',eligible,
      'favoriteLessonIds',(SELECT coalesce(jsonb_agg(target ORDER BY target),'[]')
        FROM public.learn_practice_marks WHERE owner_id=actor AND enrollment_id=enrollment
          AND kind='lesson' AND generation=public.learn_qa_generation(enrollment,subject)));
  END IF;
  RETURN summary||detail;
END $$;

REVOKE ALL ON FUNCTION public.learn_mock_classify_start(),
  public.learn_mock_report(uuid,boolean,jsonb,jsonb,text) FROM PUBLIC;
COMMIT;
