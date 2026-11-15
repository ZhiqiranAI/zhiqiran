-- Explicit local PGlite setup. This file is outside the deployment SQL plan.
CREATE TABLE public.learn_rv04_trust_root (
  singleton boolean PRIMARY KEY CHECK (singleton),
  issuer_sha256 text NOT NULL
);
CREATE TABLE public.learn_rv04_operator (
  actor text PRIMARY KEY REFERENCES public.learn_accounts(user_id)
);
CREATE TABLE public.learn_rv04_permit (
  id text PRIMARY KEY,
  digest text NOT NULL,
  issuer text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE public.learn_rv04_material (
  asset_id text PRIMARY KEY REFERENCES public.learn_assets(id),
  permit_id text NOT NULL REFERENCES public.learn_rv04_permit(id),
  sha256 text NOT NULL,
  uses jsonb NOT NULL
);
CREATE TABLE public.learn_rv04_offline_review (
  candidate_id text NOT NULL,
  target_id text NOT NULL,
  reviewer text NOT NULL REFERENCES public.learn_accounts(user_id),
  evidence text NOT NULL,
  file_sha256 text NOT NULL,
  note text NOT NULL,
  PRIMARY KEY (candidate_id, target_id, reviewer, evidence),
  FOREIGN KEY (candidate_id, target_id) REFERENCES public.learn_publish_artifact_targets(candidate_id, id)
);

CREATE FUNCTION public.learn_rv04_permitted(p_asset text, p_sha text, p_binding jsonb)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT current_setting('learn.runtime_mode', true) = 'fixture' AND EXISTS (
    SELECT 1 FROM public.learn_rv04_material m
    JOIN public.learn_rv04_permit p ON p.id = m.permit_id
    WHERE m.asset_id = p_asset AND m.sha256 = p_sha AND NOT p.revoked
      AND p.expires_at > statement_timestamp()
      AND m.uses @> jsonb_build_array(p_binding)
  )
$$;

CREATE FUNCTION public.learn_rv04_guard_candidate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE candidate public.learn_publish_candidates; binding jsonb;
BEGIN
  SELECT * INTO candidate FROM public.learn_publish_candidates WHERE id = NEW.candidate_id;
  IF candidate.subject_id <> 'rv04-synthetic' THEN RETURN NEW; END IF;
  SELECT value INTO binding FROM jsonb_array_elements(candidate.manifest->'bindings')
    WHERE value->>'id' = NEW.data->>'bindingId';
  IF NOT coalesce(public.learn_rv04_permitted(NEW.data->>'assetId', NEW.data->>'fileSha256',
    jsonb_build_object('nodeId', binding->'nodeId', 'audience', binding->'audience',
      'offeringId', binding->'offeringId', 'releaseMode', binding->'releaseMode',
      'stageKey', binding->'stageKey', 'purpose', binding->'purpose')), false) THEN
    RAISE EXCEPTION 'RV04_PERMIT_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.approved AND NOT EXISTS (
    SELECT 1 FROM public.learn_rv04_offline_review r
    WHERE r.candidate_id = NEW.candidate_id AND r.target_id = NEW.id
      AND r.reviewer = NEW.reviewer AND r.evidence = NEW.evidence
      AND r.reviewer <> candidate.prepared_by
      AND r.reviewer = current_setting('learn.actor_id', true)
  ) THEN
    RAISE EXCEPTION 'RV04_OFFLINE_REVIEW_REQUIRED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER learn_rv04_candidate BEFORE INSERT OR UPDATE OF approved, reviewer, evidence
  ON public.learn_publish_artifact_targets FOR EACH ROW EXECUTE FUNCTION public.learn_rv04_guard_candidate();

CREATE FUNCTION public.learn_rv04_target_current(p_binding text, p_asset text, p_sha text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.learn_access_bindings b
    WHERE b.id = p_binding AND b.asset_id = p_asset AND
      (b.subject_id <> 'rv04-synthetic' OR public.learn_rv04_permitted(p_asset, p_sha,
        jsonb_build_object('nodeId', b.node_id, 'audience', b.audience, 'offeringId', b.offering_id,
          'releaseMode', b.release_mode, 'stageKey', b.stage_key, 'purpose', b.purpose)))
  )
$$;

CREATE FUNCTION public.learn_rv04_guard_target()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.active AND EXISTS (SELECT 1 FROM public.learn_assets WHERE id=NEW.asset_id AND subject_id='rv04-synthetic') THEN
    IF NOT public.learn_rv04_target_current(NEW.binding_id, NEW.asset_id, NEW.file_sha256) THEN
      RAISE EXCEPTION 'RV04_PERMIT_REQUIRED' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.learn_publish_artifact_targets t
      JOIN public.learn_rv04_offline_review r ON r.candidate_id=t.candidate_id AND r.target_id=t.id
        AND r.reviewer=t.reviewer AND r.evidence=t.evidence AND r.file_sha256=NEW.file_sha256
      WHERE t.id=NEW.id AND t.approved AND t.data->>'approvalNonce'=NEW.approval_nonce
        AND t.data->>'bindingId'=NEW.binding_id AND t.data->>'assetId'=NEW.asset_id
    ) THEN
      RAISE EXCEPTION 'RV04_OFFLINE_REVIEW_REQUIRED' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER learn_rv04_target BEFORE INSERT OR UPDATE OF active, asset_id, file_sha256, approval_nonce
  ON public.learn_download_targets FOR EACH ROW EXECUTE FUNCTION public.learn_rv04_guard_target();

ALTER FUNCTION public.learn_file_approval_current(text) RENAME TO learn_file_approval_before_rv04;
CREATE FUNCTION public.learn_file_approval_current(p_target text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT public.learn_file_approval_before_rv04(p_target) AND NOT EXISTS (
    SELECT 1 FROM public.learn_download_targets t JOIN public.learn_assets a ON a.id=t.asset_id
    WHERE t.id = p_target AND a.subject_id='rv04-synthetic'
      AND NOT public.learn_rv04_target_current(t.binding_id, t.asset_id, t.file_sha256)
  )
$$;

REVOKE ALL ON public.learn_rv04_trust_root, public.learn_rv04_operator, public.learn_rv04_permit,
  public.learn_rv04_material, public.learn_rv04_offline_review FROM PUBLIC;
REVOKE ALL ON FUNCTION public.learn_rv04_permitted(text,text,jsonb),
  public.learn_rv04_guard_candidate(), public.learn_rv04_target_current(text,text,text),
  public.learn_rv04_guard_target(), public.learn_file_approval_current(text),
  public.learn_file_approval_before_rv04(text) FROM PUBLIC;
