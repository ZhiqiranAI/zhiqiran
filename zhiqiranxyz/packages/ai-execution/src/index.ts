import { createHash, randomUUID } from "node:crypto";
export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [k: string]: Json };
export interface Connection {
  query<T = Record<string, unknown>>(
    sql: string,
    args?: unknown[],
  ): Promise<{ rows: T[] }>;
}
export interface Driver {
  transaction<T>(work: (c: Connection) => Promise<T>): Promise<T>;
}
export class ExecutionError extends Error {
  constructor(
    readonly code: string,
    readonly status = 409,
  ) {
    super(code);
  }
}
export const fail = (code: string, status = 409): never => {
  throw new ExecutionError(code, status);
};
export const active = (s: string) =>
  ["queued", "dispatching", "running"].includes(s);
export const day = (n: number) =>
  new Date(n + 8 * 3600000).toISOString().slice(0, 10);
export function canonical(value: Json): string {
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("INVALID_JSON", 400);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (!value || Object.getPrototypeOf(value) !== Object.prototype)
    return fail("INVALID_JSON", 400);
  return (
    "{" +
    Object.keys(value)
      .sort()
      .map((k) => JSON.stringify(k) + ":" + canonical(value[k]))
      .join(",") +
    "}"
  );
}
export const digest = (v: Json) =>
  createHash("sha256").update(canonical(v)).digest("hex");
const key = (v: string) =>
  typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119}$/.test(v);
