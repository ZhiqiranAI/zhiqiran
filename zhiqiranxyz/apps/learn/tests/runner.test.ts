import { it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  mkdirSync,
  cpSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const require = createRequire(import.meta.url);
// JS launchers are also executed as real subprocesses below, not reimplemented.
const load = (file: string) =>
  import(
    /* @vite-ignore */ new URL("../scripts/" + file, import.meta.url).href
  );
const app = fileURLToPath(new URL("../", import.meta.url));
it("isolates F/I/P modes and rejects unknown, unimplemented or cross-stage assertions", async () => {
  const p = await load("stage-policy.mjs");
  expect(() => p.requireMode("F", { LEARN_ADAPTER_MODE: "real" })).toThrow();
  for (const stage of ["I", "P"])
    for (const env of [
      {},
      { LEARN_ADAPTER_MODE: "fixture" },
      { LEARN_ADAPTER_MODE: "real", LEARN_LOCAL_FIXTURE: "1" },
    ])
      expect(() => p.requireMode(stage, env)).toThrow();
  for (const [stage, task] of [
    ["F", "unknown"],
    ["F", "L1-F02-99"],

    ["F", "L2-F09-01"],
    ["I", "L1-I01"],
    ["P", "L1-P01"],
  ])
    expect(() => p.selectSuite(stage, task)).toThrow();
  expect(p.selectSuite("F", "L1-F08").assertions).toEqual(
    expect.arrayContaining(["F0801-RECOVERY", "F0802-CAS", "F0803-FREEZE"]),
  );
  expect(p.selectSuite("F", "L1-F08-03").assertions).toContain("F0803-RV");
  expect(p.selectSuite("F", "L1-F08-02").assertions).toContain("F0802-CAS");
  expect(p.selectSuite("F", "L1-F08-01").assertions).toContain(
    "F0801-RECOVERY",
  );
  expect(p.selectSuite("F", "L1-F07").assertions).toContain("F0703-FREEZE");
  expect(p.selectSuite("F", "L1-F07-03").assertions).toContain(
    "F0703-REHEARSE",
  );
  expect(p.selectSuite("F", "L1-F07-02").assertions).toContain("F0702-D02");
  expect(p.selectSuite("F", "L1-F07-01").assertions).toContain("F0701-IMPORT");
  expect(p.selectSuite("F", "L1-F06").assertions).toContain("F0603-OFFLINE");
  expect(p.selectSuite("F", "L1-F06-01").assertions).toContain("F0601-BROWSER");
  expect(p.selectSuite("F", "L1-F06-02").assertions).toContain(
    "F0602-GENERATE",
  );
  for (const assertion of ["F0501-CONVERT", "F0502-ZIP", "F0503-FLOW"])
    expect(p.selectSuite("F", "L1-F05").assertions).toContain(assertion);
  expect(p.selectSuite("F", "L1-F05-02").assertions).toContain("F0502-ZIP");
  expect(p.selectSuite("F", "L1-F05-01").assertions).toContain("F0501-CONVERT");
  for (const assertion of ["F0401-INVITE", "F0402-ABA", "F0403-FACT"])
    expect(p.selectSuite("F", "L1-F04").assertions).toContain(assertion);
  expect(p.selectSuite("F", "L1-F04-02").assertions).toContain("F0402-ABA");
  expect(p.selectSuite("F", "L1-F04-01").assertions).toContain("F0401-INVITE");
  expect(p.selectSuite("F", "L1-F03").assertions).toContain("F0303-DERIVED");
  expect(p.selectSuite("F", "L1-F03").assertions).toContain("F0301-PUBLIC");
  expect(p.selectSuite("F", "L1-F03-02").assertions).toContain("F0302-ATOMIC");
  expect(p.selectSuite("F", "L1-F03-01").assertions).toContain("F0301-PUBLIC");
  expect(p.selectSuite("F", "L1-F02-03").files).toContain(
    "tests/runtime.test.ts",
  );
  expect(() =>
    p.selectSuite("I", "L1-I01", {
      I: { "L1-I01": { files: ["tests/auth.test.ts"], assertions: ["wrong"] } },
    }),
  ).toThrow("CROSS_STAGE_SUITE");
});
it("counts only executed L2 assertions and rejects unexpected skips", async () => {
  const { l2TestNamePattern, l2TestReport } = await load("l2-test-policy.mjs");
  const pattern = new RegExp(l2TestNamePattern);
  const original = "rejects filename a\n.txt";
  const legacy = "L20703-MEDIA playback";
  const docx = "F0501-DOCX-CONVERT native DOCX";
  expect(pattern.test(original)).toBe(true);
  expect(pattern.test(legacy)).toBe(false);
  expect(pattern.test(docx)).toBe(false);
  expect(pattern.test("F0501-CONVERT native PDF")).toBe(true);
  const assertions = [
    { title: original, fullName: original, status: "passed" },
    { title: legacy, fullName: legacy, status: "skipped" },
    { title: docx, fullName: docx, status: "skipped" },
  ];
  const raw = {
    numTotalTests: 3,
    numPassedTests: 1,
    numPendingTests: 2,
    testResults: [{ name: "/app/tests/course.test.ts", assertionResults: assertions }],
  };
  const { report, excluded } = l2TestReport(raw);
  expect(report.numTotalTests).toBe(1);
  expect(report.testResults[0].assertionResults).toEqual([assertions[0]]);
  expect(excluded).toEqual({ video: [legacy], docx: [docx] });

  assertions[0].status = "skipped";
  expect(() => l2TestReport({ ...raw, numPassedTests: 0, numPendingTests: 3 }))
    .toThrow("L2_UNEXPECTED_TEST_STATUS");
});
it("refuses empty, skipped, failed and uncollected files instead of passing a stage", async () => {
  const { validateTestReport } = await load("stage-policy.mjs");
  const report = {
    success: true,
    numTotalTests: 1,
    numPassedTests: 1,
    testResults: [
      {
        name: "/app/tests/a.test.ts",
        assertionResults: [{ status: "passed" }],
      },
    ],
  };
  expect(validateTestReport(report, ["tests/a.test.ts"])).toBe(1);
  for (const r of [
    { ...report, numTotalTests: 0 },
    { ...report, numPendingTests: 1 },
    { ...report, success: false },
    { ...report, testResults: [] },
    {
      ...report,
      testResults: [
        {
          name: "/app/tests/a.test.ts",
          assertionResults: [{ status: "skipped" }],
        },
      ],
    },
  ])
    expect(() => validateTestReport(r, ["tests/a.test.ts"])).toThrow();
});
it("actually collects src/tests while excluding poisonous integration and performance modules in default F", () => {
  const dirs = ["integration", "performance"];
  const names = dirs.map((dir) =>
    path.join(app, "tests", dir, "collection-probe.test.ts"),
  );
  try {
    for (const file of names) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(
        file,
        "throw new Error('REAL_OR_PERFORMANCE_SUITE_MUST_NOT_LOAD_IN_F');",
      );
    }
    const vitest = path.join(
      path.dirname(require.resolve("vitest/package.json")),
      "vitest.mjs",
    );
    const result = spawnSync(
      process.execPath,
      [
        vitest,
        "list",
        "--config",
        "vitest.config.ts",
        "--project",
        "server",
        "src/server/workspace.test.ts",
        "tests/runtime.test.ts",
        "collection-probe.test.ts",
        "--json",
      ],
      { cwd: app, encoding: "utf8", env: process.env, timeout: 20000 },
    );
    if (result.error) throw result.error;
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("src/server/workspace.test.ts");
    expect(result.stdout).toContain("tests/runtime.test.ts");
    expect(result.stdout).not.toContain("collection-probe");
  } finally {
    for (const file of names) rmSync(file, { force: true });
  }
}, 30000);
it("checks exact candidates, prerequisite evidence and P isolation without running real tests", async () => {
  const p = await load("stage-policy.mjs");
  const sha = "a".repeat(40),
    imageDigest = "sha256:" + "b".repeat(64);
  const receipt = {
    version: 1,
    task: "L1-I01",
    stage: "I",
    candidateSha: sha,
    environmentDigest: "env",
    configDigest: "cfg",
    releaseScope: "L1",
    imageDigest,
    receipts: {
      "L1-G-F": {
        result: "PASS",
        sha,
        environmentDigest: "env",
        configDigest: "cfg",
        imageDigest,
        evidence: "reviewed/gf.json",
      },
    },
  };
  const context = { sha, dirty: false, isAncestor: () => true };
  expect(p.validateAdmission("I", "L1-I01", receipt, context)).toBe(receipt);
  expect(() =>
    p.validateAdmission("I", "L1-I01", receipt, {
      ...context,
      checkEvidence: () => false,
    }),
  ).toThrow("INVALID_ADMISSION_EVIDENCE");
  expect(() =>
    p.validateAdmission(
      "I",
      "L1-I01",
      {
        ...receipt,
        imageDigest: undefined,
        receipts: {
          "L1-G-F": { result: "PASS", sha, evidence: "reviewed/gf.json" },
        },
      },
      { ...context, prebuild: true },
    ),
  ).not.toThrow();
  for (const r of [
    { ...receipt, receipts: {} },
    { ...receipt, candidateSha: "c".repeat(40) },
    { ...receipt, imageDigest: "" },
  ])
    expect(() => p.validateAdmission("I", "L1-I01", r, context)).toThrow();
  for (const task of ["L1-I02", "L1-I02-01", "L1-I02-02", "L1-I02-03"])
    expect(() => p.validateAdmission("I", task, { ...receipt, task }, context))
      .toThrow("MISSING_ADMISSION_RECEIPT:L1-I01");
  expect(() =>
    p.validateAdmission("I", "L1-I01", receipt, { ...context, dirty: true }),
  ).toThrow();
  expect(() =>
    p.validateAdmission(
      "P",
      "L1-P01",
      { ...receipt, stage: "P", task: "L1-P01" },
      context,
    ),
  ).toThrow("MISSING_ADMISSION_RECEIPT:L1-G-I");
});
it("fails CLI selection and production startup before importing SSR or opening any transport", async () => {
  for (const args of [
    ["scripts/verify.mjs", "F", "--task", "missing"],
    ["scripts/verify.mjs", "I", "--task", "L1-I01"],
    ["scripts/verify.mjs", "P", "--task", "L1-P01"],
    ["scripts/run.mjs", "missing"],
    ["scripts/production.mjs"],
  ]) {
    const result = spawnSync(process.execPath, args, {
      cwd: app,
      env: { ...process.env, LEARN_ADAPTER_MODE: "fixture" },
      encoding: "utf8",
    });
    expect(result.status).not.toBe(0);
  }
  expect(require.resolve("vitest/package.json")).toBeTruthy();
});
it("validates a real production configuration locally and refuses unsafe overrides without probing services", async () => {
  const { validateProduction } = await load("production-policy.mjs");
  const config = {
    LEARN_ADAPTER_MODE: "real",
    LEARN_ORIGIN: "https://learn.example.test",
    LEARN_AUTH_ORIGIN: "https://accounts.example.test",
    LEARN_CSRF_SECRET: "s".repeat(32),
    DB_PROVIDER: "aliyun_pg",
    DB_SSL_MODE: "verify-full",
    DB_SSL_CA_FILE: "/mounted/ca.pem",
    LEARN_SECURITY_ARCHIVE_DIRECTORY: "/mounted/independent-security",
    LEARN_SECURITY_ARCHIVE_STORAGE_ID: "fixture-security-volume",
    LEARN_SECURITY_ARCHIVE_SHARED: "true",
    DATABASE_URL:
      "postgres://learn_runtime:fixture-password@rds.example.test/learn",
  };
  expect(() => validateProduction(config)).not.toThrow();
  for (const patch of [
    { LEARN_ADAPTER_MODE: "fixture" },
    { LEARN_LOCAL_FIXTURE: "1" },
    { NODE_OPTIONS: "--import=fixture" },
    { DIRECT_DATABASE_URL: "admin" },
    { DB_SSL_MODE: "disable" },
    { LEARN_ORIGIN: "http://localhost" },
    { DATABASE_URL: "postgres://postgres:pw@host/db" },
  ])
    expect(() => validateProduction({ ...config, ...patch })).toThrow();
});
it("rejects unsafe Docker/Flow mutations as a static check, with no image build or deployment", async () => {
  const { validateDeployment } = await load("deployment-check.mjs");
  expect(validateDeployment().result).toBe("PASS_STATIC_ONLY");
  const folder = mkdtempSync(path.join(tmpdir(), "learn-deploy-"));
  try {
    cpSync(path.join(app, "deploy"), path.join(folder, "deploy"), {
      recursive: true,
    });
    mkdirSync(path.join(folder, "scripts"));
    for (const file of [
      "production.mjs",
      "production-policy.mjs",
      "verify.mjs",
    ])
      writeFileSync(
        path.join(folder, "scripts", file),
        "// static path fixture",
      );
    const file = path.join(folder, "deploy/flow-contract.json");
    const original = JSON.parse(readFileSync(file, "utf8"));
    for (const patch of [
      { enabled: true },
      { mode: "fixture" },
      { autoDDL: true },
      { imageTag: "latest" },
      { steps: [] },
    ]) {
      writeFileSync(file, JSON.stringify({ ...original, ...patch }));
      expect(() => validateDeployment(folder)).toThrow();
    }
    writeFileSync(file, JSON.stringify(original));
    writeFileSync(
      path.join(folder, "deploy/Dockerfile"),
      "FROM node:latest\nENV DATABASE_URL=secret",
    );
    expect(() => validateDeployment(folder)).toThrow();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

it("admits the first online L2 target using its own candidate and F gate", async () => {
  const { validateAdmission } = await load("stage-policy.mjs");
  const sha = "c".repeat(40);
  const receipt = {
    version: 1, task: "L2-I01", stage: "I", candidateSha: sha,
    environmentDigest: "environment", configDigest: "config", releaseScope: "online",
    receipts: { "L2-G-F": { result: "PASS", evidence: "F-gate.json", sha } },
  };
  const context = { sha, dirty: false, prebuild: true };
  expect(validateAdmission("I", "L2-I01", receipt, context)).toBe(receipt);
  expect(() => validateAdmission("I", "L3-I01", {
    ...receipt, task: "L3-I01", receipts: { "L3-G-F": receipt.receipts["L2-G-F"] },
  }, context)).toThrow("MISSING_ADMISSION_RECEIPT:L2-RELEASE");
});


it("L20803-COLLECTION requires each frozen course assertion to pass once in its registered file", async () => {
  const { validateCourseCoverage } = await load("first-batch-freeze.mjs");
  const registry = JSON.parse(readFileSync(path.join(app, "acceptance/first-batch-courses.json"), "utf8"));
  const reports = Object.fromEntries(["learn", "www"].map((application) => [
    application, registry.tests.filter((row: { application: string }) => row.application === application)
      .map(({ id, file }: { id: string; file: string }) => ({
        title: id + " example", name: id + " example", file, status: "passed",
      })),
  ]));
  expect(validateCourseCoverage(reports)).toHaveLength(registry.tests.length);
  const original = reports.learn[0];
  for (const extra of [
    [],
    [{ ...original, file: "tests/another.test.ts" }],
    [{ ...original, status: "skipped" }],
    [original, original],
  ]) expect(() => validateCourseCoverage({
    ...reports, learn: [...reports.learn.slice(1), ...extra],
  })).toThrow("FIRST_BATCH_MISSING_COURSE_ASSERTION");
});
