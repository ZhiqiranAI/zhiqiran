BEGIN;
CREATE TABLE tool_evidence_versions (
  run_id text NOT NULL REFERENCES tool_runs(id) ON DELETE CASCADE,
  id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  base_digest text NOT NULL CHECK (length(base_digest)=64),
  content text NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 24000),
  content_digest text NOT NULL CHECK (length(content_digest)=64),
  created_at bigint NOT NULL,
  PRIMARY KEY (run_id,id)
);
-- Delete the authority's manual revisions when the lifecycle purges its run.
CREATE FUNCTION tool_evidence_after_purge() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.purged AND NOT OLD.purged THEN
    DELETE FROM tool_evidence_versions WHERE run_id=NEW.id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tool_evidence_purge AFTER UPDATE OF purged ON tool_lifecycle_resources
  FOR EACH ROW WHEN (NEW.kind='run') EXECUTE FUNCTION tool_evidence_after_purge();
COMMIT;