const money = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 1e12;
export type RequestRow = {
  id: string;
  owner_id: string;
  category: "tool" | "coach";
  entity_id: string;
  operation: string;
  scope: string;
  idempotency_key: string;
  input_digest: string;
  snapshot: Json;
  state: string;
  quota_day: string;
  success_reserved: boolean;
  success_charged: boolean;
  created_at: number;
  queue_deadline: number;
  execution_deadline: number | null;
  lease_owner: string | null;
  lease_epoch: number;
  lease_until: number | null;
  retry_used: boolean;
  result: Json;
  error_code: string | null;
};
export type DispatchRow = {
  id: string;
  request_id: string;
  step: string;
  purpose: string;
  repair_of: string | null;
  input_digest: string;
  provider: string;
  provider_key: string;
  safe_idempotency: boolean;
  price_version: string;
  budget_day: string;
  cost_limit: number;
  cost_reserved: number;
  cost_actual: number | null;
  last_outcome: string;
  response: Json;
  result_digest: string | null;
  provider_operation_id?: string;
};
export type Lease = { requestId: string; worker: string; epoch: number };
export type Spec = {
  ownerId: string;
  category: "tool" | "coach";
  entityId: string;
  operation: string;
  idempotencyKey: string;
  input: Json;
  snapshot: Json;
  scope?: "default" | "evaluation";
};
export type Report = {
  completion:
    | "completed"
    | "not_accepted"
    | "canceled"
    | "unknown"
    | "transport_error";
  receiptId: string;
  providerOperationId?: string;
  cost: number | null;
  quality?:
    | "valid"
    | "invalid_structure"
    | "truncated"
    | "empty"
    | "variables_missing"
    | "failed";
  output?: Json;
  temporary?: boolean;
  // Whitelisted transport metadata supplied by a trusted server adapter; never prompt text or credentials.
  evidence?: Json;
};
export type Hooks = {
  beforeClaim?(c: Connection, r: RequestRow): Promise<void>;
  authorize(c: Connection, r: RequestRow): Promise<void>;
  create(c: Connection, r: RequestRow, input: Json): Promise<void>;
  beforeStep(c: Connection, r: RequestRow, step: string): Promise<void>;
  saveStep(
    c: Connection,
    r: RequestRow,
    d: DispatchRow,
    output: Json,
    evidence?: Json,
  ): Promise<{ done: boolean; result: Json }>;
  event(
    c: Connection,
    r: RequestRow,
    type: string,
    payload: Json,
  ): Promise<void>;
};
export async function lock<T>(
  driver: Driver,
  work: (c: Connection) => Promise<T>,
) {
  return driver.transaction(async (c) => {
    await c.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    const control = await c.query(
      "SELECT id FROM xyz_ai_control WHERE id=1 FOR UPDATE",
    );
    if (control.rows.length !== 1) fail("EXECUTION_NOT_CONFIGURED", 503);
    return work(c);
  });
}
export function createExecution(
  driver: Driver,
  hooks: Hooks,
  now = () => Date.now(),
) {
  const one = async <T>(c: Connection, sql: string, args: unknown[] = []) =>
    (await c.query<T>(sql, args)).rows[0];
  const count = async (c: Connection, sql: string, args: unknown[] = []) =>
    Number((await one<{ n: number }>(c, sql, args))?.n ?? 0);
  const get = async (c: Connection, id: string) => {
    const r = await one<RequestRow>(
      c,
      "SELECT * FROM xyz_ai_requests WHERE id=$1",
      [id],
    );
    if (!r) fail("REQUEST_NOT_FOUND", 404);
    return r;
  };
  async function ledger(
    c: Connection,
    r: RequestRow,
    kind: string,
    amount: number,
    receipt: string,
    detail: Json = {},
    d?: string,
  ) {
    await c.query(
      "INSERT INTO xyz_ai_usage_ledger(id,request_id,dispatch_id,kind,amount,receipt_key,detail,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        randomUUID(),
        r.id,
        d ?? null,
        kind,
        amount,
        receipt,
        JSON.stringify(detail),
        now(),
      ],
    );
  }
  async function terminate(
    c: Connection,
    r: RequestRow,
    state: string,
    code: string,
    result: Json = null,
  ) {
    if (!active(r.state)) return r;
    const charged = state === "succeeded";
    await c.query(
      "UPDATE xyz_ai_requests SET state=$2,success_reserved=false,success_charged=$3,result=$4,error_code=$5,lease_owner=NULL,lease_until=NULL WHERE id=$1",
      [r.id, state, charged, JSON.stringify(result), code],
    );
    await ledger(
      c,
      r,
      charged ? "success_commit" : "success_release",
      charged ? 1 : 0,
      r.id + ":success_final",
      { state },
    );
    await hooks.event(c, r, state, { code });
    return get(c, r.id);
  }
  async function fence(c: Connection, l: Lease) {
    const r = await get(c, l.requestId);
    if (
      !active(r.state) ||
      r.state === "queued" ||
      r.lease_owner !== l.worker ||
      r.lease_epoch !== l.epoch ||
      Number(r.lease_until) <= now()
    )
      fail("STALE_LEASE");
    if (Number(r.execution_deadline) <= now()) fail("EXECUTION_DEADLINE");
    await hooks.authorize(c, r);
    return r;
  }
  async function budget(
    c: Connection,
    scope: string,
    budgetDay: string,
    additional: number,
    admission = false,
  ) {
    const policy = await one<{ daily_budget: number; price_version: string }>(
      c,
      "SELECT * FROM xyz_ai_policies WHERE scope=$1",
      [scope],
    );
    if (!policy) fail("BUDGET_NOT_CONFIGURED", 503);
    const spent = await count(
      c,
      "SELECT COALESCE(sum(COALESCE(d.cost_actual,d.cost_reserved)),0) n FROM xyz_ai_dispatches d JOIN xyz_ai_requests r ON r.id=d.request_id WHERE r.scope=$1 AND d.budget_day=$2",
      [scope, budgetDay],
    );
    if (
      spent + additional > Number(policy.daily_budget) ||
      (admission && spent >= Number(policy.daily_budget))
    )
      fail("DAILY_BUDGET");
    return policy;
  }
  async function sweep(c: Connection) {
    const rows = (
      await c.query<RequestRow>(
        "SELECT * FROM xyz_ai_requests WHERE state IN ('queued','dispatching','running') ORDER BY created_at,id",
      )
    ).rows;
    for (const r of rows) {
      if (r.state === "queued" && Number(r.queue_deadline) <= now()) {
        await terminate(c, r, "timed_out", "QUEUE_DEADLINE");
        continue;
      }
      if (r.state !== "queued" && Number(r.execution_deadline) <= now()) {
        await terminate(c, r, "timed_out", "EXECUTION_DEADLINE");
        continue;
      }
      if (r.state !== "queued" && Number(r.lease_until) <= now()) {
        const pending = await count(
          c,
          "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE request_id=$1 AND seat_held=true",
          [r.id],
        );
        if (pending)
          await terminate(c, r, "uncertain", "LEASE_EXPIRED_WITH_PROVIDER");
      }
    }
  }
  return {
    transaction: <T>(work: (c: Connection) => Promise<T>) => lock(driver, work),
    async create(spec: Spec) {
      if (
        ![
          spec.ownerId,
          spec.entityId,
          spec.idempotencyKey,
          spec.operation,
        ].every(key) ||
        !["tool", "coach"].includes(spec.category) ||
        !["default", "evaluation"].includes(spec.scope ?? "default")
      )
        fail("INVALID_REQUEST", 400);
      if (
        canonical(spec.input).length >
          (spec.category === "tool" && spec.entityId === "prompt-optimizer"
            ? 300000
            : 100000) ||
        canonical(spec.snapshot).length > 16000
      )
        fail("INPUT_TOO_LARGE", 400);
      await lock(driver, sweep);
      return lock(driver, async (c) => {
        const hash = digest({ input: spec.input, operation: spec.operation });
        const prior = await one<RequestRow>(
          c,
          "SELECT * FROM xyz_ai_requests WHERE owner_id=$1 AND category=$2 AND entity_id=$3 AND idempotency_key=$4",
          [spec.ownerId, spec.category, spec.entityId, spec.idempotencyKey],
        );
        if (prior) {
          await hooks.authorize(c, prior);
          if (
            prior.input_digest !== hash ||
            prior.scope !== (spec.scope ?? "default")
          )
            fail("IDEMPOTENCY_CONFLICT");
          return prior;
        }
        const r: RequestRow = {
          id: randomUUID(),
          owner_id: spec.ownerId,
          entity_id: spec.entityId,
          category: spec.category,
          operation: spec.operation,
          scope: spec.scope ?? "default",
          idempotency_key: spec.idempotencyKey,
          input_digest: hash,
          snapshot: spec.snapshot,
          state: "queued",
          quota_day: day(now()),
          success_reserved: true,
          success_charged: false,
          created_at: now(),
          queue_deadline: now() + 120000,
          execution_deadline: null,
          lease_owner: null,
          lease_epoch: 0,
          lease_until: null,
          retry_used: false,
          result: null,
          error_code: null,
        };
        await hooks.authorize(c, r);
        const policy = await budget(c, r.scope, r.quota_day, 0, true);
        const p = policy as typeof policy & {
          tool_success: number;
          coach_success: number;
        };
        const used = await count(
          c,
          "SELECT count(*) n FROM xyz_ai_requests WHERE owner_id=$1 AND category=$2 AND scope=$3 AND quota_day=$4 AND (success_reserved OR success_charged)",
          [r.owner_id, r.category, r.scope, r.quota_day],
        );
        if (
          used >=
          Number(r.category === "tool" ? p.tool_success : p.coach_success)
        )
          fail("SUCCESS_QUOTA");
        if (
          await count(
            c,
            "SELECT count(*) n FROM xyz_ai_requests WHERE owner_id=$1 AND state IN ('queued','dispatching','running') AND category=$2",
            [r.owner_id, r.category],
          )
        )
          fail("CATEGORY_CONCURRENCY");
        if (
          (await count(
            c,
            "SELECT count(*) n FROM xyz_ai_requests WHERE owner_id=$1 AND state IN ('queued','dispatching','running')",
            [r.owner_id],
          )) >= 2
        )
          fail("USER_CONCURRENCY");
        if (
          (await count(
            c,
            "SELECT count(*) n FROM xyz_ai_requests WHERE owner_id=$1 AND created_at>$2",
            [r.owner_id, now() - 60000],
          )) >= 6
        )
          fail("REQUEST_RATE");
        const control = await one<{ max_queued: number }>(
          c,
          "SELECT * FROM xyz_ai_control WHERE id=1",
        );
        if (
          (await count(
            c,
            "SELECT count(*) n FROM xyz_ai_requests r WHERE r.state IN ('queued','dispatching','running') AND NOT EXISTS(SELECT 1 FROM xyz_ai_dispatch_attempts a WHERE a.request_id=r.id AND a.outcome<>'not_sent')",
          )) >= control.max_queued
        )
          fail("QUEUE_FULL");
        await c.query(
          "INSERT INTO xyz_ai_requests(id,owner_id,category,entity_id,operation,scope,idempotency_key,input_digest,snapshot,state,quota_day,success_reserved,created_at,queue_deadline) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,$12,$13)",
          [
            r.id,
            r.owner_id,
            r.category,
            r.entity_id,
            r.operation,
            r.scope,
            r.idempotency_key,
            r.input_digest,
            JSON.stringify(r.snapshot),
            r.state,
            r.quota_day,
            r.created_at,
            r.queue_deadline,
          ],
        );
        await hooks.create(c, r, spec.input);
        await ledger(c, r, "success_reserve", 1, r.id + ":success_reserve");
        await hooks.event(c, r, "queued", {});
        return r;
      });
    },
    async claim(
      id: string,
      worker: string,
      engineBuild: string,
      adapterVersion: string,
    ) {
      if (!key(worker)) fail("INVALID_WORKER", 400);
      await lock(driver, sweep);
      return lock(driver, async (c) => {
        const r = await get(c, id);
        if (!active(r.state)) fail("REQUEST_TERMINAL");
        await hooks.authorize(c, r);
        if (
          (r.snapshot as { engineBuild?: string }).engineBuild !== engineBuild
        )
          fail("ENGINE_MISMATCH");
        if (
          !key(adapterVersion) ||
          (r.snapshot as { adapterVersion?: string }).adapterVersion !==
            adapterVersion
        )
          fail("ADAPTER_MISMATCH");
        await hooks.beforeClaim?.(c, r);
        if (r.lease_owner && Number(r.lease_until) > now()) fail("LEASE_BUSY");
        const deadline = r.execution_deadline ?? now() + 120000;
        await c.query(
          "UPDATE xyz_ai_requests SET state='running',lease_owner=$2,lease_epoch=lease_epoch+1,lease_until=$3,execution_deadline=$4 WHERE id=$1",
          [id, worker, now() + 15000, deadline],
        );
        await hooks.event(c, r, "claimed", { epoch: r.lease_epoch + 1 });
        return {
          requestId: id,
          worker,
          epoch: r.lease_epoch + 1,
        } satisfies Lease;
      });
    },
    async heartbeat(l: Lease) {
      return lock(driver, async (c) => {
        await fence(c, l);
        await c.query("UPDATE xyz_ai_requests SET lease_until=$2 WHERE id=$1", [
          l.requestId,
          now() + 15000,
        ]);
      });
    },
    async prepare(
      l: Lease,
      spec: {
        step: string;
        mode: "normal" | "resume" | "repair";
        previousDispatchId?: string;
      },
    ) {
      return lock(driver, async (c) => {
        const r = await fence(c, l);
        await hooks.beforeStep(c, r, spec.step);
        const config = r.snapshot as {
          provider: string;
          safeIdempotency: boolean;
          priceVersion: string;
          maxCost: number;
        };
        if (
          !key(config.provider) ||
          !key(config.priceVersion) ||
          typeof config.safeIdempotency !== "boolean" ||
          !money(config.maxCost) ||
          config.maxCost === 0
        )
          fail("PROVIDER_NOT_CONFIGURED", 503);
        const policy = await one<{
          tool_attempts: number;
          coach_attempts: number;
          price_version: string;
        }>(c, "SELECT * FROM xyz_ai_policies WHERE scope=$1", [r.scope]);
        if (!policy || policy.price_version !== config.priceVersion)
          fail("PRICE_MISMATCH");
        const used = await count(
          c,
          "SELECT count(*) n FROM xyz_ai_dispatch_attempts a JOIN xyz_ai_requests r ON r.id=a.request_id WHERE r.owner_id=$1 AND r.category=$2 AND r.scope=$3 AND a.quota_day=$4 AND a.outcome<>$$not_sent$$",
          [r.owner_id, r.category, r.scope, day(now())],
        );
        if (
          used >=
          Number(
            r.category === "tool"
              ? policy.tool_attempts
              : policy.coach_attempts,
          )
        )
          fail("DISPATCH_QUOTA");
        const control = await one<{ max_executing: number }>(
          c,
          "SELECT * FROM xyz_ai_control WHERE id=1",
        );
        if (
          (await count(
            c,
            "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE seat_held=true",
          )) >= control.max_executing
        )
          fail("EXECUTION_FULL");
        let d: DispatchRow;
        if (spec.mode === "normal") {
          if (
            (await count(
              c,
              "SELECT count(*) n FROM xyz_ai_dispatches WHERE request_id=$1 AND purpose='normal'",
              [r.id],
            )) >= (r.operation === "compare" ? 2 : 1)
          )
            fail("STEP_LIMIT");
          if (
            await count(
              c,
              "SELECT count(*) n FROM xyz_ai_dispatches WHERE request_id=$1 AND step=$2",
              [r.id, spec.step],
            )
          )
            fail("STEP_ALREADY_DISPATCHED");
          d = {
            id: randomUUID(),
            request_id: r.id,
            step: spec.step,
            purpose: "normal",
            repair_of: null,
            input_digest: r.input_digest,
            provider: config.provider,
            provider_key: randomUUID(),
            safe_idempotency: config.safeIdempotency,
            price_version: config.priceVersion,
            budget_day: day(now()),
            cost_limit: config.maxCost,
            cost_reserved: config.maxCost,
            cost_actual: null,
            last_outcome: "pending",
            response: null,
            result_digest: null,
          };
        } else {
          if (!["resume", "repair"].includes(spec.mode) || r.retry_used)
            fail("RETRY_EXHAUSTED");
          const previous = await one<DispatchRow>(
            c,
            "SELECT * FROM xyz_ai_dispatches WHERE id=$1 AND request_id=$2 AND step=$3",
            [spec.previousDispatchId, r.id, spec.step],
          );
          if (!previous) fail("INVALID_RETRY");
          if (spec.mode === "resume") {
            if (
              previous.last_outcome !== "not_accepted_temporary" &&
              !(
                previous.safe_idempotency &&
                previous.last_outcome === "recoverable_transport"
              )
            )
              fail("UNSAFE_RETRY");
            d = previous;
          } else {
            if (
              !["optimize", "iterate"].includes(r.operation) ||
              previous.last_outcome !== "invalid_structure" ||
              !previous.result_digest
            )
              fail("UNSAFE_REPAIR");
            d = {
              ...previous,
              id: randomUUID(),
              purpose: "repair",
              repair_of: previous.id,
              input_digest: previous.result_digest!,
              provider_key: randomUUID(),
              cost_reserved: config.maxCost,
              cost_actual: null,
              last_outcome: "pending",
              response: null,
              result_digest: null,
              budget_day: day(now()),
            };
          }
          await c.query(
            "UPDATE xyz_ai_requests SET retry_used=true WHERE id=$1",
            [r.id],
          );
        }
        const exists = await count(
          c,
          "SELECT count(*) n FROM xyz_ai_dispatches WHERE id=$1",
          [d.id],
        );
        const alreadyHeld =
          exists && d.cost_actual === null ? Number(d.cost_reserved) : 0;
        await budget(
          c,
          r.scope,
          d.budget_day,
          Math.max(0, Number(d.cost_limit) - alreadyHeld),
        );
        if (!exists) {
          await c.query(
            "INSERT INTO xyz_ai_dispatches(id,request_id,step,purpose,repair_of,input_digest,provider,provider_key,safe_idempotency,price_version,budget_day,cost_limit,cost_reserved,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
            [
              d.id,
              r.id,
              d.step,
              d.purpose,
              d.repair_of,
              d.input_digest,
              d.provider,
              d.provider_key,
              d.safe_idempotency,
              d.price_version,
              d.budget_day,
              d.cost_limit,
              d.cost_reserved,
              now(),
            ],
          );
        } else
          await c.query(
            "UPDATE xyz_ai_dispatches SET cost_actual=NULL,cost_reserved=cost_limit,last_outcome='pending' WHERE id=$1",
            [d.id],
          );
        const id = randomUUID();
        await c.query(
          "INSERT INTO xyz_ai_dispatch_attempts(id,dispatch_id,request_id,lease_epoch,send_intent_at,quota_day,safe_resume) VALUES($1,$2,$3,$4,$5,$6,$7)",
          [id, d.id, r.id, l.epoch, now(), day(now()), spec.mode === "resume"],
        );
        await ledger(
          c,
          r,
          "send_intent",
          1,
          id + ":attempt",
          { mode: spec.mode },
          d.id,
        );
        await hooks.event(c, r, "dispatching", { step: d.step });
        return {
          attemptId: id,
          dispatchId: d.id,
          providerKey: d.provider_key,
          provider: d.provider,
          deadline: Number(r.execution_deadline),
          safeResume: spec.mode === "resume",
        };
      });
    },
    async record(l: Lease, attemptId: string, report: Report) {
      return lock(driver, async (c) => {
        const a = await one<{
          dispatch_id: string;
          request_id: string;
          lease_epoch: number;
          outcome: string;
        }>(c, "SELECT * FROM xyz_ai_dispatch_attempts WHERE id=$1", [
          attemptId,
        ]);
        if (!a || a.request_id !== l.requestId) fail("ATTEMPT_NOT_FOUND", 404);
        const r = await fence(c, l);
        if (a.lease_epoch !== l.epoch) fail("STALE_ATTEMPT");
        const d = await one<DispatchRow>(
          c,
          "SELECT * FROM xyz_ai_dispatches WHERE id=$1",
          [a.dispatch_id],
        );
        if (a.outcome !== "pending") fail("ATTEMPT_ALREADY_RECORDED");
        await applyReport(c, r, d, attemptId, report);
        if (
          report.completion === "unknown" ||
          (report.completion === "transport_error" &&
            (!d.safe_idempotency || r.retry_used))
        )
          return terminate(c, r, "uncertain", "PROVIDER_UNKNOWN");
        if (
          report.completion === "not_accepted" &&
          report.temporary &&
          !r.retry_used
        )
          return get(c, r.id);
        if (
          report.completion === "transport_error" &&
          d.safe_idempotency &&
          !r.retry_used
        )
          return get(c, r.id);
        if (report.completion === "completed" && report.quality === "valid") {
          const result = await hooks.saveStep(
            c,
            r,
            d,
            report.output ?? null,
            report.evidence,
          );
          if (result.done)
            return terminate(c, r, "succeeded", "OK", result.result);
          await hooks.event(c, r, "step_completed", { step: d.step });
          return get(c, r.id);
        }
        if (
          report.completion === "completed" &&
          report.quality === "invalid_structure" &&
          ["optimize", "iterate"].includes(r.operation) &&
          !r.retry_used
        )
          return get(c, r.id);
        return terminate(c, r, "failed", "PROVIDER_FAILED");
      });
    },
    // Reconciliation is a privileged evidence ingress, not another execution attempt.
    // It may account late cost/end evidence; it NEVER delivers output or resurrects a parent.
    async reconcile(attemptId: string, report: Report) {
      return lock(driver, async (c) => {
        const a = await one<{ dispatch_id: string; request_id: string }>(
          c,
          "SELECT * FROM xyz_ai_dispatch_attempts WHERE id=$1",
          [attemptId],
        );
        if (!a) fail("ATTEMPT_NOT_FOUND", 404);
        const r = await get(c, a.request_id),
          d = await one<DispatchRow>(
            c,
            "SELECT * FROM xyz_ai_dispatches WHERE id=$1",
            [a.dispatch_id],
          );
        await applyReport(c, r, d, attemptId, report, false);
        return get(c, r.id);
      });
    },
    async notSent(l: Lease, attemptId: string) {
      return lock(driver, async (c) => {
        const a = await one<{
          dispatch_id: string;
          lease_epoch: number;
          request_id: string;
          outcome: string;
        }>(c, "SELECT * FROM xyz_ai_dispatch_attempts WHERE id=$1", [
          attemptId,
        ]);
        if (
          !a ||
          a.request_id !== l.requestId ||
          a.lease_epoch !== l.epoch ||
          a.outcome !== "pending"
        )
          fail("INVALID_NOT_SENT");
        await c.query(
          "UPDATE xyz_ai_dispatch_attempts SET outcome='not_sent',seat_held=false,termination_evidence=$2 WHERE id=$1",
          [
            attemptId,
            JSON.stringify({
              type: "trusted_worker_preflight",
              transportInvoked: false,
            }),
          ],
        );
        if (
          !(await count(
            c,
            "SELECT count(*) n FROM xyz_ai_dispatch_attempts WHERE dispatch_id=$1 AND seat_held=true",
            [a.dispatch_id],
          ))
        )
          await c.query(
            "UPDATE xyz_ai_dispatches SET cost_reserved=0,cost_actual=0 WHERE id=$1 AND cost_actual IS NULL",
            [a.dispatch_id],
          );
        const r = await get(c, l.requestId);
        await ledger(
          c,
          r,
          "send_intent_released",
          0,
          attemptId + ":not_sent",
          { transportInvoked: false },
          a.dispatch_id,
        );
        await terminate(c, r, "canceled", "WORKER_STOPPED_BEFORE_SEND");
      });
    },
    async cancel(owner: string, id: string) {
      await lock(driver, sweep);
      return lock(driver, async (c) => {
        const r = await get(c, id);
        if (r.owner_id !== owner) fail("REQUEST_NOT_FOUND", 404);
        await hooks.authorize(c, r);
        return terminate(c, r, "canceled", "USER_CANCELED");
      });
    },
    async reject(l: Lease, code: string) {
      if (!/^[A-Z_]{1,80}$/.test(code)) fail("INVALID_FAILURE_CODE", 400);
      return lock(driver, async (c) =>
        terminate(c, await fence(c, l), "failed", code),
      );
    },
    async authorizationChange(
      category: "tool" | "coach",
      change: (c: Connection) => Promise<void>,
    ) {
      return lock(driver, async (c) => {
        await change(c);
        const rows = (
          await c.query<RequestRow>(
            "SELECT * FROM xyz_ai_requests WHERE category=$1 AND state IN ('queued','dispatching','running')",
            [category],
          )
        ).rows;
        for (const r of rows) {
          try {
            await hooks.authorize(c, r);
          } catch (e) {
            if (e instanceof ExecutionError && e.code === "NOT_FOUND")
              await terminate(c, r, "failed", "AUTHORIZATION_REVOKED");
            else throw e;
          }
        }
      });
    },
    async sweep() {
      return lock(driver, sweep);
    },
    async inspect(id: string) {
      return driver.transaction((c) => get(c, id));
    },
  };
  async function applyReport(
    c: Connection,
    r: RequestRow,
    d: DispatchRow,
    attemptId: string,
    p: Report,
    allowOutput = true,
  ) {
    if (
      !key(p.receiptId) ||
      ![
        "completed",
        "not_accepted",
        "canceled",
        "unknown",
        "transport_error",
      ].includes(p.completion) ||
      (p.cost !== null && !money(p.cost)) ||
      canonical(p.output ?? null).length > 100000 ||
      canonical(p.evidence ?? null).length > 16000
    )
      fail("INVALID_PROVIDER_EVIDENCE", 400);
    const ended = ["completed", "canceled", "not_accepted"].includes(
      p.completion,
    );
    const current = (
      await c.query<{ sent_confirmed: boolean; seat_held: boolean }>(
        "SELECT sent_confirmed,seat_held FROM xyz_ai_dispatch_attempts WHERE id=$1",
        [attemptId],
      )
    ).rows[0];
    if (!ended && !current.seat_held) fail("EVIDENCE_REGRESSION");
    if (
      ended &&
      p.completion !== "not_accepted" &&
      !key(p.providerOperationId ?? "")
    )
      fail("END_EVIDENCE_REQUIRED", 400);
    const hash = digest(
        Object.fromEntries(
          Object.entries(p).filter(([, v]) => v !== undefined),
        ) as Json,
      ),
      receiptKey = d.provider + ":" + d.id + ":" + p.receiptId;
    const prior = await one<{ detail: { digest: string } }>(
      c,
      "SELECT detail FROM xyz_ai_usage_ledger WHERE receipt_key=$1",
      [receiptKey],
    );
    if (prior) {
      if (prior.detail.digest !== hash) fail("RECEIPT_CONFLICT");
      return;
    }
    if (!ended && p.cost !== null) fail("UNCONFIRMED_COST", 400);
    if (
      !ended &&
      [
        "valid",
        "invalid_structure",
        "truncated",
        "empty",
        "variables_missing",
        "failed",
        "canceled",
      ].includes(d.last_outcome)
    )
      fail("EVIDENCE_REGRESSION");
    if (
      ended &&
      p.completion !== "not_accepted" &&
      d.provider_operation_id &&
      d.provider_operation_id !== p.providerOperationId
    )
      fail("PROVIDER_OPERATION_CONFLICT");
    if (p.cost !== null) {
      if (d.cost_actual !== null && Number(d.cost_actual) !== p.cost)
        fail("COST_CONFLICT");
      await c.query(
        "UPDATE xyz_ai_dispatches SET cost_actual=$2,cost_reserved=0 WHERE id=$1",
        [d.id, p.cost],
      );
    }
    const outcome =
      p.completion === "completed"
        ? (p.quality ?? "failed")
        : p.completion === "not_accepted" && p.temporary
          ? "not_accepted_temporary"
          : p.completion === "transport_error" && d.safe_idempotency
            ? "recoverable_transport"
            : p.completion;
    if (ended) {
      // All attempts share one idempotent logical operation; a rejected attempt proves only itself stopped.
      await c.query(
        "UPDATE xyz_ai_dispatch_attempts SET seat_held=false,termination_evidence=$2 WHERE " +
          (p.completion === "not_accepted" ? "id=$1" : "dispatch_id=$1"),
        [
          p.completion === "not_accepted" ? attemptId : d.id,
          JSON.stringify({
            completion: p.completion,
            receipt: p.receiptId,
            providerOperationId: p.providerOperationId,
          }),
        ],
      );
    }
    await c.query(
      "UPDATE xyz_ai_dispatch_attempts SET sent_confirmed=sent_confirmed OR $3,outcome=$2 WHERE id=$1",
      [attemptId, outcome, ended],
    );
    if (ended && !current.sent_confirmed)
      await ledger(
        c,
        r,
        "transport_send_confirmed",
        1,
        attemptId + ":send_confirmed",
        {},
        d.id,
      );
    await c.query(
      "UPDATE xyz_ai_dispatches SET last_outcome=$2,response=CASE WHEN $6 THEN $3::jsonb ELSE response END,result_digest=CASE WHEN $6 THEN $4 ELSE result_digest END,provider_operation_id=COALESCE(provider_operation_id,$5) WHERE id=$1",
      [
        d.id,
        outcome,
        JSON.stringify(p.output ?? null),
        p.output === undefined ? null : digest(p.output),
        p.completion === "not_accepted"
          ? null
          : (p.providerOperationId ?? null),
        allowOutput,
      ],
    );
    await ledger(
      c,
      r,
      "provider_receipt",
      p.cost === null ? 0 : Math.max(0, p.cost - Number(d.cost_actual ?? 0)),
      receiptKey,
      {
        digest: hash,
        reportedCost: p.cost,
        usageUnknown: p.cost === null,
        completion: p.completion,
        ...(p.evidence !== undefined ? { transportEvidence: p.evidence } : {}),
      },
      d.id,
    );
  }
}
export type Execution = ReturnType<typeof createExecution>;
