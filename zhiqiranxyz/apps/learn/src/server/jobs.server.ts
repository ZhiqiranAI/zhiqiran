import { randomUUID } from "node:crypto";
import type { Principal } from "./auth.server";
import { DataError, type LearnDatabase } from "./platform/database.server";
import type { ReadInput, AccessResult } from "./access.server";
export type JobLease = {
  id: string;
  generation: number;
  worker: string;
  kind: "preview" | "export";
  state: string;
};
// Internal worker port only. There is no browser claim/complete or arbitrary SQL endpoint.
export function createPersistentJobs(db: LearnDatabase) {
  return {
    async enqueue(
      principal: Principal,
      surface: "learner" | "teacher" | "management",
      kind: "preview" | "export",
      key: string,
      input: ReadInput,
      delegateSeconds = 600,
    ) {
      return db.withIdentity(principal, surface, async (c) => {
        const r = await c.query<{ data: { id: string; state: string } }>(
          "SELECT public.learn_enqueue_job($1,$2,$3,$4::jsonb,$5,$6) AS data",
          [
            randomUUID(),
            kind,
            key,
            JSON.stringify(input),
            delegateSeconds,
            principal.expiresAt,
          ],
        );
        return r.rows[0]!.data;
      });
    },
    async claim(worker: string, leaseSeconds = 60): Promise<JobLease | null> {
      if (!/^[a-zA-Z0-9._-]{1,64}$/.test(worker))
        throw new DataError("INVALID_WORKER");
      return db.transaction(async (c) => {
        const r = await c.query<{ data: JobLease | null }>(
          "SELECT public.learn_claim_job($1,$2) AS data",
          [worker, leaseSeconds],
        );
        return r.rows[0]?.data ?? null;
      });
    },
    async complete(
      lease: JobLease,
      outputRef: string,
    ): Promise<{ state: string }> {
      if (!/^[a-zA-Z0-9._-]{1,128}$/.test(outputRef))
        throw new DataError("INVALID_OUTPUT_REFERENCE");
      return db.transaction(async (c) => {
        const r = await c.query<{ data: { state: string } }>(
          "SELECT public.learn_complete_job($1,$2,$3,$4) AS data",
          [lease.id, lease.worker, lease.generation, outputRef],
        );
        return r.rows[0]!.data;
      });
    },
    async readInput(lease: JobLease): Promise<AccessResult> {
      return db.transaction(async (c) => {
        const r = await c.query<{ data: AccessResult }>(
          "SELECT public.learn_read_job_input($1,$2,$3) AS data",
          [lease.id, lease.worker, lease.generation],
        );
        return r.rows[0]!.data;
      });
    },
    async cancel(principal: Principal, id: string) {
      return db.withIdentity(principal, "learner", async (c) => {
        await c.query("SELECT public.learn_cancel_job($1)", [id]);
      });
    },
  };
}
