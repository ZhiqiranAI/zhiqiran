-- Explicit additive forward SQL; no runtime DDL, migration history, automatic offering or seed.
BEGIN;
ALTER TABLE public.learn_enrollments ADD COLUMN IF NOT EXISTS self_revision bigint NOT NULL DEFAULT 1 CHECK(self_revision>0);
CREATE TABLE IF NOT EXISTS public.learn_self_policies (
 offering_id text PRIMARY KEY REFERENCES public.learn_offerings(id),claim_mode text NOT NULL CHECK(claim_mode IN('manual_only','login_claim')),
 duration_days integer NOT NULL CHECK(duration_days BETWEEN 1 AND 3650),revision bigint NOT NULL DEFAULT 1 CHECK(revision>0)
);
CREATE TABLE IF NOT EXISTS public.learn_self_commands (
 actor_id text NOT NULL REFERENCES public.learn_accounts(user_id),request_id text NOT NULL,request_digest text NOT NULL,response jsonb NOT NULL,
 PRIMARY KEY(actor_id,request_id)
);
ALTER TABLE public.learn_self_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_self_commands ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learn_self_policies,public.learn_self_commands FROM PUBLIC;
DROP TRIGGER IF EXISTS learn_security_journal ON public.learn_self_policies;
CREATE TRIGGER learn_security_journal AFTER INSERT OR UPDATE OR DELETE ON public.learn_self_policies FOR EACH ROW EXECUTE FUNCTION public.learn_security_record();
-- Recovery cannot infer a post-backup free-claim policy. Existing recovery also disables all enrollments.
CREATE OR REPLACE FUNCTION public.learn_self_recovery_stop() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF NEW.quarantined THEN UPDATE public.learn_self_policies SET claim_mode='manual_only',revision=revision+1; END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_self_recovery_stop ON public.learn_recovery_boundary;
CREATE TRIGGER learn_self_recovery_stop AFTER UPDATE ON public.learn_recovery_boundary FOR EACH ROW EXECUTE FUNCTION public.learn_self_recovery_stop();
-- No old background task is resurrected by a later renewal of this stable identity.
CREATE OR REPLACE FUNCTION public.learn_self_stop_jobs() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$BEGIN
 IF OLD.mode='self_paced_online' AND (OLD.active,OLD.valid_from,OLD.valid_until) IS DISTINCT FROM (NEW.active,NEW.valid_from,NEW.valid_until) THEN
  UPDATE public.learn_jobs SET state='canceled',lease_until=NULL WHERE user_id=NEW.user_id AND input#>>'{context,enrollmentId}'=NEW.id AND state IN('queued','running','succeeded');
  UPDATE public.learn_package_jobs SET state='canceled',lease_until=NULL WHERE user_id=NEW.user_id AND context->>'enrollmentId'=NEW.id AND state IN('queued','running','succeeded');
 END IF;RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learn_self_stop_jobs ON public.learn_enrollments;
CREATE TRIGGER learn_self_stop_jobs AFTER UPDATE ON public.learn_enrollments FOR EACH ROW EXECUTE FUNCTION public.learn_self_stop_jobs();
REVOKE ALL ON FUNCTION public.learn_self_stop_jobs() FROM PUBLIC;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_self_available(p_offering text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM public.learn_offerings o JOIN public.learn_current_courses cc ON cc.subject_id=o.subject_id
 WHERE o.id=p_offering AND o.mode='self_paced_online' AND cc.payload#>'{subject,deliveryModes}'?'self_paced'
 AND EXISTS(SELECT 1 FROM public.learn_access_bindings b JOIN public.learn_content_items i ON i.id=b.content_id
  WHERE b.offering_id=o.id AND b.delivery_mode='self_paced_online' AND b.access_scope='learner_delivery' AND b.audience='learner' AND b.purpose='read' AND b.site_state='published' AND b.personal_condition='[]' AND i.site_state='published' AND NOT i.deleted
  AND EXISTS(WITH RECURSIVE path AS(SELECT n.*,ARRAY[n.id] seen,false cycle FROM public.learn_nodes n WHERE n.id=b.node_id UNION ALL SELECT n.*,p.seen||n.id,n.id=ANY(p.seen) FROM public.learn_nodes n JOIN path p ON n.id=p.parent_id WHERE NOT p.cycle)SELECT 1 FROM path HAVING bool_and(NOT hidden AND NOT cycle) AND bool_or(parent_id IS NULL))))
$$;
$definition$;
 END IF;
