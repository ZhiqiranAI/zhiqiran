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
    policy.validateReport(report(), [one], ["case A", "case B", "case B"]),
  ).toThrow("OMITTED_DUPLICATE_OR_UNREGISTERED_ASSERTIONS");
  expect(() =>
    policy.validateReport(report(), [one], ["case A"], true),
  ).not.toThrow();
});
it("F0903-RUNNER-ADMISSION exact candidate, gates, trusted artifact, real tests and authorization are separately required", () => {
  const sha = "a".repeat(40);
  const sourceDigest = "b".repeat(64);
  for (const [stage, task, gateId, otherGate] of [
    ["I", "L2-I01", "L2-G-F", "L2-G-I"],
    ["P", "L2-P01", "L2-G-I", "L2-G-F"],
  ]) {
    const selection = { stage, task, mode: "real" };
    const gate = { id: gateId, result: "PASS", sha };
    const admission = { stage, task, sha, sourceDigest, gates: [gate] };
    const verify = (receipt = admission, overrides = {}) => {
      const bytes = Buffer.from(JSON.stringify(receipt));
      return policy.admitReal(selection, {
        sha,
        sourceDigest,
        admission: receipt,
        admissionBytes: bytes,
        externalAuthorization: true,
        suiteFiles: ["sample.test.ts"],
        trustedAdmissionHash: createHash("sha256").update(bytes).digest("hex"),
        ...overrides,
      });
    };
    expect(verify()).toEqual(selection);
    for (const gates of [
      [],
      [{ ...gate, id: otherGate }],
      [{ ...gate, id: "L1-RELEASE" }],
      [{ ...gate, result: "FAIL" }],
      [{ ...gate, sha: "c".repeat(40) }],
    ]) {
      expect(() => verify({ ...admission, gates })).toThrow("STAGE_GATE_NOT_PASSED");
    }
    expect(() => verify({ ...admission, sha: "d".repeat(40) })).toThrow(
      "STALE_OR_MISSING_CANDIDATE_ADMISSION",
    );
    for (const [patch, error] of [
      [{ sourceDigest: "e".repeat(64) }, "STALE_OR_MISSING_CANDIDATE_ADMISSION"],
      [{ externalAuthorization: false }, "EXTERNAL_ACTIONS_NOT_AUTHORIZED"],
      [{ suiteFiles: [] }, "REAL_STAGE_ASSERTIONS_NOT_IMPLEMENTED"],
      [{ trustedAdmissionHash: "0".repeat(64) }, "UNTRUSTED_ADMISSION_ARTIFACT"],
    ] as const) {
      expect(() => verify(admission, patch)).toThrow(error);
    }
  }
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
