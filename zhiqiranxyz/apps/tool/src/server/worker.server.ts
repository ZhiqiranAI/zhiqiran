import {
  ToolError,
  identifier,
  type ResourceKind,
} from "@zhiqiranxyz/tool-contracts";
import type { Delegations } from "./delegation.server";
export type Job = {
  id: string;
  toolId: string;
  ownerId: string;
  kind: ResourceKind;
  resourceId: string;
  revision: number;
  expiresAt: number;
  delegation: string;
  operation: "contract:probe";
};
export type QueuePort = {
  claim: (worker: string) => Promise<Job | null>;
  current: (job: Job) => Promise<boolean>;
  complete: (job: Job, result: { probe: true; modelCalls: 0 }) => Promise<void>;
  fail: (job: Job, code: string) => Promise<void>;
};
export function parseJob(value: unknown): Job {
  const j = value as Job;
  if (
    !j ||
    Object.keys(j).sort().join(",") !==
      [
        "id",
        "toolId",
        "ownerId",
        "kind",
        "resourceId",
        "revision",
        "expiresAt",
        "delegation",
        "operation",
      ]
        .sort()
        .join(",") ||
    ![j.id, j.toolId, j.ownerId, j.resourceId].every(identifier) ||
    !["run", "asset", "prompt"].includes(j.kind) ||
    !Number.isSafeInteger(j.revision) ||
    j.revision < 1 ||
    !Number.isFinite(j.expiresAt) ||
    typeof j.delegation !== "string" ||
    j.operation !== "contract:probe"
  )
    throw new ToolError("INVALID_WORKER_JOB");
  return j;
}
export function createWorker(
  queue: QueuePort,
  delegations: Delegations,
  execute: (
    job: Job,
    signal: AbortSignal,
  ) => Promise<{ probe: true; modelCalls: 0 }>,
  now = () => Date.now(),
) {
  async function authorize(job: Job) {
    if (job.expiresAt <= now() || !(await queue.current(job)))
      throw new ToolError("WORKER_JOB_RETIRED", 403);
    const r = await delegations.authorize(
      job.delegation,
      "tool-worker",
      "contract:probe",
      job.toolId,
      job.kind,
      job.resourceId,
    );
    if (r.ownerId !== job.ownerId || r.revision !== job.revision)
      throw new ToolError("WORKER_JOB_RETIRED", 403);
  }
  return {
    async tick(workerId: string, signal = new AbortController().signal) {
      if (!identifier(workerId)) throw new ToolError("INVALID_WORKER_ID");
      if (signal.aborted) return "STOPPED";
      const value = await queue.claim(workerId);
      if (!value) return "IDLE";
      const job = parseJob(value);
      try {
        await authorize(job);
        if (signal.aborted) throw new ToolError("WORKER_STOPPED");
        const result = await execute(job, signal);
        if (result.probe !== true || result.modelCalls !== 0)
          throw new ToolError("INVALID_PROBE_RESULT");
        await authorize(job);
        if (signal.aborted) throw new ToolError("WORKER_STOPPED");
        await queue.complete(job, result);
        return "PROBE_COMPLETED";
      } catch (e) {
        await queue.fail(
          job,
          e instanceof ToolError ? e.code : "WORKER_FAILED",
        );
        return "PROBE_FAILED";
      }
    },
    async run(
      workerId: string,
      signal: AbortSignal,
      wait: (s: AbortSignal) => Promise<void>,
    ) {
      while (!signal.aborted) {
        await this.tick(workerId, signal);
        if (!signal.aborted) await wait(signal);
      }
    },
  };
}
