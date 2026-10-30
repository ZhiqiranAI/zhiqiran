import { it, expect } from "vitest";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
const load = () =>
  import(
    /* @vite-ignore */ new URL("../scripts/l1-closure.mjs", import.meta.url)
      .href
  );
const policy = () =>
  import(
    /* @vite-ignore */ new URL("../scripts/stage-policy.mjs", import.meta.url)
      .href
  );
const clone = (x: any) => JSON.parse(JSON.stringify(x));
async function sample() {
  const c = await load(),
    p = await policy(),
    id = "local-attempt-123";
  const testResults = new Map<string, any>();
  for (const suite of Object.values<any>(p.suites.F))
    for (const file of suite.files)
      testResults.set(file, {
        name: "/fixture/" + file,
        assertionResults: [
          { fullName: "bounded fixture contract", status: "passed" },
        ],
      });
  for (const rv of c.contract.rv)
    for (const [file, selector] of rv.proofs)
      testResults.get(file).assertionResults.push({
        fullName: selector + " fixture input",
        status: "passed",
      });
  for (const row of (
    await import(
      /* @vite-ignore */ new URL("../scripts/l1-atomic.mjs", import.meta.url)
        .href
    )
  ).atomicContract.rows)
    for (const branch of row.branches)
      for (const proof of branch.proofs) {
        const f = testResults.get(proof.file);
        if (!f.assertionResults.some((a: any) => a.fullName === proof.test))
          f.assertionResults.push({ fullName: proof.test, status: "passed" });
      }
  const tests: any = {
    success: true,
    numTotalTests: 0,
    numPassedTests: 0,
    numFailedTests: 0,
    numPendingTests: 0,
    numTodoTests: 0,
    testResults: [...testResults.values()],
  };
  tests.numTotalTests = tests.numPassedTests = tests.testResults.reduce(
    (n: number, f: any) => n + f.assertionResults.length,
    0,
  );
  const www = {
    success: true,
    numTotalTests: 1,
    numPassedTests: 1,
    testResults: [
      {
        name: "/fixture/src/site.test.ts",
        assertionResults: [{ status: "passed" }],
      },
    ],
  };
  const receipt: any = {
    task: "L1-F08",
    result: "PASS_F_CONTROLLED",
    stage: "F",
    adapterMode: "fixture",
    realCloudCalls: 0,
    gateResult: "NOT_RUN",
    sha: "a".repeat(40),
    sourceDigest: "b".repeat(64),
    verificationId: id,
    releaseScope: "L1-offline-candidate-controlled",
    assertions: p.suites.F["L1-F08"].assertions,
    suiteDigest: c.hash(JSON.stringify(p.suites.F["L1-F08"])),
    commands: ["check", "test", "build", "http", "www"].map((label) => ({
      label,
      exit: 0,
      signal: null,
    })),
    testCount: tests.numTotalTests,
  };
  const r = (result: string, n: number) => ({
    result,
    externalRequests: 0,
    realCloudCalls: 0,
    checks: Array(n).fill("actual fixture input"),
    verificationId: id,
  });
  const run: any = {
    receipt,
    tests,
    www,
    http: JSON.stringify({
      result: "PASS_FIXTURE_HTTP_ONLY",
      checks: Array(44).fill("bounded"),
      realCloudCalls: 0,
      verificationId: id,
    }),
    edition: r("PASS_LOCAL_EDITION_HTTP_BROWSER", 4),
    teaching: {
      ...r("PASS_LOCAL_TEACHING_HTTP_BROWSER", 4),
      teacherTrial: "NOT_RUN",
    },
    operations: {
      ...r("PASS_LOCAL_OPERATIONS_HTTP_BROWSER", 6),
      realIdentityProvider: "NOT_RUN",
    },
    recovery: {
      result: "PASS_LOCAL_ACTUAL_RESTORE",
      verificationId: id,
      deletedAccountAbsent: true,
      goalBodyErased: true,
      oldRightsSuspended: true,
      oldApprovalsSuspended: true,
      actualObjectDeletion: true,
      performance: "NOT_RUN",
      gate: "NOT_RUN",
    },
  };
  run.atomic = (
    await import(
      /* @vite-ignore */ new URL("../scripts/l1-atomic.mjs", import.meta.url)
        .href
    )
  ).atomicProofs(tests, receipt);
  return {
    c,
    p,
    run,
    expected: {
      sha: receipt.sha,
      sourceDigest: receipt.sourceDigest,
      testFiles: [...testResults.keys()],
      wwwFiles: ["src/site.test.ts"],
    },
  };
}
it("F0803-RV requires all nine current F slices and their exact passed runtime selectors; missing/failed cases never inherit history", async () => {
  const f = await sample();
  expect(f.c.rvProofs(f.run.tests)).toHaveLength(9);
  for (const rv of f.c.contract.rv) {
    const tests = clone(f.run.tests),
      [file, selector] = rv.proofs[0];
    tests.testResults.find((x: any) => x.name.endsWith(file)).assertionResults =
      tests.testResults
        .find((x: any) => x.name.endsWith(file))
        .assertionResults.filter((x: any) => !x.fullName.startsWith(selector));
    expect(() => f.c.rvProofs(tests)).toThrow("MISSING_RV_PROOF:" + rv.id);
  }
  const bad = clone(f.run.tests);
  bad.testResults.find((x: any) =>
    x.name.endsWith("tests/teaching-paths.test.ts"),
  ).assertionResults[1].status = "failed";
  expect(() => f.c.rvProofs(bad)).toThrow();
});
it("F0803-PENDING preserves named I/P/RELEASE owners and fourteen original teaching definitions as NOT_RUN, never as new F passes", async () => {
  const f = await sample(),
    definition = JSON.parse(
      readFileSync(
        new URL(
          "../content/private/fde-publication/p-acceptance.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
    pending = f.c.pendingList(definition);
  expect(pending).toHaveLength(49);
  expect(
    pending.every(
      (x: any) =>
        x.status === "NOT_RUN" && x.targetTask && x.missingPrerequisite,
    ),
  ).toBe(true);
  expect(pending.filter((x: any) => x.sourceTask === "L1-F07-03")).toHaveLength(
    14,
  );
  for (const patch of [
    { execution: "PASS" },
    { externalAuthorization: "GRANTED" },
    { cases: [] },
  ])
    expect(() => f.c.pendingList({ ...definition, ...patch })).toThrow(
      "TEACHING_STATUS_CHANGED",
    );
});
it("F0803-RUN rejects partial package, empty/skipped/missing files, failed/cancelled commands and incorrect counts", async () => {
  const f = await sample();
  expect(f.c.validateRun(f.run, f.expected).rv).toHaveLength(9);
  for (const mutate of [
    (r: any) => (r.receipt.task = "L1-F08-03"),
    (r: any) => r.receipt.commands.pop(),
    (r: any) => (r.receipt.commands[2].exit = 1),
    (r: any) => (r.receipt.commands[2].signal = "SIGTERM"),
    (r: any) => (r.receipt.assertions = []),
    (r: any) => (r.receipt.testCount = 0),
    (r: any) => (r.tests.numPendingTests = 1),
    (r: any) => r.tests.testResults.pop(),
    (r: any) => (r.www.numTotalTests = 0),
  ]) {
    const run = clone(f.run);
    mutate(run);
    expect(() => f.c.validateRun(run, f.expected)).toThrow();
  }
});
it("F0803-FRESH stale sibling receipt or older SHA/source cannot be frozen as the current run, and restriction replay must be complete", async () => {
  const f = await sample();
  for (const mutate of [
    (r: any) => (r.receipt.sha = "c".repeat(40)),
    (r: any) => (r.receipt.sourceDigest = "c".repeat(64)),
    (r: any) => (r.edition.verificationId = "old"),
    (r: any) => (r.teaching.checks = []),
    (r: any) => (r.operations.verificationId = "old"),
    (r: any) => (r.recovery.verificationId = "old"),
    (r: any) => (r.recovery.oldApprovalsSuspended = false),
    (r: any) => (r.http = r.http.replace("local-attempt-123", "old")),
  ]) {
    const run = clone(f.run);
    mutate(run);
    expect(() => f.c.validateRun(run, f.expected)).toThrow();
  }
});
it("F0803-SCOPE release stays offline while the common model remains class-optional; external/teaching/real identity proof is not inflated", async () => {
  const f = await sample();
  expect(f.c.contract.releaseScope.deliveryMode).toBe("offline_cohort");
  expect(f.c.contract.releaseScope.commonModel).toContain("class-optional");
  expect(f.c.contract.releaseScope.excluded).toEqual(
    expect.arrayContaining([
      "online-self-paced-release",
      "tool-execution",
      "coach",
      "outcome-evaluation",
      "certification",
    ]),
  );
  for (const mutate of [
    (r: any) => (r.receipt.releaseScope = "all-platform"),
    (r: any) => (r.receipt.realCloudCalls = 1),
    (r: any) => (r.receipt.gateResult = "PASS"),
    (r: any) => (r.teaching.teacherTrial = "PASS"),
    (r: any) => (r.operations.realIdentityProvider = "PASS"),
  ]) {
    const r = clone(f.run);
    mutate(r);
    expect(() => f.c.validateRun(r, f.expected)).toThrow();
  }
});
it("F0803-COMMIT actual git source snapshot refuses uncommitted edits, additions and invalid SHA", async () => {
  const c = await load(),
    dir = mkdtempSync(path.join(tmpdir(), "l1-freeze-"));
  const git = (...a: string[]) =>
    execFileSync("git", a, { cwd: dir, encoding: "utf8" });
  try {
    git("init", "-q");
    git("config", "user.name", "Local fixture");
    git("config", "user.email", "fixture@example.invalid");
    mkdirSync(path.join(dir, "src"));
    writeFileSync(path.join(dir, "src/a.ts"), "export const value=1;\n");
    git("add", "src");
    git("commit", "-qm", "synthetic frozen input");
    const sha = git("rev-parse", "HEAD").trim();
    expect(c.committedInputs(dir, sha, ["src"])).toHaveLength(1);
    writeFileSync(path.join(dir, "src/a.ts"), "changed");
    expect(() => c.committedInputs(dir, sha, ["src"])).toThrow(
      "SOURCE_NOT_COMMITTED",
    );
    writeFileSync(path.join(dir, "src/a.ts"), "export const value=1;\n");
    writeFileSync(path.join(dir, "src/new.ts"), "new");
    expect(() => c.committedInputs(dir, sha, ["src"])).toThrow(
      "UNCOMMITTED_CANDIDATE_INPUTS",
    );
    expect(() => c.committedInputs(dir, "--all", ["src"])).toThrow(
      "INVALID_SOURCE_SHA",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it("F0803-FREEZE package suite is precisely the union of 01/02/03 and defaults cannot execute real stages or future tasks", async () => {
  const { p } = await sample();
  for (const k of ["files", "assertions"])
    expect(p.suites.F["L1-F08"][k]).toEqual([
      ...new Set(
        ["L1-F08-01", "L1-F08-02", "L1-F08-03"].flatMap(
          (id) => p.suites.F[id][k],
        ),
      ),
    ]);
  for (const [s, t] of [
    ["F", "L2-F09-01"],
    ["I", "L1-I01"],
    ["P", "L1-P01"],
    ["RELEASE", "L1-RELEASE"],
  ])
    expect(() => p.selectSuite(s, t)).toThrow();
});
it("F0803-PENDING a source checklist with a claimed human reviewer/execution/evidence cannot silently become F acceptance", async () => {
  const c = await load(),
    p = JSON.parse(
      readFileSync(
        new URL(
          "../content/private/fde-publication/p-acceptance.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  for (const patch of [
    { reviewer: "claimed" },
    { operator: "claimed" },
    { execution: "PASS" },
    { evidence: ["pretend"] },
  ]) {
    const bad = clone(p);
    Object.assign(bad.cases[0], patch);
    expect(() => c.pendingList(bad)).toThrow();
  }
});
it("F0803-RUN every registered L1 package must have all its actual runtime files and nonempty www checks", async () => {
  const f = await sample();
  for (const id of [
    "L1-F02",
    "L1-F03",
    "L1-F04",
    "L1-F05",
    "L1-F06",
    "L1-F07",
    "L1-F08",
  ]) {
    const r = clone(f.run),
      file = f.p.suites.F[id].files[0];
    r.tests.testResults = r.tests.testResults.filter(
      (x: any) => !x.name.endsWith("/" + file),
    );
    expect(() =>
      f.c.validateRun(r, { ...f.expected, testFiles: [] }),
    ).toThrow();
  }
});
it("F0803-RV contract has fixed distinct RV01-RV09 and each retains both real correctness and teaching/security handoffs", async () => {
  const f = await sample();
  expect(f.c.contract.rv.map((r: any) => r.id)).toEqual(
    Array.from({ length: 9 }, (_, i) => "RV0" + (i + 1)),
  );
  expect(
    f.c.contract.rv.every(
      (r: any) => r.proofs.length >= 2 && r.missing.length > 5,
    ),
  ).toBe(true);
});
it("F0803-ATOMIC freeze refuses absent, stale, shortened or falsely relabelled atomic receipts even when nine RV groups pass", async () => {
  const f = await sample();
  for (const mutate of [
    (r: any) => delete r.atomic,
    (r: any) => r.atomic.rows.pop(),
    (r: any) => (r.atomic.verificationId = "older-attempt"),
    (r: any) => (r.atomic.sourceSha = "c".repeat(40)),
    (r: any) => (r.atomic.rows[0].status = "NOT_APPLICABLE_L1"),
  ]) {
    const r = clone(f.run);
    mutate(r);
    expect(() => f.c.validateRun(r, f.expected)).toThrow(
      "MISSING_CURRENT_ATOMIC_EVIDENCE",
    );
  }
});
