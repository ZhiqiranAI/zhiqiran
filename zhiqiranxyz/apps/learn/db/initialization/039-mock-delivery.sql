BEGIN;
ALTER TABLE public.learn_mock_attempts
  ADD COLUMN answer_revision integer NOT NULL DEFAULT 0,
  ADD COLUMN answers jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN last_save jsonb,
  ADD COLUMN closed_at timestamptz,
  ADD COLUMN closed_observed_at timestamptz,
  ADD COLUMN close_reason text CHECK (close_reason IN ('manual','timeout')),
  ADD COLUMN score_units integer,
  ADD COLUMN validity text NOT NULL DEFAULT 'open'
    CHECK (validity IN ('open','valid','interrupted','pending_review','invalidated')),
  ADD COLUMN scope_generation text,
  ADD COLUMN event_baseline bigint NOT NULL DEFAULT 0,
  ADD COLUMN needs_recheck boolean NOT NULL DEFAULT false;
CREATE INDEX learn_mock_due ON public.learn_mock_attempts(deadline) WHERE closed_at IS NULL AND validity='open';
CREATE INDEX learn_mock_recheck ON public.learn_mock_attempts(deadline) WHERE needs_recheck;

CREATE TABLE public.learn_mock_blocks (
  id uuid PRIMARY KEY,
  sequence bigint GENERATED ALWAYS AS IDENTITY,
  scope text NOT NULL CHECK (scope IN ('account','enrollment','expiry','paper','question')),
  target text NOT NULL,
  effective_at timestamptz,
  observed_at timestamptz NOT NULL,
  resolved_at timestamptz
);
CREATE INDEX learn_mock_block_target ON public.learn_mock_blocks(scope,target,sequence);
CREATE TABLE public.learn_mock_validity_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id uuid NOT NULL REFERENCES public.learn_mock_attempts ON DELETE CASCADE,
  validity text NOT NULL,
  effective_at timestamptz,
  observed_at timestamptz NOT NULL,
  processed_at timestamptz NOT NULL,
  block_id uuid REFERENCES public.learn_mock_blocks
);
ALTER TABLE public.learn_mock_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_mock_validity_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_mock_blocks,public.learn_mock_validity_log FROM PUBLIC;

CREATE FUNCTION public.learn_mock_now() RETURNS timestamptz LANGUAGE sql VOLATILE
SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT CASE WHEN current_setting('learn.runtime_mode',true)='fixture'
    THEN public.learn_review_now() ELSE clock_timestamp() END
$$;

CREATE FUNCTION public.learn_mock_paper_key(p_subject text,p_paper text,p_revision bigint)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_array(p_subject,p_paper,p_revision)::text
$$;
CREATE FUNCTION public.learn_mock_question_key(p_subject text,p_id text,p_revision bigint)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_array(p_subject,p_id,p_revision)::text
$$;

CREATE FUNCTION public.learn_mock_block_matches(
  a public.learn_mock_attempts,b public.learn_mock_blocks
) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
  SELECT CASE b.scope
    WHEN 'account' THEN b.target=public.learn_private_id(a.owner_id) AND b.sequence>a.event_baseline
    WHEN 'expiry' THEN b.target=a.enrollment_id AND b.sequence>a.event_baseline
    WHEN 'enrollment' THEN b.target=a.enrollment_id AND b.sequence>a.event_baseline
    WHEN 'paper' THEN b.target=public.learn_mock_paper_key(a.subject_id,a.paper,a.blueprint_revision)
    WHEN 'question' THEN EXISTS(SELECT 1 FROM jsonb_array_elements(a.refs) r
      WHERE b.target=public.learn_mock_question_key(a.subject_id,r->>'id',(r->>'revision')::bigint))
  END
$$;

