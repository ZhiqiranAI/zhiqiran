-- First confirmation is a durable reservation. Scheduling is a later revision.
BEGIN;
CREATE TABLE IF NOT EXISTS public.learn_first_retests (
  attempt_id text PRIMARY KEY REFERENCES public.learn_attempts(id) ON DELETE CASCADE,
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  review_id text NOT NULL REFERENCES public.learn_reviews(id) ON DELETE CASCADE,
  review_revision bigint NOT NULL CHECK (review_revision > 0),
  confirmed_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
ALTER TABLE public.learn_first_retests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_first_retests FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.learn_first_retest_status(
  a public.learn_attempts, feedback jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  plan public.learn_first_retests;
  eligible boolean;
BEGIN
  SELECT * INTO plan FROM public.learn_first_retests WHERE attempt_id=a.id;
  eligible := coalesce(public.learn_review_context_valid(a)
    AND public.learn_review_history_allowed(a)
    AND feedback->>'currentResult' IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM jsonb_array_elements(feedback->'feedback') r
      WHERE r->>'id'=feedback->>'headId'
        AND r->>'valid'='true'
        AND r->>'historicalOnly' IS DISTINCT FROM 'true'
        AND r->>'method'=feedback->>'requiredKind'
        AND length(btrim(r->>'publicFeedback'))>0
    ), false);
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

CREATE OR REPLACE FUNCTION public.learn_first_retest_feedback(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  feedback jsonb;
BEGIN
  a := public.learn_attempt_owner(p_id);
  feedback := public.learn_review_owner_status(p_id);
  RETURN feedback || jsonb_build_object('firstRetest',public.learn_first_retest_status(a,feedback));
END $$;

CREATE OR REPLACE FUNCTION public.learn_attempt_read(p_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  data jsonb;
  feedback jsonb;
BEGIN
  data := public.learn_attempt_read_v1(p_id);
  feedback := public.learn_first_retest_feedback(p_id);
  RETURN data || jsonb_build_object('review',feedback,'decision',CASE
    WHEN data->>'state'='draft' THEN 'not_submitted'
    WHEN feedback->>'currentResult' IS NOT NULL THEN feedback->>'currentResult'
    WHEN feedback->>'requiredKind'='mentor' THEN 'pending_mentor'
    WHEN feedback->>'requiredKind'='rule' THEN 'pending_rule'
    ELSE 'pending_submission'
  END);
END $$;

CREATE OR REPLACE FUNCTION public.learn_confirm_first_retest(
  p_id text, p_review text, p_revision bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_attempts;
  feedback jsonb;
  retest jsonb;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  a := public.learn_attempt_owner(p_id);
  -- Match the review writer's lock order and recheck under the locks.
  PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR UPDATE;
  PERFORM 1 FROM public.learn_accounts WHERE user_id=a.user_id FOR UPDATE;
  PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR UPDATE;
  PERFORM 1 FROM public.learn_attempts WHERE id=a.id FOR UPDATE;
  feedback := public.learn_first_retest_feedback(p_id);
  retest := feedback->'firstRetest';
  IF feedback->>'headId' IS DISTINCT FROM p_review
     OR (feedback->>'revision')::bigint IS DISTINCT FROM p_revision
     OR retest->>'state' NOT IN ('ready','confirmed') THEN
    RAISE EXCEPTION 'DATA_CONFLICT' USING ERRCODE='23505';
  END IF;
  IF retest->>'state'='confirmed' THEN
    RETURN retest;
  END IF;
  INSERT INTO public.learn_first_retests(attempt_id,review_id,review_revision)
    VALUES (p_id,p_review,p_revision)
    RETURNING jsonb_build_object('state','confirmed','planId',id,'confirmedAt',confirmed_at)
    INTO retest;
  RETURN retest;
END $$;

REVOKE ALL ON FUNCTION public.learn_first_retest_status(public.learn_attempts,jsonb),
  public.learn_first_retest_feedback(text),public.learn_confirm_first_retest(text,text,bigint) FROM PUBLIC;
COMMIT;
