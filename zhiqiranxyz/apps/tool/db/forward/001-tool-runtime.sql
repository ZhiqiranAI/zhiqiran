BEGIN;
CREATE TABLE tool_principals (id text PRIMARY KEY, active boolean NOT NULL, expires_at bigint NOT NULL);
CREATE TABLE tool_definitions (
 id text PRIMARY KEY, route_base text NOT NULL UNIQUE, title text NOT NULL, display_order integer NOT NULL,
 status text NOT NULL CHECK(status IN ('preparing','enabled','disabled')), sections jsonb NOT NULL,
 operations jsonb NOT NULL, configuration jsonb NOT NULL, revision integer NOT NULL DEFAULT 1 CHECK(revision>0)
);
CREATE TABLE tool_entitlements (
 owner_id text NOT NULL REFERENCES tool_principals(id), tool_id text NOT NULL REFERENCES tool_definitions(id),
 active boolean NOT NULL, expires_at bigint NOT NULL, revision integer NOT NULL DEFAULT 1,
 PRIMARY KEY(owner_id,tool_id)
);
CREATE TABLE tool_runs (
 id text PRIMARY KEY REFERENCES xyz_ai_requests(id), owner_id text NOT NULL REFERENCES tool_principals(id),
 tool_id text NOT NULL REFERENCES tool_definitions(id), input jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
 sample boolean NOT NULL DEFAULT false, deleted boolean NOT NULL DEFAULT false, label text NOT NULL CHECK(length(label)<=160)
);
CREATE TABLE tool_run_steps (
 run_id text NOT NULL REFERENCES tool_runs(id), step text NOT NULL, ordinal integer NOT NULL,
 state text NOT NULL CHECK(state IN ('pending','succeeded')), output jsonb, output_digest text,
 dispatch_id text REFERENCES xyz_ai_dispatches(id), PRIMARY KEY(run_id,step), UNIQUE(run_id,ordinal)
);
CREATE TABLE tool_run_events (
 run_id text NOT NULL REFERENCES tool_runs(id), seq integer NOT NULL, event_type text NOT NULL,
 payload jsonb NOT NULL, created_at bigint NOT NULL, PRIMARY KEY(run_id,seq)
);
CREATE TABLE tool_delegation_grants (id text PRIMARY KEY, issuer_hash text NOT NULL, payload jsonb NOT NULL);
CREATE INDEX tool_grants_issuer ON tool_delegation_grants(issuer_hash);
REVOKE ALL ON tool_principals,tool_definitions,tool_entitlements,tool_runs,tool_run_steps,tool_run_events,tool_delegation_grants FROM PUBLIC;
COMMIT;
