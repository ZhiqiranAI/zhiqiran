-- Explicit independent administrative step, not an auto-start script.
-- Roles learn_web_runtime / learn_worker_runtime must already be provisioned,
-- non-superuser, no schema CREATE or table ownership, no role inheritance to admin.
BEGIN;
GRANT USAGE ON SCHEMA public TO learn_web_runtime, learn_worker_runtime;
GRANT EXECUTE ON FUNCTION public.learn_resolve_access(text,text,text,jsonb),
 public.learn_enqueue_job(text,text,text,jsonb,integer,timestamptz), public.learn_cancel_job(text), public.learn_workspace_summary(), public.learn_course_management_index(), public.learn_import_course(jsonb,text,text), public.learn_read_course_draft(text), public.learn_read_current_course(text,jsonb), public.learn_read_course_block(text,jsonb), public.learn_current_course_snapshot(text,jsonb),
 public.learn_prepare_publish(text,text,text,jsonb,text,text), public.learn_review_publish(text,text,text,text,text,boolean,text),
 public.learn_publish_subject(text,text,text,text,text,bigint), public.learn_publication_context(text), public.learn_preview_publish_candidate(text,text,text)
, public.learn_people_index(), public.learn_people_command(jsonb,text,text), public.learn_invitation(text,boolean), public.learn_my_classes()
, public.learn_classroom_context(text), public.learn_classroom_command(text,jsonb,text), public.learn_session_materials(jsonb)
, public.learn_record_offline_delivery(text,jsonb,text)
 TO learn_web_runtime;
GRANT EXECUTE ON FUNCTION public.learn_claim_job(text,integer),
 public.learn_complete_job(text,text,bigint,text), public.learn_read_job_input(text,text,bigint) TO learn_worker_runtime;
COMMIT;
