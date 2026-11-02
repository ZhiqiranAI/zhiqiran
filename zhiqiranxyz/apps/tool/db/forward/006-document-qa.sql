BEGIN;

CREATE TABLE tool_storage_objects (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES tool_principals(id),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  body text NOT NULL CHECK (octet_length(body) = size_bytes),
  UNIQUE (id, owner_id)
);
CREATE TABLE tool_assets (
  id text PRIMARY KEY REFERENCES tool_lifecycle_resources(id),
  owner_id text NOT NULL REFERENCES tool_principals(id),
  object_id text UNIQUE,
  file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 160),
  created_at bigint NOT NULL,
  reclaimed_at bigint,
  FOREIGN KEY (object_id, owner_id) REFERENCES tool_storage_objects(id, owner_id),
  CHECK ((object_id IS NULL) = (reclaimed_at IS NOT NULL))
);
CREATE TABLE tool_qa_run_sources (
  run_id text NOT NULL REFERENCES tool_runs(id),
  ordinal integer NOT NULL CHECK (ordinal BETWEEN 1 AND 3),
  kind text NOT NULL CHECK (kind IN ('text','asset','course')),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  PRIMARY KEY (run_id, ordinal)
);
CREATE INDEX tool_assets_owner ON tool_assets(owner_id, created_at DESC, id);
ALTER TABLE tool_storage_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_qa_run_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON tool_storage_objects, tool_assets, tool_qa_run_sources FROM PUBLIC;

COMMIT;