-- The scope row must receive a new MVCC version. A lock alone would let a
-- repeatable-read start with an older snapshot miss a just-committed marker.
-- Triggers on account/enrollment updates already have a new scope row version.
CREATE FUNCTION public.learn_mock_record_block(
  p_id uuid,p_scope text,p_target text,p_effective timestamptz,p_touch_scope boolean DEFAULT true
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b public.learn_mock_blocks; now_at timestamptz;
BEGIN
  IF p_scope='account' THEN
    IF p_touch_scope THEN UPDATE public.learn_accounts SET user_id=user_id WHERE user_id=p_target; END IF;
    p_target := public.learn_private_id(p_target);
  ELSIF p_scope IN ('enrollment','expiry') THEN
    IF p_touch_scope THEN UPDATE public.learn_enrollments SET id=id WHERE id=p_target; END IF;
  ELSIF p_scope IN ('paper','question') THEN
    p_target := p_target::jsonb::text;
    UPDATE public.learn_subjects SET qa_generation=qa_generation WHERE id=p_target::jsonb->>0;
  ELSE
    RAISE EXCEPTION 'INVALID_MOCK_BLOCK' USING ERRCODE='22023';
  END IF;
  now_at := public.learn_mock_now();
  IF p_effective>now_at THEN RAISE EXCEPTION 'INVALID_MOCK_BLOCK' USING ERRCODE='22023'; END IF;
  INSERT INTO public.learn_mock_blocks(id,scope,target,effective_at,observed_at)
    VALUES(p_id,p_scope,p_target,p_effective,now_at)
    ON CONFLICT(id) DO UPDATE SET effective_at=excluded.effective_at,resolved_at=now_at
      WHERE learn_mock_blocks.scope=excluded.scope AND learn_mock_blocks.target=excluded.target
        AND learn_mock_blocks.effective_at IS NULL AND excluded.effective_at IS NOT NULL
    RETURNING * INTO b;
  IF NOT FOUND THEN
    IF NOT EXISTS(SELECT 1 FROM public.learn_mock_blocks WHERE id=p_id AND scope=p_scope
      AND target=p_target AND (p_effective IS NULL OR effective_at=p_effective)) THEN
      RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
    END IF;
    RETURN;
  END IF;
  UPDATE public.learn_mock_attempts a SET needs_recheck=true WHERE
    CASE b.scope WHEN 'account' THEN public.learn_private_id(a.owner_id)=b.target
      WHEN 'expiry' THEN a.enrollment_id=b.target
      WHEN 'enrollment' THEN a.enrollment_id=b.target
      ELSE a.subject_id=b.target::jsonb->>0 END
    AND public.learn_mock_block_matches(a,b);
END $$;

CREATE FUNCTION public.learn_mock_capture_block() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF TG_TABLE_NAME='learn_question_retirements' THEN
    PERFORM public.learn_mock_record_block(gen_random_uuid(),'question',
      public.learn_mock_question_key(NEW.subject_id,NEW.id,NEW.revision),public.learn_mock_now());
  ELSIF TG_TABLE_NAME='learn_accounts' THEN
    IF OLD.active AND NOT NEW.active THEN
      PERFORM public.learn_mock_record_block(gen_random_uuid(),'account',NEW.user_id,public.learn_mock_now(),false);
    END IF;
  ELSIF (OLD.active AND NOT NEW.active) OR NEW.valid_from>OLD.valid_from THEN
    PERFORM public.learn_mock_record_block(gen_random_uuid(),'enrollment',NEW.id,public.learn_mock_now(),false);
  END IF;
  IF TG_TABLE_NAME='learn_enrollments' THEN
    IF NEW.valid_until<OLD.valid_until AND NEW.valid_until<=public.learn_mock_now() THEN
      PERFORM public.learn_mock_record_block(gen_random_uuid(),'expiry',NEW.id,NEW.valid_until,false);
    ELSIF OLD.valid_until<NEW.valid_until AND OLD.valid_until<public.learn_mock_now() THEN
      PERFORM public.learn_mock_record_block(gen_random_uuid(),'expiry',NEW.id,OLD.valid_until,false);
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_mock_account_block AFTER UPDATE OF active ON public.learn_accounts
  FOR EACH ROW EXECUTE FUNCTION public.learn_mock_capture_block();
CREATE TRIGGER learn_mock_enrollment_block AFTER UPDATE OF active,valid_from,valid_until ON public.learn_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.learn_mock_capture_block();
CREATE TRIGGER learn_mock_question_block AFTER INSERT ON public.learn_question_retirements
  FOR EACH ROW EXECUTE FUNCTION public.learn_mock_capture_block();

-- Existing retirement rows predate the effective-time ledger. Hold them for reconciliation.
INSERT INTO public.learn_mock_blocks(id,scope,target,observed_at)
  SELECT gen_random_uuid(),'question',public.learn_mock_question_key(subject_id,id,revision),public.learn_mock_now()
  FROM public.learn_question_retirements;
UPDATE public.learn_mock_attempts SET needs_recheck=true;

CREATE FUNCTION public.learn_mock_lock(p_id uuid) RETURNS public.learn_mock_attempts
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a public.learn_mock_attempts;
BEGIN
  SELECT * INTO a FROM public.learn_mock_attempts WHERE id=p_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM 1 FROM public.learn_subjects WHERE id=a.subject_id FOR SHARE;
  PERFORM 1 FROM public.learn_accounts WHERE user_id=a.owner_id FOR SHARE;
  PERFORM 1 FROM public.learn_enrollments WHERE id=a.enrollment_id FOR SHARE;
  PERFORM 1 FROM public.learn_recovery_boundary WHERE id FOR SHARE;
  SELECT * INTO a FROM public.learn_mock_attempts WHERE id=p_id FOR UPDATE;
  RETURN a;
END $$;

CREATE FUNCTION public.learn_mock_settle(a public.learn_mock_attempts,p_now timestamptz,p_manual boolean)
RETURNS public.learn_mock_attempts LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  e public.learn_enrollments;
  cutoff timestamptz := coalesce(a.closed_at,CASE WHEN p_manual THEN p_now END,a.deadline);
  block public.learn_mock_blocks;
  unknown_block public.learn_mock_blocks;
  verdict text;
  effective timestamptz;
  observed timestamptz;
  cause uuid;
  generation text;
BEGIN
  SELECT * INTO e FROM public.learn_enrollments WHERE id=a.enrollment_id;
  SELECT b.* INTO block FROM public.learn_mock_blocks b
    WHERE public.learn_mock_block_matches(a,b) AND b.effective_at<=least(cutoff,p_now)
      AND (b.scope<>'expiry' OR b.effective_at<cutoff)
    ORDER BY b.effective_at,b.sequence LIMIT 1;
  SELECT b.* INTO unknown_block FROM public.learn_mock_blocks b
    WHERE public.learn_mock_block_matches(a,b) AND b.effective_at IS NULL
    ORDER BY b.sequence LIMIT 1;
  SELECT CASE WHEN a.scope_generation IS NULL
    THEN encode(sha256(convert_to(e.qa_generation::text||s.qa_generation::text||r.qa_generation::text,'UTF8')),'hex')
    ELSE s.qa_generation::text||r.qa_generation::text END
    INTO generation FROM public.learn_subjects s CROSS JOIN public.learn_recovery_boundary r
    WHERE s.id=a.subject_id AND r.id AND NOT r.quarantined;

  IF block.id IS NOT NULL OR e.valid_until<cutoff AND e.valid_until<=p_now THEN
    verdict := CASE WHEN a.closed_at IS NULL THEN 'interrupted' ELSE 'invalidated' END;
    effective := least(block.effective_at,CASE WHEN e.valid_until<cutoff AND e.valid_until<=p_now THEN e.valid_until END);
    IF effective=block.effective_at THEN
      cause := block.id;
      observed := coalesce(block.resolved_at,block.observed_at);
    ELSE
      observed := p_now;
    END IF;
  ELSIF a.validity IN ('interrupted','invalidated') THEN
    verdict := a.validity;
  ELSIF unknown_block.id IS NOT NULL OR generation IS DISTINCT FROM coalesce(a.scope_generation,a.generation) THEN
    verdict := 'pending_review';
    cause := unknown_block.id;
    observed := unknown_block.observed_at;
  ELSIF a.closed_at IS NOT NULL OR p_now>=a.deadline OR p_manual THEN
    verdict := 'valid';
    IF a.closed_at IS NULL THEN
      a.closed_at := CASE WHEN p_now>=a.deadline THEN a.deadline ELSE p_now END;
      a.close_reason := CASE WHEN p_now>=a.deadline THEN 'timeout' ELSE 'manual' END;
      a.closed_observed_at := p_now;
      SELECT sum(CASE WHEN selected @> (q.body->'answer') AND selected <@ (q.body->'answer')
        THEN (a.rules->'scoreUnits'->>(q.body->>'type'))::int ELSE 0 END)::int INTO a.score_units
        FROM jsonb_array_elements(a.refs) WITH ORDINALITY x(ref,n)
        JOIN public.learn_question_revisions q ON q.subject_id=a.subject_id AND q.id=x.ref->>'id'
          AND q.revision=(x.ref->>'revision')::bigint
        CROSS JOIN LATERAL (SELECT a.answers->(x.n::text) selected) response;
    END IF;
    effective := a.closed_at;
  ELSE
    verdict := 'open';
  END IF;
  IF verdict IS DISTINCT FROM a.validity THEN
    INSERT INTO public.learn_mock_validity_log(attempt_id,validity,effective_at,observed_at,processed_at,block_id)
      VALUES(a.id,verdict,effective,coalesce(observed,p_now),p_now,cause);
  END IF;
  UPDATE public.learn_mock_attempts SET validity=verdict,closed_at=a.closed_at,
    closed_observed_at=a.closed_observed_at,close_reason=a.close_reason,score_units=a.score_units,
    needs_recheck=false
    WHERE id=a.id AND (validity IS DISTINCT FROM verdict OR needs_recheck);
  a.validity := verdict;
  RETURN a;
END $$;

ALTER FUNCTION public.learn_mock_snapshot(text,jsonb,uuid,text,jsonb,text,bigint) RENAME TO learn_mock_snapshot_internal;
DO $$BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_web_runtime') THEN
    REVOKE ALL ON FUNCTION public.learn_mock_snapshot_internal(text,jsonb,uuid,text,jsonb,text,bigint) FROM learn_web_runtime;
  END IF;
END $$;

CREATE FUNCTION public.learn_mock_delivery(p_subject text,p_context jsonb,p_id uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  a public.learn_mock_attempts;
  actor text := current_setting('learn.actor_id',true);
  enrollment text := p_context->>'enrollmentId';
  now_at timestamptz;
  action text := p_command->>'action';
  position text := p_command->>'position';
  choices jsonb := p_command->'selected';
  q jsonb;
  snapshot jsonb;
  outcome text;
  allowed boolean;
BEGIN
  IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' OR actor IS NULL THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.learn_mock_attempts
      WHERE id=p_id AND (owner_id,subject_id,enrollment_id)=(actor,p_subject,enrollment)) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  a := public.learn_mock_lock(p_id);
  IF a.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';
  END IF;
  now_at := public.learn_mock_now();
  a := public.learn_mock_settle(a,now_at,false);
  allowed := false;
  IF a.validity='open' AND EXISTS(SELECT 1 FROM public.learn_enrollments
      WHERE id=enrollment AND active AND now_at>=valid_from AND now_at<valid_until) THEN
    BEGIN
      allowed := public.learn_prerequisite_view(p_subject,p_context)->>'status' IS NOT DISTINCT FROM 'ready';
    EXCEPTION WHEN insufficient_privilege THEN
      allowed := false;
    END;
  END IF;
  IF action IS NOT NULL THEN
    now_at := public.learn_mock_now();
    IF a.validity='open' AND now_at>=a.deadline THEN
      a := public.learn_mock_settle(a,now_at,false);
    END IF;
    IF action NOT IN ('save','submit') THEN
      RAISE EXCEPTION 'INVALID_REVIEW' USING ERRCODE='22023';
    END IF;
    IF a.validity='valid' AND a.close_reason='manual' AND action='submit' THEN
      outcome := CASE WHEN a.answer_revision=(p_command->>'expected')::integer THEN 'confirmed' ELSE 'conflict' END;
    ELSIF a.validity<>'open' OR NOT allowed THEN
      outcome := 'closed';
    ELSIF a.last_save=p_command THEN
      outcome := 'confirmed';
    ELSIF a.answer_revision IS DISTINCT FROM (p_command->>'expected')::integer THEN
      outcome := 'conflict';
    ELSIF action='submit' THEN
      a := public.learn_mock_settle(a,now_at,true);
      outcome := 'confirmed';
    ELSE
      IF position IS NULL OR position !~ '^([1-9]|[1-5][0-9]|60)$' OR jsonb_typeof(choices) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'INVALID_REVIEW' USING ERRCODE='22023';
      END IF;
      SELECT body INTO STRICT q FROM public.learn_question_revisions
        WHERE subject_id=p_subject AND id=a.refs->(position::int-1)->>'id'
          AND revision=(a.refs->(position::int-1)->>'revision')::bigint;
      IF (q->>'type'='single' AND jsonb_array_length(choices)>1)
        OR (SELECT count(DISTINCT v) FROM jsonb_array_elements(choices) v)<>jsonb_array_length(choices)
        OR EXISTS(SELECT 1 FROM jsonb_array_elements(choices) v
          WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(q->'options') opt WHERE opt->'id'=v)) THEN
        RAISE EXCEPTION 'INVALID_REVIEW' USING ERRCODE='22023';
      END IF;
      now_at := public.learn_mock_now();
      IF now_at>=a.deadline THEN
        a := public.learn_mock_settle(a,now_at,false);
        outcome := 'closed';
      ELSE
        UPDATE public.learn_mock_attempts SET answers=jsonb_set(answers,ARRAY[position],choices),
          answer_revision=answer_revision+1,last_save=p_command WHERE id=a.id RETURNING * INTO a;
        outcome := 'confirmed';
      END IF;
    END IF;
  END IF;
  IF allowed AND a.validity='open' THEN
    SELECT jsonb_build_object(
      'catalog',jsonb_agg(jsonb_build_object('id',q.id,'pointId',q.body->>'pointId','type',q.body->>'type') ORDER BY x.n),
      'questions',jsonb_agg(jsonb_build_object('position',x.n,'stem',q.body->>'stem',
        'options',q.body->'options','type',q.body->>'type') ORDER BY x.n)
    ) INTO snapshot
    FROM jsonb_array_elements(a.refs) WITH ORDINALITY x(ref,n)
    JOIN public.learn_question_revisions q ON q.subject_id=p_subject AND q.id=x.ref->>'id'
      AND q.revision=(x.ref->>'revision')::bigint;
  END IF;
  RETURN jsonb_build_object('id',a.id,'paper',a.paper,'blueprintRevision',a.blueprint_revision,
    'startedAt',a.started_at,'deadline',a.deadline,'seen',a.seen,'canStart',false,'questions',NULL,'rules',a.rules) || coalesce(snapshot,'{}')
    || jsonb_build_object('validity',a.validity,'outcome',outcome,'answerRevision',a.answer_revision,
      'answers',CASE WHEN snapshot IS NOT NULL THEN a.answers END,
      'scoreUnits',CASE WHEN a.validity='valid' THEN a.score_units END,'closedAt',a.closed_at,'closeReason',a.close_reason);
