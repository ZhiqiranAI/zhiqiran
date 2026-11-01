-- Additive only. Apply explicitly; no startup DDL or migration-history table.
BEGIN;
ALTER TABLE tool_runs ADD COLUMN IF NOT EXISTS read_schema text NOT NULL DEFAULT 'tool-run-v0';
CREATE TABLE IF NOT EXISTS tool_engine_policy (
 tool_id text PRIMARY KEY, revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 dispatch_enabled boolean NOT NULL DEFAULT true, reason text NOT NULL DEFAULT 'INITIAL_COMPATIBLE'
);
INSERT INTO tool_engine_policy(tool_id) VALUES('prompt-optimizer') ON CONFLICT(tool_id) DO NOTHING;
CREATE TABLE IF NOT EXISTS tool_engine_profiles (
 id text PRIMARY KEY, engine_build text NOT NULL, adapter_version text NOT NULL, configuration jsonb NOT NULL,
 execution_retired boolean NOT NULL DEFAULT false, created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS tool_engine_switch_audit (
 id text PRIMARY KEY, tool_id text NOT NULL, previous_digest text NOT NULL, next_digest text NOT NULL,
 result text NOT NULL, issues jsonb NOT NULL, created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS tool_history_references (
 id text PRIMARY KEY, reader_schema text NOT NULL, kind text NOT NULL CHECK(kind IN ('asset','history','backup')),
 retain_until bigint, released boolean NOT NULL DEFAULT false
);
REVOKE ALL ON tool_engine_policy,tool_engine_profiles,tool_engine_switch_audit,tool_history_references FROM PUBLIC;
COMMIT;
