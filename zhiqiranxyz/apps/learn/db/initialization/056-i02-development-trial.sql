-- Extend the reviewed sample on the development reader. The database owner
-- registers an exact draft and a shorter, separately revocable video window.
BEGIN;

CREATE TABLE public.learn_i02_development_trials (
  subject_id text PRIMARY KEY REFERENCES public.learn_i01_private_trials(subject_id),
  database_name name NOT NULL DEFAULT current_database(),
  draft_digest text NOT NULL CHECK(draft_digest ~ '^[a-f0-9]{64}$'),
  valid_until timestamptz NOT NULL,
  video_until timestamptz NOT NULL CHECK(video_until<=valid_until)
);
ALTER TABLE public.learn_i02_development_trials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_i02_development_trials FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_i01_trial_plan(p_subject text,p_plan jsonb,p_payload jsonb,p_draft text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.learn_i01_private_trials t
    JOIN public.learn_accounts a ON a.user_id=t.mentor_id AND a.active
    JOIN public.learn_trial_test_accounts m ON m.user_id=a.user_id AND NOT m.revoked
    WHERE t.subject_id=p_subject
      AND p_plan->>'target'='trial'
      AND p_plan->'offeringIds'=jsonb_build_array(t.offering_id)
      AND p_plan->'trialUsers'=jsonb_build_array(jsonb_build_object('userId',t.learner_id,'surface','learner'))
      AND (p_plan->>'trialUntil')::timestamptz > statement_timestamp()
      AND (p_plan->>'trialUntil')::timestamptz <= least(t.valid_until,m.expires_at)
      AND p_payload#>>'{subject,contentStatus}'='synthetic'
      AND p_payload#>>'{markdownSource,offeringId}'=t.offering_id
      AND NOT EXISTS(SELECT 1 FROM public.learn_recovery_boundary WHERE quarantined)
      AND (
        (t.draft_digest=p_draft AND p_payload#>'{markdownSource,publicLessons}'='[]'
          AND jsonb_array_length(p_payload->'lessons')=1
          AND p_payload#>>'{lessons,0,id}'='prompt-basics.rewrite-a-prompt')
        OR EXISTS(
          SELECT 1 FROM public.learn_i02_development_trials d
          WHERE d.subject_id=t.subject_id AND d.database_name=current_database()
            AND d.draft_digest=p_draft AND d.valid_until>statement_timestamp()
            AND (p_plan->>'trialUntil')::timestamptz<=d.valid_until
            AND p_payload#>>'{markdownSource,access}'='mixed'
            AND p_payload#>'{markdownSource,publicLessons}'='["prompt-basics.what-is-a-prompt"]'
            AND (SELECT jsonb_agg(l->>'id' ORDER BY ordinal)
              FROM jsonb_array_elements(p_payload->'lessons') WITH ORDINALITY AS lesson(l,ordinal))
              ='["prompt-basics.what-is-a-prompt","prompt-basics.model-demo","prompt-basics.rewrite-a-prompt"]'
            AND p_payload#>>'{lessons,0,format}'='text'
            AND p_payload#>>'{lessons,1,format}'='video'
            AND NOT EXISTS (
              SELECT 1 FROM jsonb_array_elements(p_payload#>'{lessons,0,blocks}') b
              WHERE b->>'assetId' IS NOT NULL OR b->>'kind'<>'text'
            )
            AND NOT EXISTS (
              SELECT 1 FROM jsonb_array_elements(p_payload#>'{markdownSource,study}') s
              WHERE s->>'lessonId'='prompt-basics.what-is-a-prompt' AND (s->'manifest')?'video'
            )
            AND NOT EXISTS (
              SELECT 1 FROM jsonb_array_elements(p_plan->'artifacts') x WHERE x->>'purpose'='download'
                AND (x->>'assetId',x->>'nodeId') IS DISTINCT FROM
                  ('prompt-basics.original','prompt-basics.rewrite-a-prompt.node')
            )
        )
      )
  )
$$;

-- Only the canonical Learn reader on the configured development origins sets
-- this transaction-local flag. The owner row also binds the live draft and DB.
CREATE FUNCTION public.learn_i02_reader_window(p_subject text)
RETURNS TABLE(learner_id text,video_until timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT r.learner_id,d.video_until
  FROM public.learn_i01_trial_release(p_subject) r
  JOIN public.learn_course_publications p ON p.subject_id=p_subject
  JOIN public.learn_publish_candidates c ON c.id=p.candidate_id
  JOIN public.learn_i02_development_trials d ON d.subject_id=p.subject_id AND d.draft_digest=c.draft_digest
  WHERE current_setting('learn.i02_development_reader',true)='on'
    AND d.database_name=current_database() AND d.valid_until>statement_timestamp()
    AND r.payload#>'{markdownSource,publicLessons}'='["prompt-basics.what-is-a-prompt"]'
$$;

CREATE FUNCTION public.learn_i02_video_allowed(p_subject text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.learn_i02_reader_window(p_subject) w
    WHERE current_setting('learn.actor_id',true)=w.learner_id AND w.video_until>statement_timestamp()
  )
$$;

CREATE FUNCTION public.learn_i02_trial_projection(p_payload jsonb,p_development boolean,p_private boolean)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  WITH visible AS (
    SELECT lesson,ordinal
    FROM jsonb_array_elements(p_payload->'lessons') WITH ORDINALITY AS l(lesson,ordinal)
    WHERE CASE WHEN lesson->>'id'='prompt-basics.rewrite-a-prompt' THEN p_private ELSE p_development END
  ), study AS (
    SELECT s,ordinal
    FROM jsonb_array_elements(p_payload#>'{markdownSource,study}') WITH ORDINALITY AS entry(s,ordinal)
    WHERE EXISTS(SELECT 1 FROM visible WHERE lesson->>'id'=s->>'lessonId')
  )
  SELECT p_payload || jsonb_build_object(
    'lessons',(SELECT coalesce(jsonb_agg(lesson ORDER BY ordinal),'[]') FROM visible),
    'nodes',(SELECT coalesce(jsonb_agg(n ORDER BY ordinal),'[]')
      FROM jsonb_array_elements(p_payload->'nodes') WITH ORDINALITY AS entry(n,ordinal)
      WHERE EXISTS(SELECT 1 FROM visible WHERE lesson->>'id'=n->>'lessonId')),
    'markdownSource',(p_payload->'markdownSource') || jsonb_build_object(
      'access',CASE WHEN p_development THEN 'mixed' ELSE 'paid' END,
      'publicLessons',CASE WHEN p_development THEN p_payload#>'{markdownSource,publicLessons}' ELSE '[]' END,
      'study',(SELECT coalesce(jsonb_agg(s ORDER BY ordinal),'[]') FROM study),
      'media',(SELECT coalesce(jsonb_agg(m ORDER BY ordinal),'[]')
        FROM jsonb_array_elements(p_payload#>'{markdownSource,media}') WITH ORDINALITY AS entry(m,ordinal)
        WHERE EXISTS(SELECT 1 FROM study
          WHERE jsonb_path_exists(s->'manifest','$.** ? (@ == $asset)',jsonb_build_object('asset',m->'id'))))
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.learn_course_reader_release(p_subject text)
RETURNS TABLE(payload jsonb,digest text,offering_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT * FROM public.learn_reader_release(p_subject)
  WHERE NOT public.learn_i01_trial_reserved(p_subject)
  UNION ALL
  SELECT CASE WHEN r.payload#>'{markdownSource,publicLessons}'='[]' THEN r.payload
         ELSE public.learn_i02_trial_projection(r.payload,access.development,access.participant) END,
    r.digest,r.offering_id
  FROM public.learn_i01_trial_release(p_subject) r
  CROSS JOIN LATERAL (
    SELECT EXISTS(SELECT 1 FROM public.learn_i02_reader_window(p_subject)) AS development,
      coalesce(current_setting('learn.surface',true)='learner'
        AND current_setting('learn.actor_id',true) IN (r.learner_id,r.mentor_id),false) AS participant
  ) access
  WHERE access.development OR access.participant
$$;

CREATE OR REPLACE FUNCTION public.learn_prerequisite_allowed(p_subject text,p_lesson text,p_context jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NOT public.learn_first_batch_context(p_subject,p_context)
    OR (p_lesson='prompt-basics.model-demo' AND public.learn_i01_trial_reserved(p_subject)
      AND NOT public.learn_i02_video_allowed(p_subject))
  THEN RETURN false; END IF;
  RETURN public.learn_prerequisite_allowed_pre_batch(p_subject,p_lesson,p_context);
END $$;

-- Keep existing readers and prerequisite checks, extending the narrow access
-- decisions on their 055 definitions. Other subjects and formal checkout
-- continue through the existing formal publication path.
DO $migration$
DECLARE patch record; definition text;
BEGIN
  FOR patch IN SELECT * FROM (VALUES
    ('public.learn_read_online_course(text,text,boolean)',
      $old$SELECT * INTO r FROM public.learn_course_reader_release(p_subject);$old$,
      $new$IF public.learn_i01_trial_reserved(p_subject) AND (
          (p_lesson='prompt-basics.rewrite-a-prompt'
            AND NOT (public.learn_i01_trial_member(p_subject,actor,false)
              OR public.learn_i01_trial_member(p_subject,actor,true)))
          OR (p_lesson IN ('prompt-basics.what-is-a-prompt','prompt-basics.model-demo')
            AND NOT EXISTS(SELECT 1 FROM public.learn_i02_reader_window(p_subject)))
        ) THEN RETURN '{"state":"not_found"}'; END IF;
        SELECT * INTO r FROM public.learn_course_reader_release(p_subject);$new$),
    ('public.learn_read_online_course(text,text,boolean)',
      $old$IF enrollment IS NOT NULL THEN ctx:=jsonb_build_object$old$,
      $new$IF p_lesson='prompt-basics.model-demo' AND public.learn_i01_trial_reserved(p_subject)
          AND NOT public.learn_i02_video_allowed(p_subject) THEN enrollment:=NULL; END IF;
        IF enrollment IS NOT NULL THEN ctx:=jsonb_build_object$new$),
    ('public.learn_read_online_course(text,text,boolean)',
      $old$OR public.learn_i01_trial_member(p_subject,actor,true);$old$,
      $new$OR (p_lesson='prompt-basics.rewrite-a-prompt' AND public.learn_i01_trial_member(p_subject,actor,true));$new$),
    ('public.learn_read_current_course_before_controlled(text,jsonb)',
      $old$RETURN public.learn_read_current_course_base(p_subject,p_context);$old$,
      $new$IF public.learn_i01_trial_reserved(p_subject) AND EXISTS(
          SELECT 1 FROM public.learn_current_courses cc WHERE cc.subject_id=p_subject
            AND cc.payload#>'{markdownSource,publicLessons}'='["prompt-basics.what-is-a-prompt"]'
        ) THEN
          RETURN public.learn_i02_trial_projection(public.learn_read_current_course_base(p_subject,p_context),false,true);
        END IF;
        RETURN public.learn_read_current_course_base(p_subject,p_context);$new$)
  ) edits(signature,before_text,after_text) LOOP
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    IF length(definition)-length(replace(definition,patch.before_text,''))<>length(patch.before_text) THEN
      RAISE EXCEPTION 'I02_TRIAL_MIGRATION_BASELINE_MISMATCH: %',patch.signature;
    END IF;
    EXECUTE replace(definition,patch.before_text,patch.after_text);
  END LOOP;
END $migration$;

REVOKE ALL ON FUNCTION public.learn_i02_reader_window(text),public.learn_i02_video_allowed(text),
  public.learn_i02_trial_projection(jsonb,boolean,boolean) FROM PUBLIC;
COMMIT;
