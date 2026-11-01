-- Explicit fixture roles only. Production has no auto-assignment or budget seed.
INSERT INTO tool_manager_assignments SELECT 'u2',cap,true,p.expires_at FROM tool_principals p CROSS JOIN
 (VALUES('catalog:read'),('catalog:publish'),('catalog:disable'),('catalog:order')) v(cap) WHERE p.id='u2';
INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest,sample)
 SELECT id,owner_id,tool_id,'run',revision,label,'fixture-sample',sample FROM tool_runs ON CONFLICT(id) DO NOTHING;
