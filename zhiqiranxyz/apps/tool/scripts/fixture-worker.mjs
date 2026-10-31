if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("TOOL_WORKER_FIXTURE_ONLY");
const { createWorker, createDelegations, createAccess, createFixturePorts } =
  await import("../.output/worker/index.mjs");
const f = createFixturePorts(),
  delegations = createDelegations(
    "fixture-only-worker-delegation-secret",
    f.store,
    createAccess(f.ports),
  );
let job = {
  id: "sample-job",
  toolId: "prompt-optimizer",
  ownerId: "u1",
  kind: "run",
  resourceId: "sample-prompt-run",
  revision: 1,
  expiresAt: Date.now() + 60000,
  delegation: await delegations.issue(
    "u1",
    "fixture-issuer-hash-input",
    "prompt-optimizer",
    "run",
    "sample-prompt-run",
    "contract:probe",
    "tool-worker",
  ),
  operation: "contract:probe",
};
let completed = 0;
const queue = {
  claim: async () => {
    const value = job;
    job = null;
    return value;
  },
  current: async () => true,
  complete: async () => {
    completed++;
  },
  fail: async () => {
    throw Error("FIXTURE_PROBE_FAILED");
  },
};
const worker = createWorker(queue, delegations, async () => ({
  probe: true,
  modelCalls: 0,
}));
await worker.tick("fixture-worker");
console.log(
  JSON.stringify({
    result: completed === 1 ? "PASS_INDEPENDENT_TOOL_WORKER_PROBE" : "FAIL",
    identity: "fixture-worker",
    completedProbes: completed,
    modelCalls: 0,
    realCloudCalls: 0,
    cookiesRetained: false,
  }),
);
if (completed !== 1) process.exitCode = 1;
