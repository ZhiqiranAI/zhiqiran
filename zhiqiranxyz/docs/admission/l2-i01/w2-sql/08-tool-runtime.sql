-- Review only. Fresh Tool DB only. Run as w2i01_tool_owner after ledger and Tool 001-008.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'zhiqiranxyz_l2_i01_tool' OR current_user <> 'w2i01_tool_owner'
     OR to_regclass('public.xyz_ai_usage_ledger') IS NULL OR to_regclass('public.tool_identity_events') IS NULL THEN
    RAISE EXCEPTION 'W2_EXPECT_TOOL_BASELINE';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO w2i01_tool_web, w2i01_tool_worker;

-- Shared ledger locks the singleton control row with SELECT FOR UPDATE.
GRANT SELECT, UPDATE (id) ON public.xyz_ai_control TO w2i01_tool_web, w2i01_tool_worker;
GRANT SELECT ON public.xyz_ai_policies, public.xyz_ai_requests, public.xyz_ai_dispatches,
  public.xyz_ai_dispatch_attempts, public.xyz_ai_usage_ledger TO w2i01_tool_web, w2i01_tool_worker;
GRANT INSERT ON public.xyz_ai_requests TO w2i01_tool_web;
GRANT UPDATE (state, success_reserved, success_charged, result, error_code, lease_owner, lease_until)
  ON public.xyz_ai_requests TO w2i01_tool_web, w2i01_tool_worker;
GRANT UPDATE (lease_epoch, execution_deadline, retry_used) ON public.xyz_ai_requests TO w2i01_tool_worker;
GRANT INSERT ON public.xyz_ai_usage_ledger TO w2i01_tool_web, w2i01_tool_worker;
GRANT INSERT, UPDATE (cost_actual, cost_reserved, last_outcome, response, result_digest, provider_operation_id)
  ON public.xyz_ai_dispatches TO w2i01_tool_worker;
GRANT INSERT, UPDATE (outcome, seat_held, termination_evidence, sent_confirmed)
  ON public.xyz_ai_dispatch_attempts TO w2i01_tool_worker;

-- Web reads and writes its application paths. Seeds, catalog registration, engine changes and retention are separate.
GRANT SELECT ON public.tool_principals, public.tool_definitions, public.tool_entitlements, public.tool_runs,
  public.tool_run_steps, public.tool_run_events, public.tool_delegation_grants, public.tool_manager_assignments,
  public.tool_lifecycle_resources, public.tool_resource_dependencies, public.tool_engine_policy,
  public.tool_engine_profiles, public.tool_prompt_comparisons, public.tool_prompt_assets,
  public.tool_prompt_versions, public.tool_evidence_versions, public.tool_identity_events TO w2i01_tool_web;
GRANT INSERT ON public.tool_runs, public.tool_run_steps, public.tool_run_events, public.tool_delegation_grants,
  public.tool_lifecycle_resources, public.tool_resource_dependencies, public.tool_prompt_comparisons,
  public.tool_prompt_assets, public.tool_prompt_versions, public.tool_evidence_versions, public.tool_identity_events TO w2i01_tool_web;
GRANT DELETE ON public.tool_delegation_grants, public.tool_resource_dependencies TO w2i01_tool_web;
GRANT UPDATE (active) ON public.tool_principals, public.tool_manager_assignments TO w2i01_tool_web;
GRANT UPDATE (active, revision) ON public.tool_entitlements TO w2i01_tool_web;
GRANT UPDATE (revision, status) ON public.tool_identity_events TO w2i01_tool_web;
GRANT UPDATE (revision, deleted) ON public.tool_runs TO w2i01_tool_web;
GRANT UPDATE (revision, deleted_at, restore_until, purged, label, content_digest)
  ON public.tool_lifecycle_resources TO w2i01_tool_web;
GRANT UPDATE (parent_revision) ON public.tool_resource_dependencies TO w2i01_tool_web;
GRANT UPDATE (current_version_id, name, tags, revision, updated_at) ON public.tool_prompt_assets TO w2i01_tool_web;
GRANT UPDATE (deleted_with_asset) ON public.tool_prompt_versions TO w2i01_tool_web;

GRANT SELECT ON public.tool_principals, public.tool_definitions, public.tool_entitlements, public.tool_runs,
  public.tool_run_steps, public.tool_run_events, public.tool_lifecycle_resources, public.tool_resource_dependencies,
  public.tool_engine_policy, public.tool_engine_profiles, public.tool_prompt_comparisons,
  public.tool_prompt_assets, public.tool_prompt_versions TO w2i01_tool_worker;
GRANT INSERT ON public.tool_run_events TO w2i01_tool_worker;
GRANT UPDATE (state, output, output_digest, dispatch_id) ON public.tool_run_steps TO w2i01_tool_worker;
GRANT UPDATE (comparison, comparison_digest) ON public.tool_prompt_comparisons TO w2i01_tool_worker;

