-- Explicit independent administrative step, not an auto-start script.
-- Roles learn_web_runtime / learn_worker_runtime must already be provisioned,
-- non-superuser, no schema CREATE or table ownership, no role inheritance to admin.
BEGIN;
GRANT USAGE ON SCHEMA public TO learn_web_runtime, learn_worker_runtime;
GRANT EXECUTE ON FUNCTION public.learn_security_archive_version(),public.learn_security_archive_state() TO learn_web_runtime,learn_worker_runtime;
GRANT EXECUTE ON FUNCTION public.learn_resolve_access(text,text,text,jsonb),
 public.learn_enqueue_job(text,text,text,jsonb,integer,timestamptz), public.learn_cancel_job(text), public.learn_workspace_summary(), public.learn_course_management_index(), public.learn_import_course(jsonb,text,text), public.learn_read_course_draft(text), public.learn_read_current_course(text,jsonb), public.learn_read_course_block(text,jsonb), public.learn_current_course_snapshot(text,jsonb),
 public.learn_prepare_publish(text,text,text,jsonb,text,text), public.learn_review_publish(text,text,text,text,text,boolean,text),
 public.learn_publish_subject(text,text,text,text,text,bigint), public.learn_publication_context(text), public.learn_preview_publish_candidate(text,text,text)
, public.learn_file_review_index(text),public.learn_prepare_file_review(text,jsonb,text,text),public.learn_file_review_metadata(text,text),public.learn_read_file_review_page(text,text,integer),public.learn_decide_file_review(text,jsonb)
 ,public.learn_download_resource(text,text,jsonb),public.learn_download_index(text,jsonb)
 ,public.learn_prerequisite_allowed(text,text,jsonb)
,public.learn_assert_actor(),public.learn_record_failure(text,text,text,integer),public.learn_account_data(boolean),public.learn_first_batch_metrics(),public.learn_personal_resource(text),public.learn_privacy_command(jsonb),public.learn_support_command(jsonb,text),public.learn_operations_index()
,public.learn_self_claim(text,bigint,text),public.learn_self_index(boolean),public.learn_self_command(jsonb,text)
,public.learn_study_prepare(text,text,jsonb),public.learn_study_admin(text),public.learn_study_apply(text,jsonb,text),public.learn_study_read(text,text,jsonb),public.learn_study_task_access(text,text,jsonb,text)
,public.learn_study_video_manage(text),public.learn_study_video_part(text,uuid,text,boolean),public.learn_study_video_store(text,uuid,text,jsonb),public.learn_study_video_command(text,jsonb),public.learn_study_delivery_read(text,text,jsonb)
,public.learn_goal_index(text),public.learn_goal_detail(text,bigint),public.learn_goal_command(jsonb),public.learn_goal_export(),public.learn_prerequisite_account_data(),public.learn_prerequisite_admin(text),public.learn_prerequisite_apply(text,jsonb),public.learn_prerequisite_view(text,jsonb),public.learn_prerequisite_task(text,text,jsonb)
,public.learn_continuation_read(text,text),public.learn_continuation_session(text,text),public.learn_continuation_request(text,text,text),public.learn_continuation_command(text,text,jsonb),public.learn_continuation_lifecycle_export(),public.learn_completion_admin(text),public.learn_completion_apply(text,jsonb),public.learn_continuation_export()
 ,public.learn_attempt_index(text),public.learn_attempt_read(text),public.learn_attempt_snapshot(text,text,text,text),public.learn_attempt_command(text,jsonb),public.learn_attempt_file(text,text,text,text),public.learn_attempt_export()
 ,public.learn_review_owner_status(text),public.learn_review_request(text,jsonb),public.learn_review_read(text,boolean),public.learn_review_file(text,text),public.learn_review_decide(text,jsonb),public.learn_review_queue(boolean),public.learn_review_admin(),public.learn_review_admin_command(jsonb)
 ,public.learn_question_feedback_command(text,uuid,jsonb,text),public.learn_certification_drill(uuid)
 ,public.learn_question_impact(text,text,bigint),public.learn_question_correct(text,text,bigint,uuid,text),public.learn_assessment_export()
 ,public.learn_assessment_remediation(uuid,jsonb,jsonb,text)
 ,public.learn_mock_report(uuid,boolean,jsonb,jsonb,text)
 ,public.learn_mock_delivery(text,jsonb,uuid,jsonb)
 ,public.learn_mock_snapshot(text,jsonb,uuid,text,jsonb,text,bigint)
 ,public.learn_practice_review(text,jsonb,jsonb,jsonb,text)
 ,public.learn_practice_report(text,jsonb,uuid)
 ,public.learn_practice_session(text,jsonb,uuid,jsonb,jsonb,text)
 ,public.learn_blueprint_candidates(text,jsonb,text),public.learn_blueprint_publish(text,bigint,text,jsonb,jsonb),public.learn_blueprint_read(text,bigint),public.learn_retire_question_revision(text,text,bigint)
 ,public.learn_practice_questions(text,jsonb,text),public.learn_question_stem_conflicts(text,jsonb),public.learn_question_bank(text,text),public.learn_question_write(text,jsonb,bigint,text),public.learn_question_transition(text,jsonb,text,text)
 ,public.learn_certification_inventory(text)
 ,public.learn_retest_inbox(),public.learn_retest_todo_view(text),public.learn_record_practice_evidence(text,text,text,bigint),public.learn_practice_comparison(text)
 ,public.learn_retest_schedule_command(text,jsonb)
 ,public.learn_first_retest_feedback(text),public.learn_confirm_first_retest(text,text,bigint)
 ,public.learn_owner_evidence_export(text),public.learn_qa_generation(text,text),public.learn_tool_purge_clear(text,integer)
 ,public.learn_tool_evidence(text),public.learn_confirm_tool_evidence(text,bigint,text,jsonb)
 TO learn_web_runtime;
