-- Apply after 048. Historical rows, objects and numbered migrations stay intact.
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.learn_online_download_binding(text)') IS NULL THEN
    RAISE EXCEPTION 'LEARN_REQUIRES_SQL048';
  END IF;
END $$;

-- Keep the first-batch check below the 048 facade, including on a replay of 048.
CREATE OR REPLACE FUNCTION public.learn_read_current_course_before_controlled(
  p_subject text, p_context jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.learn_first_batch_assert(public.learn_first_batch_context(p_subject, p_context));
  IF EXISTS (
    SELECT 1 FROM public.learn_course_publications
    WHERE subject_id = p_subject AND site_state = 'trial'
  ) AND NOT EXISTS (
    SELECT 1 FROM public.learn_subject_grants
    WHERE user_id = current_setting('learn.actor_id', true)
      AND subject_id = p_subject
      AND surface = current_setting('learn.surface', true)
      AND capability = 'trial_access'
      AND NOT revoked AND expires_at > statement_timestamp()
  ) THEN
    RAISE EXCEPTION 'ACCESS_DENIED' USING ERRCODE = '42501';
  END IF;
  RETURN public.learn_read_current_course_base(p_subject, p_context);
END $$;
REVOKE ALL ON FUNCTION public.learn_read_current_course_before_controlled(text,jsonb) FROM PUBLIC;

-- Dropping only retired entry points also removes any direct or inherited grant.
-- Old transactional permissions scripts cannot grant EXECUTE on missing RPCs.
DROP FUNCTION IF EXISTS
  public.learn_people_command(jsonb,text,text),
  public.learn_people_index(),
  public.learn_invitation(text,boolean),
  public.learn_my_classes(),
  public.learn_classroom_context(text),
  public.learn_classroom_command(text,jsonb,text),
  public.learn_session_materials(jsonb),
  public.learn_record_offline_delivery(text,jsonb,text),
  public.learn_record_checkpoint(text,jsonb,text),
  public.learn_projection_scope(text,text),
  public.learn_import_course_sources(jsonb,text,text,jsonb,text,text),
  public.learn_prepare_document(jsonb,text),
  public.learn_document_input(text),
  public.learn_finish_document(text,text,bigint,text),
  public.learn_fail_document(text),
  public.learn_enqueue_package(text,text,jsonb,jsonb,integer,timestamptz),
  public.learn_cancel_package(text),
  public.learn_package_status(text),
  public.learn_package_download(text),
  public.learn_claim_package(text,integer),
  public.learn_package_input(text,text,bigint),
  public.learn_complete_package(text,text,bigint,text,text,bigint),
  public.learn_fail_package(text,text,bigint),
  public.learn_reserve_package_output(text,text,bigint);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'learn_document_runtime') THEN
    REVOKE EXECUTE ON FUNCTION public.learn_security_archive_version(), public.learn_security_archive_state()
      FROM learn_document_runtime CASCADE;
  END IF;
END $$;

COMMIT;
