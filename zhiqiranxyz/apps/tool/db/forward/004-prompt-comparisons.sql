-- Additive/repeatable only. Explicit forward application; never startup DDL.
BEGIN;
CREATE TABLE IF NOT EXISTS tool_prompt_comparisons (
 run_id text PRIMARY KEY REFERENCES tool_runs(id),
 assembly_version text NOT NULL,
 spec jsonb NOT NULL, spec_digest text NOT NULL,
 comparison jsonb, comparison_digest text,
 created_at bigint NOT NULL, purged boolean NOT NULL DEFAULT false,
 CHECK (purged OR ((comparison IS NULL) = (comparison_digest IS NULL)))
);
REVOKE ALL ON tool_prompt_comparisons FROM PUBLIC;
COMMIT;
