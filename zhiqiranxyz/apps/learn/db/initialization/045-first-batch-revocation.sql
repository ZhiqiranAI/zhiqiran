-- The trial allowlist is an additional authorization, not an on/off display switch.
BEGIN;

CREATE FUNCTION public.learn_first_batch_retire_enrollments() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE learner text;
BEGIN
  -- Changing a still-live deadline for the same approval preserves current access.
  IF TG_OP='UPDATE' AND OLD.valid_until>statement_timestamp() AND NEW.valid_until>statement_timestamp() THEN
    IF TG_TABLE_NAME='learn_first_batch_audience' THEN
      IF (OLD.offering_id,OLD.user_id)=(NEW.offering_id,NEW.user_id) THEN RETURN NULL; END IF;
    ELSIF (OLD.offering_id,OLD.content_digest)=(NEW.offering_id,NEW.content_digest) THEN RETURN NULL;
    END IF;
  END IF;
  IF TG_TABLE_NAME='learn_first_batch_audience' THEN learner:=OLD.user_id; END IF;
  UPDATE public.learn_enrollments SET active=false,self_revision=self_revision+1
    WHERE offering_id=OLD.offering_id AND mode='self_paced_online' AND active
      AND (learner IS NULL OR user_id=learner);
  RETURN NULL;
END $$;

CREATE TRIGGER learn_first_batch_retire AFTER UPDATE OR DELETE ON public.learn_first_batch_offerings
  FOR EACH ROW EXECUTE FUNCTION public.learn_first_batch_retire_enrollments();
CREATE TRIGGER learn_first_batch_retire AFTER UPDATE OR DELETE ON public.learn_first_batch_audience
  FOR EACH ROW EXECUTE FUNCTION public.learn_first_batch_retire_enrollments();

CREATE FUNCTION public.learn_first_batch_retire_reviews() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE assignment text;
BEGIN
  IF NOT public.learn_first_batch_enforced() THEN RETURN NULL; END IF;
  -- Retest leases and QA generations are fenced by the existing enrollment triggers.
  FOR assignment IN
    UPDATE public.learn_review_assignments q SET revoked=true,revision=q.revision+1
    FROM public.learn_attempts a
    WHERE q.attempt_id=a.id AND a.enrollment_id=NEW.id AND NOT q.revoked
    RETURNING q.attempt_id
  LOOP
    PERFORM public.learn_review_retire(assignment);
  END LOOP;
  RETURN NULL;
END $$;
CREATE TRIGGER learn_first_batch_retire_reviews AFTER UPDATE OF active,valid_until,valid_from
  ON public.learn_enrollments FOR EACH ROW WHEN (
    OLD.mode='self_paced_online' AND OLD.active AND (
      NOT NEW.active OR NEW.valid_from>OLD.valid_from OR NEW.valid_until<OLD.valid_until
      OR (OLD.valid_until<=statement_timestamp() AND NEW.valid_until>OLD.valid_until)
    )
  ) EXECUTE FUNCTION public.learn_first_batch_retire_reviews();

REVOKE ALL ON FUNCTION public.learn_first_batch_retire_enrollments(),public.learn_first_batch_retire_reviews() FROM PUBLIC;
COMMIT;