END $$;

CREATE FUNCTION public.learn_mock_snapshot(
  p_subject text,p_context jsonb,p_id uuid,p_paper text,p_rules jsonb,p_spec text,p_expected bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE snapshot jsonb; latest_revision bigint;
BEGIN
  PERFORM 1 FROM public.learn_subjects WHERE id=p_subject FOR SHARE;
  IF p_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.learn_mock_attempts WHERE id=p_id) THEN
    IF p_paper IS NOT NULL AND EXISTS(SELECT 1 FROM public.learn_mock_attempts WHERE id=p_id
      AND (owner_id,subject_id,enrollment_id)=(current_setting('learn.actor_id',true),p_subject,p_context->>'enrollmentId')
      AND (paper,blueprint_revision) IS DISTINCT FROM (p_paper,p_expected)) THEN
      RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
    END IF;
    RETURN public.learn_mock_delivery(p_subject,p_context,p_id,NULL);
  END IF;
  IF p_id IS NOT NULL THEN
    PERFORM 1 FROM public.learn_accounts WHERE user_id=current_setting('learn.actor_id',true) FOR UPDATE;
    PERFORM 1 FROM public.learn_enrollments WHERE id=p_context->>'enrollmentId'
      AND user_id=current_setting('learn.actor_id',true) FOR UPDATE;
    PERFORM 1 FROM public.learn_recovery_boundary WHERE id FOR SHARE;
    -- A duplicate start may have committed while waiting for the account lock.
    IF EXISTS(SELECT 1 FROM public.learn_mock_attempts WHERE id=p_id) THEN
      IF p_paper IS NOT NULL AND EXISTS(SELECT 1 FROM public.learn_mock_attempts WHERE id=p_id
        AND (owner_id,subject_id,enrollment_id)=(current_setting('learn.actor_id',true),p_subject,p_context->>'enrollmentId')
        AND (paper,blueprint_revision) IS DISTINCT FROM (p_paper,p_expected)) THEN
        RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
      END IF;
      RETURN public.learn_mock_delivery(p_subject,p_context,p_id,NULL);
    END IF;
  END IF;
  IF p_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.learn_mock_blocks WHERE effective_at IS NULL
    AND ((scope='account' AND target=public.learn_private_id(current_setting('learn.actor_id',true)))
      OR (scope IN ('enrollment','expiry') AND target=p_context->>'enrollmentId'))) THEN
    RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
  END IF;
  SELECT max(b.revision) INTO latest_revision FROM public.learn_question_blueprints b WHERE b.subject_id=p_subject;
  IF EXISTS(SELECT 1 FROM public.learn_mock_blocks WHERE scope='paper'
    AND target=public.learn_mock_paper_key(p_subject,p_paper,latest_revision))
    OR EXISTS(SELECT 1 FROM public.learn_question_blueprints b
      CROSS JOIN LATERAL jsonb_array_elements(b.manifest->p_paper) r
      JOIN public.learn_mock_blocks block ON block.scope='question'
        AND block.target=public.learn_mock_question_key(p_subject,r->>'id',(r->>'revision')::bigint)
      WHERE b.subject_id=p_subject AND b.revision=latest_revision) THEN
    RAISE EXCEPTION 'MOCK_CONFLICT' USING ERRCODE='23505';
  END IF;
  snapshot := public.learn_mock_snapshot_internal(p_subject,p_context,p_id,p_paper,p_rules,p_spec,p_expected);
  IF p_id IS NOT NULL THEN
    UPDATE public.learn_mock_attempts SET
      event_baseline=coalesce((SELECT max(sequence) FROM public.learn_mock_blocks),0),
      scope_generation=(SELECT s.qa_generation::text||r.qa_generation::text
        FROM public.learn_subjects s CROSS JOIN public.learn_recovery_boundary r WHERE s.id=p_subject AND r.id)
      WHERE id=p_id;
  END IF;
  RETURN snapshot || jsonb_build_object('validity',CASE WHEN p_id IS NOT NULL THEN 'open' END,
    'answerRevision',0,'answers',CASE WHEN p_id IS NOT NULL THEN '{}'::jsonb END,
    'scoreUnits',NULL,'closedAt',NULL,'closeReason',NULL,'outcome',NULL);