-- Service roles only. 00ae01c carries the authenticated end-user in application predicates, not the DB session.
-- Never use a client-writable GUC as proof of end-user identity.
GRANT SELECT, INSERT, DELETE ON public.tool_storage_objects TO w2i01_tool_web;
GRANT SELECT, INSERT, UPDATE (object_id, reclaimed_at, file_name) ON public.tool_assets TO w2i01_tool_web;
GRANT SELECT, INSERT ON public.tool_qa_run_sources TO w2i01_tool_web;
GRANT SELECT (run_id, ordinal, kind, size_bytes, sha256) ON public.tool_qa_run_sources TO w2i01_tool_worker;
GRANT SELECT (id, owner_id, file_name, object_id) ON public.tool_assets TO w2i01_tool_worker;
GRANT SELECT (id, owner_id, sha256, size_bytes, body) ON public.tool_storage_objects TO w2i01_tool_worker;

CREATE POLICY w2i01_storage_read ON public.tool_storage_objects FOR SELECT TO w2i01_tool_web USING (true);
CREATE POLICY w2i01_storage_upload ON public.tool_storage_objects FOR INSERT TO w2i01_tool_web
  WITH CHECK (EXISTS (SELECT FROM public.tool_principals p WHERE p.id = owner_id AND p.active));
CREATE POLICY w2i01_storage_reclaim ON public.tool_storage_objects FOR DELETE TO w2i01_tool_web
  USING (NOT EXISTS (SELECT FROM public.tool_assets a WHERE a.object_id = tool_storage_objects.id));

CREATE POLICY w2i01_asset_read ON public.tool_assets FOR SELECT TO w2i01_tool_web USING (true);
CREATE POLICY w2i01_asset_register ON public.tool_assets FOR INSERT TO w2i01_tool_web
  WITH CHECK (object_id IS NOT NULL AND EXISTS (SELECT FROM public.tool_lifecycle_resources r
     WHERE r.id = tool_assets.id AND r.owner_id = tool_assets.owner_id AND r.tool_id = 'document-qa' AND r.kind = 'asset' AND NOT r.purged));
CREATE POLICY w2i01_asset_reclaim ON public.tool_assets FOR UPDATE TO w2i01_tool_web
  USING (object_id IS NOT NULL AND EXISTS (SELECT FROM public.tool_lifecycle_resources r
     WHERE r.id = tool_assets.id AND r.owner_id = tool_assets.owner_id AND r.tool_id = 'document-qa' AND r.kind = 'asset' AND r.purged))
  WITH CHECK (object_id IS NULL AND reclaimed_at IS NOT NULL AND file_name = '[removed]');

CREATE POLICY w2i01_sources_read ON public.tool_qa_run_sources FOR SELECT TO w2i01_tool_web
  USING (EXISTS (SELECT FROM public.tool_runs r WHERE r.id = run_id AND r.tool_id = 'document-qa'));
CREATE POLICY w2i01_sources_register ON public.tool_qa_run_sources FOR INSERT TO w2i01_tool_web
  WITH CHECK (EXISTS (SELECT FROM public.tool_runs r WHERE r.id = run_id AND r.tool_id = 'document-qa' AND NOT r.deleted));

-- The shared Worker service can read only live attachment references on current QA leases.
CREATE VIEW public.w2i01_tool_live_qa_leases WITH (security_invoker = true) AS
  SELECT r.id, r.owner_id, r.input
  FROM public.tool_runs r JOIN public.xyz_ai_requests q ON q.id = r.id AND q.owner_id = r.owner_id
  WHERE r.tool_id = 'document-qa' AND NOT r.deleted
    AND q.category = 'tool' AND q.entity_id = 'document-qa' AND q.operation = 'qa' AND q.state = 'running'
    AND q.lease_owner IS NOT NULL AND q.lease_until > extract(epoch FROM statement_timestamp()) * 1000;
GRANT SELECT ON public.w2i01_tool_live_qa_leases TO w2i01_tool_worker;

CREATE POLICY w2i01_worker_sources ON public.tool_qa_run_sources FOR SELECT TO w2i01_tool_worker
  USING (EXISTS (SELECT FROM public.w2i01_tool_live_qa_leases job WHERE job.id = tool_qa_run_sources.run_id));
CREATE POLICY w2i01_worker_asset ON public.tool_assets FOR SELECT TO w2i01_tool_worker
  USING (EXISTS (
    SELECT FROM public.w2i01_tool_live_qa_leases job
    JOIN public.tool_lifecycle_resources asset ON asset.id = tool_assets.id AND asset.owner_id = job.owner_id
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(job.input->'sources') = 'array'
      THEN job.input->'sources' ELSE '[]'::jsonb END) source
    WHERE job.owner_id = tool_assets.owner_id AND asset.tool_id = 'document-qa' AND asset.kind = 'asset'
      AND asset.deleted_at IS NULL AND NOT asset.purged
      AND source->>'kind' = 'asset' AND source->>'id' = tool_assets.id
  ));
CREATE POLICY w2i01_worker_storage ON public.tool_storage_objects FOR SELECT TO w2i01_tool_worker
  USING (EXISTS (SELECT FROM public.tool_assets asset
    WHERE asset.object_id = tool_storage_objects.id AND asset.owner_id = tool_storage_objects.owner_id));
COMMIT;
