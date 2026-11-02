-- Fixture intake only. The F04-01 profile has no model executor.
UPDATE tool_definitions SET status='enabled', configuration='{
  "engineBuild":"qa-intake-fixture", "adapterVersion":"document-qa-intake-v1",
  "upstreamCommit":"local", "templateVersion":"qa-intake-v1", "modelConfigDigest":"no-model",
  "messageAssemblyVersion":"qa-intake-v1", "schemaVersion":"tool-run-v1",
  "provider":"unavailable", "safeIdempotency":false, "priceVersion":"fixture-price-v1", "maxCost":1
}'::jsonb WHERE id='document-qa';
INSERT INTO tool_principals(id,active,expires_at)
  SELECT 'fixture-learner',true,expires_at FROM tool_principals WHERE id='u1'
  ON CONFLICT DO NOTHING;
INSERT INTO tool_entitlements(owner_id,tool_id,active,expires_at)
  SELECT id,'document-qa',true,expires_at FROM tool_principals WHERE id='fixture-learner'
  ON CONFLICT DO NOTHING;