END $replay$;
-- Owner-only clock seam for controlled acceptance. Web receives only the facade without p_now.
CREATE OR REPLACE FUNCTION public.learn_self_claim_at(p_offering text,p_revision bigint,p_id text,p_now timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);policy public.learn_self_policies;e public.learn_enrollments;subject text;
BEGIN
 PERFORM public.learn_assert_actor();
 IF current_setting('learn.surface',true) IS DISTINCT FROM 'learner' OR NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) OR NOT public.learn_self_available(p_offering) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 -- All entitlement writers take offering then policy then enrollment, avoiding FK/advisory lock inversion.
 PERFORM 1 FROM public.learn_offerings WHERE id=p_offering FOR UPDATE;
 SELECT * INTO policy FROM public.learn_self_policies WHERE offering_id=p_offering FOR SHARE;
 IF NOT FOUND OR policy.claim_mode<>'login_claim' THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF policy.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'SELF_POLICY_CHANGED' USING ERRCODE='23505';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('self:'||actor||':'||p_offering,0));
 IF (SELECT count(*) FROM public.learn_enrollments WHERE user_id=actor AND offering_id=p_offering AND mode='self_paced_online')>1 THEN RAISE EXCEPTION 'AMBIGUOUS_ENROLLMENT' USING ERRCODE='23505';END IF;
 SELECT * INTO e FROM public.learn_enrollments WHERE user_id=actor AND offering_id=p_offering AND mode='self_paced_online' FOR UPDATE;
 IF FOUND THEN
  IF NOT e.active OR e.valid_from>p_now OR e.valid_until<=p_now THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 ELSE
  SELECT subject_id INTO subject FROM public.learn_offerings WHERE id=p_offering;
  INSERT INTO public.learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_from,valid_until) VALUES(p_id,actor,subject,p_offering,'self_paced_online',NULL,p_now,p_now+policy.duration_days*interval '24 hours') RETURNING * INTO e;
  INSERT INTO public.learn_audit_events(actor_user_id,action,target_id) VALUES(actor,'self.claim',e.id);
 END IF;
 RETURN jsonb_build_object('enrollmentId',e.id,'revision',e.self_revision,'validFrom',e.valid_from,'validUntil',e.valid_until);
END $$;
CREATE OR REPLACE FUNCTION public.learn_self_claim(p_offering text,p_revision bigint,p_id text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$SELECT public.learn_self_claim_at(p_offering,p_revision,p_id,statement_timestamp())$$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_self_index(p_manage boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);BEGIN
 PERFORM public.learn_assert_actor();
 IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) OR current_setting('learn.surface',true) IS DISTINCT FROM (CASE WHEN p_manage THEN 'management' ELSE 'learner' END) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF p_manage AND NOT EXISTS(SELECT 1 FROM public.learn_offerings o WHERE o.mode='self_paced_online' AND public.learn_people_allowed(o.subject_id,actor)) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('offerings',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'subjectId',o.subject_id,'title',s.title,'available',public.learn_self_available(o.id),'claimMode',coalesce(p.claim_mode,'manual_only'),'durationDays',p.duration_days,'policyRevision',coalesce(p.revision,0),'enrollments',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'userId',CASE WHEN p_manage THEN e.user_id ELSE NULL END,'revision',e.self_revision,'active',e.active,'validFrom',e.valid_from,'validUntil',e.valid_until,'status',CASE WHEN NOT e.active THEN 'revoked' WHEN e.valid_from>statement_timestamp() THEN 'scheduled' WHEN e.valid_until<=statement_timestamp() THEN 'expired' ELSE 'active' END)ORDER BY e.id),'[]')FROM public.learn_enrollments e WHERE e.offering_id=o.id AND e.mode='self_paced_online' AND (p_manage OR e.user_id=actor)))ORDER BY o.id),'[]')FROM public.learn_offerings o JOIN public.learn_subjects s ON s.id=o.subject_id LEFT JOIN public.learn_self_policies p ON p.offering_id=o.id WHERE o.mode='self_paced_online' AND CASE WHEN p_manage THEN public.learn_people_allowed(o.subject_id,actor) ELSE public.learn_self_available(o.id) OR EXISTS(SELECT 1 FROM public.learn_enrollments e WHERE e.user_id=actor AND e.offering_id=o.id AND e.mode='self_paced_online') END));
END $$;
$definition$;
 END IF;
END $replay$;
-- Preserve the later first-batch authorization facade on a compatibility replay.
DO $replay$ BEGIN
 IF to_regclass('public.learn_first_batch_offerings') IS NULL THEN
  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.learn_self_command(p jsonb,p_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);o public.learn_offerings;policy public.learn_self_policies;e public.learn_enrollments;prior public.learn_self_commands;result jsonb;action text:=p->>'action';hash text:=encode(sha256(convert_to(p::text,'UTF8')),'hex');
