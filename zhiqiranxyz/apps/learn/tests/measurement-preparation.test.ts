import { it, expect } from "vitest";
import { withServerTiming } from "../src/server/measurements.server";
import { createRuntime } from "../src/server/runtime.server";
import { readConfig, createFixtureAuthority } from "../src/server/auth.server";
const load = () =>
  import(
    /* @vite-ignore */ new URL("../scripts/l1-load-plan.mjs", import.meta.url)
      .href
  );
it("F0803-MEASURE production API emits only server-response timing while preserving authorization, streaming bytes and no-store", async () => {
  let time = 0;
  const measured = withServerTiming(
    async () =>
      new Response("exact private stream", {
        status: 206,
        headers: {
          "Cache-Control": "private, no-store",
          "Content-Range": "bytes 0-19/20",
        },
      }),
    () => {
      time += 7;
      return time;
    },
  );
  const response = await measured(
    new Request("http://127.0.0.1/private?token=never-record"),
  );
  expect(response.status).toBe(206);
  expect(response.headers.get("Server-Timing")).toBe("learn-api;dur=7.00");
  expect(await response.text()).toBe("exact private stream");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect([...response.headers.values()].join(" ")).not.toContain(
    "never-record",
  );
  const runtime = createRuntime(readConfig({}), createFixtureAuthority());
  const denied = await runtime.api(
    new Request("http://127.0.0.1:3020/api/workspace"),
  );
  expect(denied.status).toBe(401);
  expect(denied.headers.get("server-timing")).toMatch(
    /^learn-api;dur=\d+\.\d{2}$/,
  );
  expect(denied.headers.get("cache-control")).toBe("private, no-store");
});
it("F0803-LOAD fixed L1 plan separates warmup/sample, 52 actors, browser clocks and future media/AI; no execution or transport", async () => {
  const {
    loadPlan,
    validateLoadPlan,
    schedule,
    browserMeasurement,
    driveSchedule,
  } = await load();
  expect(validateLoadPlan(loadPlan)).toMatchObject({
    performance: "NOT_RUN",
    sessions: 52,
    externalCalls: 0,
  });
  const events = schedule();
  expect(new Set(events.map((e: any) => e.actor)).size).toBe(52);
  expect(
    events.filter((e: any) => e.phase === "sample" && e.action === "navigate"),
  ).toHaveLength(3000);
  expect(
    events.filter(
      (e: any) =>
        e.phase === "sample" && ["release", "revoke"].includes(e.action),
    ),
  ).toHaveLength(12);
  expect(
    events
      .filter((e: any) => e.phase === "warmup")
      .every((e: any) => e.second < 300),
  ).toBe(true);
  expect(loadPlan.deferred).toEqual(["20-self-paced-learners:L2-P01", "AI-batches:L2-P01/L3-P01"]);
  expect(loadPlan.requiredScenarios).toContain("converter-isolation");
  expect(browserMeasurement("coldPage", 10, 15, "sample")).toEqual({
    kind: "coldPage",
    durationMs: 5,
    phase: "sample",
    clock: "browser-body-ready",
  });
  const recorded: any[] = [],
    waited: number[] = [];
  const ports = {
    waitUntil: async (second: number) => {
      waited.push(second);
    },
    navigate: async () => {},
    release: async () => {},
    revoke: async () => {},
    largeFile: async () => {},
    convert: async () => {},
    record: async (r: any) => {
      recorded.push(r);
    },
  };
  const driven = await driveSchedule(loadPlan, ports);
  expect(driven).toMatchObject({
    result: "ACTIONS_COMPLETED_ONLY",
    performance: "NOT_ASSESSED",
    executedEvents: 3520,
  });
  expect(waited).toHaveLength(70);
  expect(recorded.filter((r) => r.action === "largeFile")).toHaveLength(3);
  expect(recorded.filter((r) => r.action === "convert")).toHaveLength(3);
  const failed = await driveSchedule(loadPlan, {
    ...ports,
    navigate: () => {
      throw Error("controlled failure");
    },
  });
  expect(failed).toMatchObject({
    result: "ACTION_FAILED_NO_RETRY",
    executedEvents: 52,
  });
  await expect(driveSchedule(loadPlan, {})).rejects.toThrow(
    "LOAD_ACTION_PORT_MISSING",
  );
  for (const p of [
    { ...loadPlan, learners: 0 },
    { ...loadPlan, sampleSeconds: 60 },
  ])
    expect(() => schedule(p)).toThrow();
  for (const args of [
    ["server", 0, 1, "sample"],
    ["coldPage", 5, 2, "sample"],
    ["coldPage", 0, Infinity, "sample"],
  ])
    expect(() => browserMeasurement(...args)).toThrow();
});
it("F0803-SEARCH authenticated full-text search API remains unavailable in L1", async () => {
  const authority = createFixtureAuthority(),
    runtime = createRuntime(readConfig({}), authority);
  const cookie = "zr_xyz_session=" + authority.login("u1");
  for (const path of [
    "/api/search?q=teacher-secret",
    "/api/learner/search?q=teacher-secret",
  ]) {
    const response = await runtime.api(
      new Request("http://127.0.0.1:3020" + path, { headers: { cookie } }),
    );
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("teacher-secret");
  }
});
