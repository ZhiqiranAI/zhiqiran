-- Explicit initialization/forward SQL; Web/Flow never execute this on real DBs.
BEGIN;
CREATE OR REPLACE FUNCTION public.learn_workspace_summary() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE actor text:=current_setting('learn.actor_id',true);
BEGIN
 IF actor IS NULL OR actor='' OR current_setting('learn.surface',true) IS DISTINCT FROM 'learner' OR
  NOT EXISTS(SELECT 1 FROM public.learn_accounts WHERE user_id=actor AND active) THEN
  RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object(
  'selfPaced',(SELECT count(*) FROM public.learn_enrollments e WHERE e.user_id=actor AND e.mode='self_paced_online' AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp()),
  'cohort',(SELECT count(*) FROM public.learn_enrollments e JOIN public.learn_classes c ON c.id=e.class_id JOIN public.learn_memberships m ON m.class_id=c.id AND m.user_id=e.user_id
   WHERE e.user_id=actor AND e.mode='offline_cohort' AND e.active AND e.valid_from<=statement_timestamp() AND e.valid_until>statement_timestamp() AND m.active AND m.access_until>statement_timestamp() AND c.access_until>statement_timestamp() AND (c.state='active' OR c.alumni_access_enabled)),
  'personalGoals',(SELECT count(*) FROM public.learn_goals WHERE user_id=actor AND NOT deleted));
END $$;
REVOKE ALL ON FUNCTION public.learn_workspace_summary() FROM PUBLIC;
COMMIT;
