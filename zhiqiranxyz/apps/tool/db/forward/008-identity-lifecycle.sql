BEGIN;
CREATE TABLE tool_identity_events (
  owner_id text PRIMARY KEY,
  revision bigint NOT NULL CHECK(revision>0),
  status text NOT NULL CHECK(status IN ('active','disabled','deleted'))
);
REVOKE ALL ON tool_identity_events FROM PUBLIC;
COMMIT;
