// Preparation only: no credentials, target URL, transport, timers or P execution.
export const loadPlan = Object.freeze({
  phase: "L1",
  stage: "P",
  targetTask: "L1-P01-02",
  warmupSeconds: 300,
  sampleSeconds: 1800,
  learners: 50,
  teachers: 2,
  navigationIntervalSeconds: 30,
  releaseIntervalSeconds: 300,
  samples: {
    coldPage: { minimum: 100, limitMs: 3000, clock: "browser-body-ready" },
    loadedPage: { minimum: 200, limitMs: 200, clock: "browser-render-ready" },
    releaseVisible: {
      minimum: 10,
      limitMs: 5000,
      clock: "teacher-to-learner-visible",
    },
  },
  serverTiming: "diagnostic-only-not-browser-latency",
  requiredScenarios: [
    "authorized-navigation",
    "grant-and-revoke",
    "large-current-file",
    "converter-isolation",
  ],
  deferred: [
    "20-self-paced-learners:L2-P01",
    "10-video-streams:L2-P01",
    "AI-batches:L2-P01/L3-P01",
  ],
});
export function validateLoadPlan(p) {
  if (JSON.stringify(p) !== JSON.stringify(loadPlan))
    throw Error("L1_LOAD_SCOPE_CHANGED");
  return {
    result: "PASS_PLAN_PREPARATION_ONLY",
    performance: "NOT_RUN",
    sessions: 52,
    externalCalls: 0,
  };
}
// The future P harness supplies approved accounts, browser actions and the real
// clock. This pure schedule does not launch or simulate any of those operations.
export function schedule(p = loadPlan) {
  validateLoadPlan(p);
  const events = [];
  for (
    let second = 0;
    second < p.warmupSeconds + p.sampleSeconds;
    second += 30
  ) {
    const phase = second < p.warmupSeconds ? "warmup" : "sample";
    for (let actor = 0; actor < p.learners; actor++)
      events.push({
        second,
        phase,
        actor: "learner-" + actor,
        action: "navigate",
      });
    if (second >= p.warmupSeconds && (second - p.warmupSeconds) % 600 === 0) {
      events.push({ second, phase, actor: "learner-0", action: "largeFile" });
      events.push({ second, phase, actor: "teacher-0", action: "convert" });
    }
    if (second % p.releaseIntervalSeconds === 0)
      for (let actor = 0; actor < p.teachers; actor++)
        events.push({
          second,
          phase,
          actor: "teacher-" + actor,
          action: second % 600 === 0 ? "release" : "revoke",
        });
  }
  return events;
}
export function browserMeasurement(kind, start, ready, phase) {
  if (
    !Object.hasOwn(loadPlan.samples, kind) ||
    !["warmup", "sample", "fault"].includes(phase) ||
    !Number.isFinite(start) ||
    !Number.isFinite(ready) ||
    ready < start
  )
    throw Error("INVALID_BROWSER_MEASUREMENT");
  return {
    kind,
    durationMs: ready - start,
    phase,
    clock: loadPlan.samples[kind].clock,
  };
}
// Library for an admitted P runner's explicit browser/action ports. There is no
// implicit network/credential path or CLI execution. F injects logical actions
// and a controlled clock; completing actions never certifies performance.
export async function driveSchedule(plan, ports) {
  validateLoadPlan(plan);
  for (const key of [
    "waitUntil",
    "navigate",
    "release",
    "revoke",
    "largeFile",
    "convert",
    "record",
  ])
    if (typeof ports?.[key] !== "function")
      throw Error("LOAD_ACTION_PORT_MISSING");
  const events = schedule(plan);
  let executedEvents = 0;
  for (let i = 0; i < events.length; ) {
    const second = events[i].second;
    const batch = [];
    while (i < events.length && events[i].second === second)
      batch.push(events[i++]);
    await ports.waitUntil(second);
    const outcomes = await Promise.allSettled(
      batch.map((e) => Promise.resolve().then(() => ports[e.action]({ ...e }))),
    );
    for (let j = 0; j < batch.length; j++) {
      executedEvents++;
      await ports.record({ ...batch[j], status: outcomes[j].status });
    }
    if (outcomes.some((o) => o.status !== "fulfilled"))
      return {
        result: "ACTION_FAILED_NO_RETRY",
        performance: "NOT_ASSESSED",
        executedEvents,
        plannedEvents: events.length,
      };
  }
  return {
    result: "ACTIONS_COMPLETED_ONLY",
    performance: "NOT_ASSESSED",
    executedEvents,
    plannedEvents: events.length,
  };
}