DO $$BEGIN
 IF to_regprocedure('public.learn_online_legacy_target(text,text)') IS NOT NULL THEN
  GRANT EXECUTE ON FUNCTION public.learn_online_legacy_target(text,text) TO learn_web_runtime;
 END IF;
 IF to_regprocedure('public.learn_read_online_course(text,text,boolean)') IS NOT NULL THEN
  GRANT EXECUTE ON FUNCTION public.learn_read_online_course(text,text,boolean) TO learn_web_runtime;
 END IF;
 IF to_regprocedure('public.learn_course_checkout(text,text)') IS NOT NULL THEN
  GRANT EXECUTE ON FUNCTION public.learn_course_checkout(text,text),
    public.learn_create_course_order(text,text,text),public.learn_my_course_orders(uuid),
    public.learn_manage_course_sale(text,integer,integer,boolean) TO learn_web_runtime;
 END IF;
 IF to_regprocedure('public.learn_simulate_alipay_payment(uuid)') IS NOT NULL THEN
  GRANT EXECUTE ON FUNCTION public.learn_simulate_alipay_payment(uuid),
    public.learn_settle_test_course_order(uuid,jsonb) TO learn_web_runtime;
 END IF;
 IF to_regprocedure('public.learn_run_test_payment_checks(integer)') IS NOT NULL THEN
  GRANT EXECUTE ON FUNCTION public.learn_run_test_payment_checks(integer) TO learn_worker_runtime;
  GRANT EXECUTE ON FUNCTION public.learn_my_test_payment_check(uuid,boolean),
    public.learn_payment_operations(jsonb) TO learn_web_runtime;
 END IF;
END $$;
GRANT EXECUTE ON FUNCTION public.learn_claim_job(text,integer),
 public.learn_mock_sweep(),public.learn_complete_job(text,text,bigint,text), public.learn_read_job_input(text,text,bigint),public.learn_review_escalate(),public.learn_claim_retest(),public.learn_deliver_retest(uuid,bigint,uuid) TO learn_worker_runtime;
