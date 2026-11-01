import {
  parseArguments,
  assertMode,
  assertPrerequisites,
  collection,
  validateReport,
  selectedSubtasks,
  admitReal,
} from "./stage-policy.mjs";
import { spawnSync, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
let selection;
try {
  selection = parseArguments(process.argv.slice(2));
  assertMode(selection, process.env);
} catch (e) {
  console.error(
    JSON.stringify({
      result: "FAIL",
      code: e.message,
      externalCalls: 0,
      configurationLoaded: false,
    }),
  );
  process.exit(1);
}
const id = randomUUID(),
  out = path.join(
    app,
    ".artifacts/verify",
    new Date().toISOString().replaceAll(":", "-") + "-" + id,
  );
mkdirSync(out, { recursive: true });
const hash = (b) => createHash("sha256").update(b).digest("hex");
const walk = (d) =>
  readdirSync(d, { withFileTypes: true })
    .filter((e) => !/^\.env(?:\.|$)|^\.(?:aws|ssh)$/.test(e.name))
    .flatMap((e) =>
      e.isDirectory()
        ? [
            "node_modules",
            ".output",
            ".artifacts",
            ".tanstack",
            ".git",
          ].includes(e.name)
          ? []
          : walk(path.join(d, e.name))
        : [path.join(d, e.name)],
    );
const files = () =>
  [
    ...walk(app),
    ...walk(path.resolve(app, "../../packages/tool-contracts")),
    ...walk(path.resolve(app, "../../packages/ai-execution")),
    ...walk(path.resolve(app, "../www/src")),
    ...walk(path.resolve(app, "../www/scripts")),
    ...[
      "package.json",
      "vite.config.ts",
      "tsconfig.json",
      "vitest.config.ts",
    ].map((f) => path.resolve(app, "../www", f)),
    path.resolve(app, "../../.dockerignore"),
    path.resolve(app, "../../tsconfig.base.json"),
  ]
    .filter((f) => !f.endsWith(".md") && !f.endsWith("routeTree.gen.ts"))
    .sort();
const inventory = () =>
  files().map((f) => ({
    file: path.relative(app, f),
    sha256: hash(readFileSync(f)),
  }));
const initial = inventory(),
  digest = () => hash(JSON.stringify(inventory()));
const gitRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
  encoding: "utf8",
}).trim();
const sourceBound = initial.every((x) => {
  try {
    return (
      hash(
        execFileSync(
          "git",
          ["show", "HEAD:" + path.relative(gitRoot, path.resolve(app, x.file))],
          { stdio: ["ignore", "pipe", "ignore"] },
        ),
      ) === x.sha256
    );
  } catch {
    return false;
  }
});

const receipt = {
  version: 1,
  task: selection.task,
  stage: selection.stage,
  mode: selection.mode,
  selectedSubtasks:
    selection.stage === "F" ? selectedSubtasks(selection.task) : [],
  scope: "tool-F09-complete-common-package-controlled",
  verificationId: id,
  sha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  dirty: !!execFileSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).trim(),
  result: "FAIL",
  sourceDigest: hash(JSON.stringify(initial)),
  sourceBound,
  rootLockDigest: hash(
    readFileSync(path.resolve(app, "../../../pnpm-lock.yaml")),
  ),
  appLockDigest: hash(readFileSync("pnpm-lock.yaml")),
  node: process.version,
  commands: [],
  testCount: 0,
  workerModelCalls: 0,
  realCloudCalls: 0,
  gate: "NOT_RUN",
  notRun: [
    "F10/F11 core and optimizer execution",
    "real SSO/cloud/Node22 clean install/image/CI/performance/teaching/release",
  ],
  nextTask: "L2-F10-01",
};
const save = () =>
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
const env = Object.fromEntries(
  ["HOME", "PATH", "TMPDIR", "LANG", "CI"]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);
