-- Explicit additive/repeatable forward SQL. No automatic runtime DDL or data rollback.
BEGIN;
CREATE TABLE IF NOT EXISTS tool_prompt_assets (
 id text PRIMARY KEY REFERENCES tool_lifecycle_resources(id),owner_id text NOT NULL,tool_id text NOT NULL CHECK(tool_id='prompt-optimizer'),
 name text NOT NULL,tags jsonb NOT NULL,revision integer NOT NULL CHECK(revision>0),current_version_id text,
 create_key text NOT NULL,create_digest text NOT NULL,created_at bigint NOT NULL,updated_at bigint NOT NULL,purged boolean NOT NULL DEFAULT false,
 UNIQUE(owner_id,create_key)
);
CREATE TABLE IF NOT EXISTS tool_prompt_versions (
 id text PRIMARY KEY REFERENCES tool_lifecycle_resources(id),asset_id text NOT NULL REFERENCES tool_prompt_assets(id),
 parent_id text REFERENCES tool_prompt_versions(id),ordinal integer NOT NULL CHECK(ordinal>0),asset_revision integer NOT NULL,
 snapshot jsonb NOT NULL,content_hash text NOT NULL,record_hash text NOT NULL,read_schema text NOT NULL DEFAULT 'prompt-asset-v1',
 request_key text NOT NULL,request_digest text NOT NULL,created_at bigint NOT NULL,
 deleted_with_asset boolean NOT NULL DEFAULT false,purged boolean NOT NULL DEFAULT false,
 UNIQUE(asset_id,ordinal),UNIQUE(asset_id,request_key)
);
CREATE INDEX IF NOT EXISTS tool_prompt_assets_owner ON tool_prompt_assets(owner_id,updated_at,id);
REVOKE ALL ON tool_prompt_assets,tool_prompt_versions FROM PUBLIC;
COMMIT;