BEGIN
 PERFORM public.learn_assert_actor();
 SELECT * INTO o FROM public.learn_offerings WHERE id=p->>'offeringId' AND mode='self_paced_online' FOR UPDATE;
 IF NOT FOUND OR current_setting('learn.surface',true) IS DISTINCT FROM 'management' OR NOT public.learn_people_allowed(o.subject_id,actor) THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
 IF action NOT IN('policy','grant','revoke') OR action IS NULL OR p->>'requestId' IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p)k WHERE k NOT IN('action','offeringId','requestId','expectedRevision','claimMode','durationDays','userId','validFrom','validUntil')) THEN RAISE EXCEPTION 'INVALID_SELF' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('self-command:'||actor||':'||(p->>'requestId'),0));
 SELECT * INTO prior FROM public.learn_self_commands WHERE actor_id=actor AND request_id=p->>'requestId';
 IF FOUND THEN IF prior.request_digest<>hash THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT' USING ERRCODE='23505';END IF;RETURN prior.response||jsonb_build_object('replayed',true);END IF;
 IF action='policy' THEN
  SELECT * INTO policy FROM public.learn_self_policies WHERE offering_id=o.id FOR UPDATE;
  IF coalesce(policy.revision,0) IS DISTINCT FROM (p->>'expectedRevision')::bigint THEN RAISE EXCEPTION 'SELF_POLICY_CHANGED' USING ERRCODE='23505';END IF;
  INSERT INTO public.learn_self_policies(offering_id,claim_mode,duration_days,revision)VALUES(o.id,p->>'claimMode',(p->>'durationDays')::integer,coalesce(policy.revision,0)+1)ON CONFLICT(offering_id)DO UPDATE SET claim_mode=excluded.claim_mode,duration_days=excluded.duration_days,revision=excluded.revision;
  result:=jsonb_build_object('policyRevision',coalesce(policy.revision,0)+1);
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=p->>'userId' AND active)THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('self:'||(p->>'userId')||':'||o.id,0));
  IF (SELECT count(*)FROM public.learn_enrollments WHERE user_id=p->>'userId' AND offering_id=o.id AND mode='self_paced_online')>1 THEN RAISE EXCEPTION 'AMBIGUOUS_ENROLLMENT' USING ERRCODE='23505';END IF;
  SELECT * INTO e FROM public.learn_enrollments WHERE user_id=p->>'userId' AND offering_id=o.id AND mode='self_paced_online' FOR UPDATE;
  IF coalesce(e.self_revision,0) IS DISTINCT FROM (p->>'expectedRevision')::bigint THEN RAISE EXCEPTION 'SELF_GRANT_CHANGED' USING ERRCODE='23505';END IF;
  IF action='grant' THEN
   IF (p->>'validUntil')::timestamptz<=statement_timestamp() OR (p->>'validFrom')::timestamptz>=(p->>'validUntil')::timestamptz OR p->>'validFrom' IS NULL OR p->>'validUntil' IS NULL THEN RAISE EXCEPTION 'INVALID_SELF' USING ERRCODE='22023';END IF;
   IF e.id IS NULL THEN INSERT INTO public.learn_enrollments(id,user_id,subject_id,offering_id,mode,class_id,valid_from,valid_until)VALUES(p_id,p->>'userId',o.subject_id,o.id,'self_paced_online',NULL,(p->>'validFrom')::timestamptz,(p->>'validUntil')::timestamptz)RETURNING * INTO e;
   ELSE UPDATE public.learn_enrollments SET active=true,valid_from=(p->>'validFrom')::timestamptz,valid_until=(p->>'validUntil')::timestamptz,self_revision=self_revision+1 WHERE id=e.id RETURNING * INTO e;END IF;
  ELSE
   IF e.id IS NULL THEN RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501';END IF;
   UPDATE public.learn_enrollments SET active=false,self_revision=self_revision+1 WHERE id=e.id RETURNING * INTO e;
  END IF;
  result:=jsonb_build_object('enrollmentId',e.id,'revision',e.self_revision);
 END IF;
 INSERT INTO public.learn_self_commands VALUES(actor,p->>'requestId',hash,result);
 INSERT INTO public.learn_audit_events(actor_user_id,action,target_id)VALUES(actor,'self.'||action,coalesce(e.id,o.id));RETURN result;
END $$;
$definition$;
 END IF;
END $replay$;
REVOKE ALL ON FUNCTION public.learn_self_available(text),public.learn_self_claim_at(text,bigint,text,timestamptz),public.learn_self_claim(text,bigint,text),public.learn_self_index(boolean),public.learn_self_command(jsonb,text),public.learn_self_recovery_stop() FROM PUBLIC;
COMMIT;
