import type { LearnDatabase } from "./platform/database.server";

type Claim = { planId: string; revision: number; lease: string };
export function createRetestWorker(database: () => Promise<LearnDatabase>) {
  async function claim() {
    return (await database()).transaction(async (c) =>
      (await c.query<{ data: Claim | null }>("SELECT public.learn_claim_retest() data")).rows[0].data,
    );
  }
  async function deliver(job: Claim) {
    return (await database()).transaction(async (c) =>
      (await c.query<{ data: boolean }>("SELECT public.learn_deliver_retest($1,$2,$3) data",
        [job.planId, job.revision, job.lease])).rows[0].data,
    );
  }
  return {
    claim,
    deliver,
    async tick() {
      const job = await claim();
      return job ? deliver(job) : false;
    },
  };
}