-- Separate trusted preview publisher: no approval/table privilege. Never injected into converter.
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_preview_runtime') THEN
 GRANT USAGE ON SCHEMA public TO learn_preview_runtime;
 GRANT EXECUTE ON FUNCTION public.learn_file_review_input(text),public.learn_register_file_review(text,text,jsonb,text),public.learn_fail_file_review(text) TO learn_preview_runtime;
END IF;END $$;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_collector_runtime') THEN
 GRANT USAGE ON SCHEMA public TO learn_collector_runtime;
 GRANT EXECUTE ON FUNCTION public.learn_prepare_object_collection(text,text),public.learn_finish_object_collection(text,text),public.learn_next_collection() TO learn_collector_runtime;
END IF;END $$;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_conversion_runtime') THEN
 GRANT USAGE ON SCHEMA public TO learn_conversion_runtime;
 GRANT EXECUTE ON FUNCTION public.learn_claim_file_conversion(text,integer),public.learn_read_file_conversion(text,text,bigint),public.learn_finish_file_conversion(text,text,bigint,text,jsonb,text),public.learn_fail_file_conversion(text,text,bigint) TO learn_conversion_runtime;
END IF;END $$;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_identity_runtime') THEN
 GRANT USAGE ON SCHEMA public TO learn_identity_runtime;
 REVOKE EXECUTE ON FUNCTION public.learn_identity_event(text,bigint,text) FROM learn_identity_runtime;
 GRANT EXECUTE ON FUNCTION public.learn_security_archive_version(),public.learn_security_archive_state(),public.learn_mock_identity_event(text,bigint,text,timestamptz),public.learn_recovery_confirm_actor(text) TO learn_identity_runtime;
END IF;END $$;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_recovery_runtime') THEN
 GRANT USAGE ON SCHEMA public TO learn_recovery_runtime;
 GRANT EXECUTE ON FUNCTION public.learn_security_archive_version(),public.learn_security_archive_state(),public.learn_claim_maintenance(text,timestamptz),public.learn_finish_maintenance(jsonb,text,boolean,timestamptz),public.learn_recovery_checkpoint(),public.learn_recovery_lock(),public.learn_recovery_replay(jsonb),public.learn_recovery_open(text),public.learn_retention_run(timestamptz),public.learn_personal_purge_pending(),public.learn_personal_purge_finish(text) TO learn_recovery_runtime;
END IF;END $$;
-- All production transaction wrappers durably archive restrictive state.
DO $$DECLARE r text;BEGIN
 FOREACH r IN ARRAY ARRAY['learn_preview_runtime','learn_collector_runtime','learn_conversion_runtime'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('GRANT EXECUTE ON FUNCTION public.learn_security_archive_version(),public.learn_security_archive_state() TO %I',r);END IF;
 END LOOP;
END $$;
DO $$BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_media_runtime')THEN GRANT USAGE ON SCHEMA public TO learn_media_runtime;GRANT EXECUTE ON FUNCTION public.learn_register_study_media(text,text,integer),public.learn_security_archive_version(),public.learn_security_archive_state() TO learn_media_runtime;END IF;END $$;
DO $$DECLARE k text;BEGIN FOREACH k IN ARRAY ARRAY['submission','rule','mentor']LOOP IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='learn_'||k||'_runtime')THEN EXECUTE format('GRANT USAGE ON SCHEMA public TO %I','learn_'||k||'_runtime');EXECUTE format('GRANT EXECUTE ON FUNCTION public.learn_record_%s_result(jsonb),public.learn_prerequisite_withdraw(text),public.learn_assert_actor(),public.learn_security_archive_version(),public.learn_security_archive_state() TO %I',k,'learn_'||k||'_runtime');END IF;END LOOP;END $$;
COMMIT;
