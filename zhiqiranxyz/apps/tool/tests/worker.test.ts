import { it, expect } from "vitest";
import { createFixturePorts } from "../src/server/fixture.server";
import { createAccess } from "../src/server/access.server";
import { createDelegations } from "../src/server/delegation.server";
import { createWorker, parseJob, type Job } from "../src/server/worker.server";
async function setup() {
  let now = 1800000000000;
  const f = createFixturePorts(),
    delegates = createDelegations(
      "controlled-worker-secret-not-production",
      f.store,
      createAccess(f.ports),
      () => now,
    );
  const token = await delegates.issue(
    "u1",
    "cookie-not-stored",
    "prompt-optimizer",
    "run",
    "sample-prompt-run",
    "contract:probe",
    "tool-worker",
  );
  const job: Job = {
    id: "job-1",
    toolId: "prompt-optimizer",
    ownerId: "u1",
    kind: "run",
    resourceId: "sample-prompt-run",
    revision: 1,
    expiresAt: now + 60000,
    delegation: token,
    operation: "contract:probe",
  };
  let remaining: Job | null = job,
    active = true;
  const completed: unknown[] = [],
    failed: string[] = [];
  const queue = {
    claim: async () => {
      const j = remaining;
      remaining = null;
      return j;
    },
    current: async () => active,
    complete: async (j: Job, r: unknown) => {
      completed.push([j.id, r]);
    },
    fail: async (_j: Job, code: string) => {
      failed.push(code);
    },
  };
  return {
    f,
    delegates,
    job,
    queue,
    completed,
    failed,
    now: () => now,
    advance: () => {
      now += 60000;
    },
    retire: () => {
      active = false;
    },
  };
}
it("F0901-WORKER independent contract worker carries no cookie and completes only a current exact delegated probe", async () => {
  const x = await setup();
  let calls = 0;
  const worker = createWorker(
    x.queue,
    x.delegates,
    async () => {
      calls++;
      return { probe: true, modelCalls: 0 };
    },
    x.now,
  );
  expect(await worker.tick("worker-a")).toBe("PROBE_COMPLETED");
  expect(await worker.tick("worker-b")).toBe("IDLE");
  expect(calls).toBe(1);
  expect(x.completed).toHaveLength(1);
  expect(JSON.stringify(x.job)).not.toContain("cookie-not-stored");
  for (const patch of [
    { cookie: "private" },
    { ownerId: "u2", unknown: 1 },
    { operation: "optimize" },
  ])
    expect(() => parseJob({ ...x.job, ...patch })).toThrow(
      "INVALID_WORKER_JOB",
    );
});
it("F0901-WORKER expired/revoked/foreign owner or tool refuses before execution and late revocation refuses completion", async () => {
  for (const mutate of [
    (x: Awaited<ReturnType<typeof setup>>) => x.advance(),
    (x: Awaited<ReturnType<typeof setup>>) => x.f.stopped.add("u1"),
    (x: Awaited<ReturnType<typeof setup>>) => {
      x.job.ownerId = "u2";
    },
    (x: Awaited<ReturnType<typeof setup>>) => {
      x.job.toolId = "document-qa";
    },
  ]) {
    const x = await setup();
    mutate(x);
    let calls = 0;
    const worker = createWorker(
      x.queue,
      x.delegates,
      async () => {
        calls++;
        return { probe: true, modelCalls: 0 };
      },
      x.now,
    );
    expect(await worker.tick("worker")).toBe("PROBE_FAILED");
    expect(calls).toBe(0);
    expect(x.completed).toHaveLength(0);
  }
  const late = await setup();
  const worker = createWorker(
    late.queue,
    late.delegates,
    async () => {
      late.retire();
      return { probe: true, modelCalls: 0 };
    },
    late.now,
  );
  expect(await worker.tick("worker")).toBe("PROBE_FAILED");
  expect(late.completed).toHaveLength(0);
});
it("F0901-WORKER shutdown stops new claims; callback errors and any model dispatch never report a probe success", async () => {
  const x = await setup(),
    c = new AbortController();
  c.abort();
  let called = false;
  const w = createWorker(
    {
      ...x.queue,
      claim: async () => {
        called = true;
        return null;
      },
    },
    x.delegates,
    async () => ({ probe: true, modelCalls: 0 }),
    x.now,
  );
  expect(await w.tick("worker", c.signal)).toBe("STOPPED");
  expect(called).toBe(false);
  await w.run("worker", c.signal, async () => {
    throw Error("must not wait");
  });
  for (const callback of [
    async () => {
      throw Error("private-cookie secret");
    },
    async () => ({ probe: true, modelCalls: 1 }),
  ]) {
    const y = await setup();
    const worker = createWorker(y.queue, y.delegates, callback as never, y.now);
    expect(await worker.tick("worker")).toBe("PROBE_FAILED");
    expect(y.completed).toHaveLength(0);
    expect(y.failed.join()).not.toMatch(/secret|cookie/);
  }
});