END $$;

-- Processes one durable due/dirty attempt. No session, content or grade output.
CREATE FUNCTION public.learn_mock_sweep() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE candidate uuid; a public.learn_mock_attempts; now_at timestamptz := public.learn_mock_now();
BEGIN
  SELECT id INTO candidate FROM public.learn_mock_attempts
    WHERE needs_recheck OR (closed_at IS NULL AND validity='open' AND deadline<=now_at)
    ORDER BY deadline,id LIMIT 1;
  IF candidate IS NULL THEN RETURN false; END IF;
  a := public.learn_mock_lock(candidate);
  IF a.id IS NOT NULL THEN PERFORM public.learn_mock_settle(a,public.learn_mock_now(),false); END IF;
  RETURN true;
END $$;

-- Central events carry provider effective time when attested. Missing time
-- is recorded as unknown and the same provider revision can resolve it.
CREATE FUNCTION public.learn_mock_identity_event(p_user text,p_revision bigint,p_status text,p_effective timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
  result := public.learn_identity_event(p_user,p_revision,p_status);
  IF p_status<>'active' THEN
    PERFORM public.learn_mock_record_block(
      md5(jsonb_build_array('identity',public.learn_private_id(p_user),p_revision)::text)::uuid,
      'account',p_user,CASE WHEN p_effective<=public.learn_mock_now() THEN p_effective END);
  END IF;
  RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.learn_mock_now(),public.learn_mock_paper_key(text,text,bigint),
  public.learn_mock_question_key(text,text,bigint),public.learn_mock_block_matches(public.learn_mock_attempts,public.learn_mock_blocks),
  public.learn_mock_record_block(uuid,text,text,timestamptz,boolean),public.learn_mock_capture_block(),
  public.learn_mock_lock(uuid),public.learn_mock_settle(public.learn_mock_attempts,timestamptz,boolean),
  public.learn_mock_delivery(text,jsonb,uuid,jsonb),public.learn_mock_snapshot(text,jsonb,uuid,text,jsonb,text,bigint),
  public.learn_mock_sweep(),public.learn_mock_identity_event(text,bigint,text,timestamptz) FROM PUBLIC;
COMMIT;
