-- Explicit, additive forward change. No automatic startup DDL or migration ledger.
BEGIN;
CREATE TABLE xyz_ai_control (
 id integer PRIMARY KEY CHECK(id=1), max_executing integer NOT NULL CHECK(max_executing BETWEEN 1 AND 5),
 max_queued integer NOT NULL CHECK(max_queued BETWEEN 1 AND 100)
);
INSERT INTO xyz_ai_control VALUES(1,5,100);
CREATE TABLE xyz_ai_policies (
 scope text PRIMARY KEY CHECK(scope IN ('default','evaluation')),
 daily_budget bigint NOT NULL CHECK(daily_budget>0 AND daily_budget<=1000000000000),
 tool_success integer NOT NULL CHECK(tool_success>0), tool_attempts integer NOT NULL CHECK(tool_attempts>0),
 coach_success integer NOT NULL CHECK(coach_success>0), coach_attempts integer NOT NULL CHECK(coach_attempts>0),
 price_version text NOT NULL, created_at bigint NOT NULL
);
-- Budget is mandatory and intentionally NOT seeded by production SQL.
CREATE TABLE xyz_ai_requests (
 id text PRIMARY KEY, owner_id text NOT NULL, category text NOT NULL CHECK(category IN ('tool','coach')),
 entity_id text NOT NULL, operation text NOT NULL, scope text NOT NULL REFERENCES xyz_ai_policies(scope),
 idempotency_key text NOT NULL, input_digest text NOT NULL, snapshot jsonb NOT NULL,
 state text NOT NULL CHECK(state IN ('queued','dispatching','running','succeeded','failed','canceled','timed_out','uncertain')),
 quota_day text NOT NULL, success_reserved boolean NOT NULL, success_charged boolean NOT NULL DEFAULT false,
 created_at bigint NOT NULL, queue_deadline bigint NOT NULL, execution_deadline bigint,
 lease_owner text, lease_epoch integer NOT NULL DEFAULT 0, lease_until bigint,
 retry_used boolean NOT NULL DEFAULT false, result jsonb, error_code text,
 UNIQUE(owner_id,category,entity_id,idempotency_key), CHECK(NOT(success_reserved AND success_charged))
);
CREATE INDEX xyz_ai_requests_admission ON xyz_ai_requests(owner_id,category,scope,quota_day);
CREATE TABLE xyz_ai_dispatches (
 id text PRIMARY KEY, request_id text NOT NULL REFERENCES xyz_ai_requests(id), step text NOT NULL,
 purpose text NOT NULL CHECK(purpose IN ('normal','repair')), repair_of text REFERENCES xyz_ai_dispatches(id),
 input_digest text NOT NULL, provider text NOT NULL, provider_key text NOT NULL UNIQUE,
 safe_idempotency boolean NOT NULL, price_version text NOT NULL, budget_day text NOT NULL,
 cost_limit bigint NOT NULL CHECK(cost_limit>0), cost_reserved bigint NOT NULL CHECK(cost_reserved>=0), cost_actual bigint CHECK(cost_actual>=0),
 response jsonb, result_digest text, last_outcome text NOT NULL DEFAULT 'pending', provider_operation_id text, created_at bigint NOT NULL,
 CHECK((purpose='repair')=(repair_of IS NOT NULL))
);
CREATE UNIQUE INDEX xyz_ai_provider_operation ON xyz_ai_dispatches(provider,provider_operation_id) WHERE provider_operation_id IS NOT NULL;
CREATE TABLE xyz_ai_dispatch_attempts (
 id text PRIMARY KEY, dispatch_id text NOT NULL REFERENCES xyz_ai_dispatches(id), request_id text NOT NULL REFERENCES xyz_ai_requests(id),
 lease_epoch integer NOT NULL, send_intent_at bigint NOT NULL, sent_confirmed boolean NOT NULL DEFAULT false,
 quota_day text NOT NULL, safe_resume boolean NOT NULL, seat_held boolean NOT NULL DEFAULT true,
 termination_evidence jsonb, outcome text NOT NULL DEFAULT 'pending'
);
CREATE INDEX xyz_ai_attempts_held ON xyz_ai_dispatch_attempts(seat_held);
CREATE TABLE xyz_ai_usage_ledger (
 id text PRIMARY KEY, request_id text NOT NULL REFERENCES xyz_ai_requests(id), dispatch_id text REFERENCES xyz_ai_dispatches(id),
 kind text NOT NULL, amount bigint NOT NULL, receipt_key text NOT NULL UNIQUE, detail jsonb NOT NULL, created_at bigint NOT NULL
);
REVOKE ALL ON xyz_ai_control,xyz_ai_policies,xyz_ai_requests,xyz_ai_dispatches,xyz_ai_dispatch_attempts,xyz_ai_usage_ledger FROM PUBLIC;
COMMIT;
