import { it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const policy = await import(
  new URL("../scripts/stage-policy.mjs", import.meta.url).href
);
const one = "/fixture/tests/a.test.ts",
  report = () => ({
    success: true,
    numTotalTests: 2,
    numPassedTests: 2,
    numFailedTests: 0,
    numPendingTests: 0,
    numTodoTests: 0,
    testResults: [
      {
        name: one,
        assertionResults: [
          { fullName: "case A", status: "passed" },
          { fullName: "case B", status: "passed" },
        ],
      },
    ],
  });
it("F0903-RUNNER-SELECT registered package and subtasks reject unknown IDs, stage mismatch, duplicate flags and release", () => {
  for (const task of ["L2-F09", "L2-F09-01", "L2-F09-02", "L2-F09-03"])
    expect(policy.parseArguments(["F", "--task", task])).toMatchObject({
      stage: "F",
      task,
      mode: "fixture",
    });
  for (const args of [
    ["F", "--task", "L2-F11-04"],
    ["F", "--task", "L2-I01"],
    ["RELEASE", "--task", "L2-RELEASE"],
    ["F"],
    ["F", "--task", "L2-F09", "--task", "L2-F09-01"],
    ["F", "--task", "L2-F09", "--unknown", "yes"],
  ])
    expect(() => policy.parseArguments(args)).toThrow();
  expect(policy.selectedSubtasks("L2-F09")).toHaveLength(3);
  expect(policy.selectedSubtasks("L2-F09-02")).toEqual(["L2-F09-02"]);
  expect(policy.parseArguments(["F", "--", "--task", "L2-F09"])).toMatchObject({
    task: "L2-F09",
  });
});
it("F0903-RUNNER-MODE fixture/real and production environment mixing is rejected before provider or credential loading", () => {
  for (const args of [
    ["F", "--task", "L2-F09", "--mode", "real"],
    ["I", "--task", "L2-I01", "--mode", "fixture"],
    ["F", "--task", "L2-F09", "--admission", "anything"],
  ])
    expect(() => policy.parseArguments(args)).toThrow();
  expect(() =>
    policy.assertMode(
      { stage: "F", mode: "fixture" },
      { TOOL_ADAPTER_MODE: "real" },
    ),
  ).toThrow("STAGE_ENVIRONMENT_MISMATCH");
  expect(() =>
    policy.assertMode(
      { stage: "I", mode: "real" },
      { TOOL_ADAPTER_MODE: "real", TOOL_LOCAL_FIXTURE: "1" },
    ),
  ).toThrow();
  expect(() =>
    policy.assertMode(
      { stage: "F", mode: "fixture" },
      { NODE_ENV: "production" },
    ),
  ).toThrow();
});
it("F0903-RUNNER-COLLECTION empty, skipped, failed, omitted, duplicate and wrong-phase collections cannot become PASS", () => {
  const files = [
    "/fixture/tests/a.test.ts",
    "/fixture/tests/integration/i.test.ts",
    "/fixture/tests/performance/p.test.ts",
    "/fixture/src/x.integration.test.ts",
  ];
  expect(policy.collection("F", files)).toEqual([one]);
  expect(policy.collection("I", files)).toEqual([files[1]]);
  expect(policy.collection("P", files)).toEqual([files[2]]);
  expect(() =>
    policy.validateReport(report(), [one], ["case A", "case B"]),
  ).not.toThrow();
  expect(() => policy.validateReport(report(), [], ["case A"])).toThrow();
  for (const mutation of [
    (r: ReturnType<typeof report>) => {
      r.numPendingTests = 1;
    },
    (r: ReturnType<typeof report>) => {
      r.success = false;
    },
    (r: ReturnType<typeof report>) => {
      r.testResults[0].assertionResults[0].status = "skipped";
    },
    (r: ReturnType<typeof report>) => {
      r.testResults[0].assertionResults[1].fullName = "case A";
    },
    (r: ReturnType<typeof report>) => {
      r.testResults[0].name = "/fixture/tests/integration/i.test.ts";
    },
  ]) {
    const r = report();
    mutation(r);
    expect(() =>
      policy.validateReport(r, [one], ["case A", "case B"]),
    ).toThrow();
  }
  expect(() =>
    policy.validateReport(
      report(),
      [one, "/fixture/tests/missing.test.ts"],
      ["case A", "case B"],
    ),
  ).toThrow();
  expect(() =>
    policy.validateReport(report(), [one], ["missing assertion"]),
  ).toThrow();
  expect(() => policy.validateReport(report(), [one], ["case A"])).toThrow();
  expect(() =>
    policy.validateReport(report(), [one], ["case A"], true),
  ).not.toThrow();
});
it("F0903-RUNNER-ADMISSION exact candidate, gates, trusted artifact, real tests and authorization are separately required", () => {
  const selection = { stage: "I", task: "L2-I01", mode: "real" },
    sha = "a".repeat(40),
    sourceDigest = "b".repeat(64),
    admission = {
      sha,
      sourceDigest,
      stage: "I",
      task: "L2-I01",
      gates: [
        { id: "L2-G-F", result: "PASS", sha },
        { id: "L1-RELEASE", result: "PASS", sha: "c".repeat(40) },
      ],
    };
  const bytes = Buffer.from(JSON.stringify(admission)),
    context = {
      sha,
      sourceDigest,
      admission,
      admissionBytes: bytes,
      externalAuthorization: true,
      suiteFiles: ["tests/integration/i.test.ts"],
      trustedAdmissionHash: createHash("sha256").update(bytes).digest("hex"),
    };
  // Pure policy contract only: this does not execute real adapters or sign a Gate.
  expect(policy.admitReal(selection, context)).toMatchObject({ mode: "real" });
  for (const patch of [
    { sha: "d".repeat(40) },
    { sourceDigest: "e".repeat(64) },
    { admission: { ...admission, gates: [] } },
    { externalAuthorization: false },
    { suiteFiles: [] },
    { trustedAdmissionHash: null },
  ])
    expect(() =>
      policy.admitReal(selection, { ...context, ...patch }),
    ).toThrow();
  const p = {
      ...admission,
      stage: "P",
      task: "L2-P01",
      gates: [{ id: "L2-G-I", result: "PASS", sha }],
    },
    pb = Buffer.from(JSON.stringify(p));
  expect(
    policy.admitReal(
      { stage: "P", task: "L2-P01", mode: "real" },
      {
        ...context,
        admission: p,
        admissionBytes: pb,
        trustedAdmissionHash: createHash("sha256").update(pb).digest("hex"),
      },
    ),
  ).toMatchObject({ stage: "P" });
});
it("F0903-RUNNER-PREDECESSORS historical source-bound receipts admit only their declared F prerequisites", () => {
  const registry = JSON.parse(
      readFileSync("acceptance/prerequisites.json", "utf8"),
    ),
    read = (f: string) => readFileSync("../../" + f);
  expect(
    policy.assertPrerequisites(registry, read, () => true, "L2-F09"),
  ).toEqual(["L1-G-F", "L2-F09-01", "L2-F09-02"]);
  expect(() =>
    policy.assertPrerequisites(
      registry,
      () => Buffer.from("{}"),
      () => true,
      "L2-F09",
    ),
  ).toThrow("PREDECESSOR_BYTES_CHANGED");
  expect(() =>
    policy.assertPrerequisites(registry, read, () => false, "L2-F09"),
  ).toThrow("PREDECESSOR_NOT_ACCEPTED");
});
it("F0903-RUNNER-CLI actual entrypoints reject malformed or unadmitted execution without running commands or external calls", () => {
  for (const args of [
    ["F", "--task", "unknown"],
    ["F", "--task", "L2-F09", "--mode", "real"],
    ["I", "--task", "L2-I01"],
    ["P", "--task", "L2-P01"],
    ["RELEASE", "--task", "L2-RELEASE"],
  ]) {
    const r = spawnSync(process.execPath, ["scripts/verify.mjs", ...args], {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        TOOL_ADAPTER_MODE: args[0] === "F" ? "fixture" : "real",
      },
      encoding: "utf8",
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("FAIL");
    expect(r.stderr).not.toContain("PASS_F_CONTROLLED");
  }
  const alias = spawnSync(
    process.execPath,
    ["scripts/verify-local.mjs", "--task", "unknown"],
    { env: { PATH: process.env.PATH }, encoding: "utf8" },
  );
  expect(alias.status).not.toBe(0);
}, 30000);