Object.assign(env, { TOOL_ADAPTER_MODE: "fixture", TOOL_VERIFICATION_ID: id });
function run(label, args) {
  const c = spawnSync(process.execPath, args, {
    cwd: app,
    env,
    encoding: "utf8",
    timeout: 180000,
    maxBuffer: 16 * 1024 * 1024,
  });
  writeFileSync(
    path.join(out, label + ".log"),
    (c.stdout ?? "") + (c.stderr ?? ""),
  );
  receipt.commands.push({
    label,
    command: ["node", ...args],
    exit: c.status,
    signal: c.signal ?? null,
  });
  save();
  if (c.error || c.status !== 0) throw Error("COMMAND_FAILED:" + label);
}
try {
  const suiteFiles = collection(selection.stage, [
    ...walk(path.join(app, "tests")),
    ...walk(path.join(app, "src")),
  ]);
  if (selection.stage !== "F") {
    // No real suites/authorization are registered in F09. Do not open arbitrary
    // admission paths, env files or providers while rejecting this execution.
    if (!suiteFiles.length)
      throw Error("REAL_STAGE_ASSERTIONS_NOT_IMPLEMENTED");
    admitReal(selection, {
      sha: receipt.sha,
      sourceDigest: receipt.sourceDigest,
      admission: null,
      admissionBytes: Buffer.from("{}"),
      externalAuthorization: false,
      suiteFiles,
      trustedAdmissionHash: null,
    });
    throw Error("REAL_EXECUTOR_NOT_IMPLEMENTED");
  }
  const predecessors = JSON.parse(
    readFileSync("acceptance/prerequisites.json"),
  );
  receipt.predecessors = assertPrerequisites(
    predecessors,
    (f) => readFileSync(path.resolve(app, "../..", f)),
    (sha) => {
      try {
        execFileSync("git", ["merge-base", "--is-ancestor", sha, receipt.sha]);
        return true;
      } catch {
        return false;
      }
    },
    selection.task,
  );
  if (!suiteFiles.length) throw Error("EMPTY_PHASE_COLLECTION");
  run("check", ["scripts/run.mjs", "check"]);
  run("test", [
    "scripts/run.mjs",
    "test",
    "--reporter=json",
    "--outputFile=" + path.join(out, "vitest.json"),
  ]);
  const tests = JSON.parse(readFileSync(path.join(out, "vitest.json"))),
    obligations = JSON.parse(readFileSync("acceptance/f09-tests.json"));
  const requiredNames = selectedSubtasks(selection.task).flatMap(
    (t) => obligations[t] ?? [],
  );
  validateReport(tests, suiteFiles, requiredNames, true);
  receipt.assertions = selectedSubtasks(selection.task).map((task) => ({
    task,
    result: "PASS_CURRENT_CONTROLLED",
    tests: obligations[task],
    verificationId: id,
  }));
  receipt.testCount = tests.numPassedTests;
  run("build", ["scripts/run.mjs", "build"]);
  run("http", ["scripts/run.mjs", "test:smoke"]);
  run("www", ["../www/scripts/verify-local.mjs"]);
  run("persistence", ["scripts/run.mjs", "test:persistence"]);
  run("control-http", ["scripts/run.mjs", "test:control"]);
  const control = JSON.parse(
    readFileSync(".artifacts/f0903-http/receipt.json"),
  );
  if (
    control.verificationId !== id ||
    control.result !== "PASS_F0903_HTTP_SSE_MANAGEMENT_LIFECYCLE" ||
    control.realCloudCalls ||
    control.modelCalls ||
    control.externalRequests ||
    control.checks.length !== 7
  )
    throw Error("MISSING_CURRENT_CONTROL_HTTP_PROOF");
  writeFileSync(
    path.join(out, "control-http-receipt.json"),
    JSON.stringify(control, null, 2) + "\n",
  );
  run("deployment", ["scripts/run.mjs", "check:deployment"]);
  writeFileSync(
    path.join(out, "deployment-receipt.json"),
    readFileSync(".artifacts/deployment-check.json"),
  );
  const latest = JSON.parse(
    readFileSync(".artifacts/f0902-process/latest.json"),
  );
  const persistence = JSON.parse(readFileSync(latest.receipt));
  if (
    persistence.result !== "PASS_F0902_DURABLE_PROCESS_RESTART" ||
    persistence.verificationId !== id ||
    persistence.phases.length !== 6 ||
    persistence.phases.find((p) => p.phase === "crash")?.signal !== "SIGKILL" ||
    persistence.realCloudCalls ||
    persistence.realModelCalls
  )
    throw Error("MISSING_CURRENT_DURABLE_PROCESS_PROOF");
  writeFileSync(
    path.join(out, "persistence-receipt.json"),
    JSON.stringify(persistence, null, 2) + "\n",
  );
  receipt.persistenceReceipt = latest.receipt;
  const http = JSON.parse(readFileSync(".artifacts/f0901-http/receipt.json"));
  if (
    http.verificationId !== id ||
    http.result !== "PASS_TOOL_F0901_LOCAL_HTTP_BROWSER_WORKER" ||
    http.checks.length !== 7 ||
    http.externalRequests ||
    http.modelCalls ||
    http.realCloudCalls ||
    http.worker.modelCalls ||
    http.worker.completedProbes !== 1
  )
    throw Error("MISSING_CURRENT_HTTP_WORKER_EVIDENCE");
  writeFileSync(
    path.join(out, "http-receipt.json"),
    JSON.stringify(http, null, 2) + "\n",
  );
  writeFileSync(
    path.join(out, "www-vitest.json"),
    readFileSync("../www/.artifacts/f0301/vitest.json"),
  );
  if (digest() !== receipt.sourceDigest)
    throw Error("SOURCE_CHANGED_DURING_RUN");
  const allNames = Object.values(obligations).flat();
  validateReport(tests, suiteFiles, allNames);
  const www = JSON.parse(readFileSync("../www/.artifacts/f0301/vitest.json"));
  validateReport(
    www,
    www.testResults.map((r) => r.name),
    www.testResults.flatMap((r) => r.assertionResults.map((t) => t.fullName)),
  );
  receipt.packageComplete = selection.task === "L2-F09";
  const handoff = JSON.parse(readFileSync("acceptance/f09-handoff.json"));
  if (
    handoff.gate !== "NOT_RUN" ||
    handoff.items.some((i) => i.status !== "NOT_RUN")
  )
    throw Error("INVALID_HANDOFF");
  writeFileSync(
    path.join(out, "handoff.json"),
    JSON.stringify(handoff, null, 2) + "\n",
  );
  if (receipt.packageComplete && sourceBound) {
    const candidate = {
      version: 1,
      scope: "F09_COMMON_PACKAGE_ONLY",
      result: "FROZEN_F09_CONTROLLED_CANDIDATE_ONLY",
      sha: receipt.sha,
      sourceDigest: receipt.sourceDigest,
      verificationId: id,
      inputs: initial,
      appLockDigest: receipt.appLockDigest,
      rootLockDigest: receipt.rootLockDigest,
      assertions: receipt.assertions,
      pending: handoff.items,
      gate: "NOT_RUN",
    };
    writeFileSync(
      path.join(out, "f09-candidate.json"),
      JSON.stringify(candidate, null, 2) + "\n",
    );
    receipt.candidateSha256 = hash(
      readFileSync(path.join(out, "f09-candidate.json")),
    );
  }

  receipt.result = "PASS_F_CONTROLLED";
  save();
  writeFileSync(
    path.join(out, "source-inputs.json"),
    JSON.stringify(initial, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      result: receipt.result,
      receipt: path.relative(app, path.join(out, "receipt.json")),
      tests: receipt.testCount,
      realCloudCalls: 0,
      next: "L2-F10-01",
    }),
  );
} catch (e) {
  receipt.failure = e.message;
  save();
  console.error(
    JSON.stringify({
      result: "FAIL",
      code: e.message,
      receipt: path.relative(app, path.join(out, "receipt.json")),
    }),
  );
  process.exitCode = 1;
}
