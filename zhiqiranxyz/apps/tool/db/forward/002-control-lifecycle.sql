-- Additive forward change; no startup production DDL or migration ledger.
BEGIN;
ALTER TABLE tool_definitions ADD COLUMN published boolean NOT NULL DEFAULT true;
CREATE TABLE tool_manager_assignments (
 actor_id text NOT NULL REFERENCES tool_principals(id), capability text NOT NULL CHECK(capability IN ('catalog:read','catalog:publish','catalog:disable','catalog:order')),
 active boolean NOT NULL, expires_at bigint NOT NULL, PRIMARY KEY(actor_id,capability)
);
CREATE TABLE tool_management_audit (
 id text PRIMARY KEY, actor_id text NOT NULL REFERENCES tool_principals(id), tool_id text NOT NULL REFERENCES tool_definitions(id),
 action text NOT NULL, previous_revision integer NOT NULL, current_revision integer NOT NULL, created_at bigint NOT NULL
);
CREATE TABLE tool_lifecycle_resources (
 id text PRIMARY KEY, owner_id text NOT NULL REFERENCES tool_principals(id), tool_id text NOT NULL REFERENCES tool_definitions(id),
 kind text NOT NULL CHECK(kind IN ('run','prompt','asset')), revision integer NOT NULL CHECK(revision>0),
 label text NOT NULL CHECK(length(label)<=160), content_digest text NOT NULL,
 sample boolean NOT NULL DEFAULT false, deleted_at bigint, restore_until bigint, purged boolean NOT NULL DEFAULT false
);
CREATE TABLE tool_resource_dependencies (
 child_id text NOT NULL REFERENCES tool_lifecycle_resources(id), parent_id text NOT NULL REFERENCES tool_lifecycle_resources(id),
 parent_revision integer NOT NULL, PRIMARY KEY(child_id,parent_id), CHECK(child_id<>parent_id)
);
CREATE INDEX tool_resources_owner ON tool_lifecycle_resources(owner_id,tool_id,kind);
INSERT INTO tool_lifecycle_resources(id,owner_id,tool_id,kind,revision,label,content_digest,sample,deleted_at,restore_until)
 SELECT id,owner_id,tool_id,'run',revision,label,'legacy-run',sample,CASE WHEN deleted THEN 0 ELSE NULL END,CASE WHEN deleted THEN 0 ELSE NULL END FROM tool_runs;
REVOKE ALL ON tool_manager_assignments,tool_management_audit,tool_lifecycle_resources,tool_resource_dependencies FROM PUBLIC;
COMMIT;
