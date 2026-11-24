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
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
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
const isEvidencePackage = ["L2-F05","L2-F05-03"].includes(selection.task);
const isOwnerExport = selection.task === "L2-F05-02" || isEvidencePackage;
const isEvidence = selection.task === "L2-F05-01" || isOwnerExport;
const isQaPackage = ["L2-F04","L2-F04-03"].includes(selection.task);
const isQaExecution = selection.task === "L2-F04-02" || isQaPackage;
const isDocumentQa = selection.task === "L2-F04-01" || isQaExecution || isEvidence;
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
    ...walk(path.resolve(app, "../../packages/prompt-optimizer-adapter")),
    ...walk(path.resolve(app, "../../vendor/prompt-optimizer")),
    ...walk(path.resolve(app, "../www/src")),
    ...walk(path.resolve(app, "../www/scripts")),
    ...[
      "package.json",
      "vite.config.ts",
      "tsconfig.json",
      "vitest.config.ts",
    ].map((f) => path.resolve(app, "../www", f)),
    ...(isDocumentQa ? [
      ...["src","scripts","db","content","tests"].flatMap((dir) => walk(path.resolve(app, "../learn", dir))),
      ...["package.json","vite.config.ts","vitest.config.ts","tsconfig.json","toolchain.json"]
        .map((file) => path.resolve(app, "../learn", file)).filter((file) => existsSync(file)),
      ...walk(path.resolve(app, "../../packages/core")).filter(
        (file) => !file.startsWith(path.resolve(app, "../../packages/core/dist") + path.sep),
      ),
    ] : []),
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
          { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 128 * 1024 * 1024 },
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
  scope: isEvidencePackage ? "F05_EVIDENCE_LIFECYCLE_PACKAGE_CONTROLLED" : isOwnerExport ? "F0502_OWNER_EXPORT_ONLY" : isEvidence ? "F0501_VERSIONED_EVIDENCE_ONLY" : isQaPackage ? "F04_DOCUMENT_QA_PACKAGE_CONTROLLED" : isQaExecution ? "F0402_DOCUMENT_QA_EXECUTION_ONLY" : isDocumentQa ? "F0401_DOCUMENT_QA_INTAKE_ONLY" : ["L2-F11", "L2-F11-03"].includes(selection.task)
    ? "F11_PROMPT_WORKSHOP_ASSETS_HISTORY_ONLY"
    : selection.task === "L2-F11-02"
      ? "F1102_SAME_CONDITION_COMPARISON_ONLY"
      : selection.task === "L2-F11-01"
        ? "F1101_OPTIMIZE_ITERATE_WORKSHOP_ONLY"
        : [
              "L2-F10",
              "L2-F10-03",
              "L2-F11-01",
              "L2-F11-02",
              "L2-F11-03",
              "L2-F11",
            ].includes(selection.task)
          ? "F10_FIXED_ENGINE_ADAPTER_COMPATIBILITY_ONLY"
          : selection.task === "L2-F10-02"
            ? "tool-F1002-request-core-transport-controlled"
            : selection.task === "L2-F10-01"
              ? "tool-F1001-fixed-core-build-only"
              : "tool-F09-complete-common-package-controlled",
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
    "F10-02 request bridge / F10-03 upgrade compatibility / F11 optimizer business",
    "real SSO/cloud/Node22 clean install/image/CI/performance/teaching/release",
  ],
  nextTask: isEvidencePackage ? "L2-F06-01" : isOwnerExport ? "L2-F05-03" : isEvidence ? "L2-F05-02" : isQaPackage ? "L2-F05-01" : isQaExecution ? "L2-F04-03" : isDocumentQa ? "L2-F04-02" : ["L2-F11", "L2-F11-03"].includes(selection.task)
    ? "L2-F01-01"
    : selection.task === "L2-F11-02"
      ? "L2-F11-03"
      : selection.task === "L2-F11-01"
        ? "L2-F11-02"
        : [
              "L2-F10",
              "L2-F10-03",
              "L2-F11-01",
              "L2-F11-02",
              "L2-F11-03",
              "L2-F11",
            ].includes(selection.task)
          ? "L2-F11-01"
          : selection.task === "L2-F10-02"
            ? "L2-F10-03"
            : selection.task === "L2-F10-01"
              ? "L2-F10-02"
              : "L2-F10-01",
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
if (isOwnerExport) env.LEARN_OWNER_EXPORT_PROOF_ID = id;
function run(label, args) {
  const c = spawnSync(process.execPath, args, {
    cwd: app,
    env,
    encoding: "utf8",
    timeout: label === "learn-test" ? 600000 : 180000,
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
  if ((selection.task === "L2-F11" || isDocumentQa) && !sourceBound)
    throw Error("SOURCE_NOT_COMMITTED");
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
  if (
    selection.task.startsWith("L2-F10") ||
    selection.task.startsWith("L2-F11")
  ) {
    run("core-build", [
      "--import",
      path.join(app, "scripts/fixture-guard.mjs"),
      "../../packages/prompt-optimizer-adapter/scripts/build.mjs",
      "--verify",
    ]);
    run("core-embed", [
      "../../packages/prompt-optimizer-adapter/scripts/embed.mjs",
      "--verify",
    ]);
    run("candidate-b-build", [
      "--import",
      path.join(app, "scripts/fixture-guard.mjs"),
      "../../packages/prompt-optimizer-adapter/scripts/build-candidate.mjs",
      "--verify",
    ]);
  }
  run("check", ["scripts/run.mjs", "check"]);
  run("test", [
    "scripts/run.mjs",
    "test",
    "--reporter=json",
    "--outputFile=" + path.join(out, "vitest.json"),
  ]);
  const qualityFile = "acceptance/document-qa-cases.v1.json";
  const qualityBytes = readFileSync(qualityFile);
  const quality = JSON.parse(qualityBytes);
  if (
    quality.version !== "document-qa-quality-v1" ||
    quality.cases.length !== 20 ||
    quality.cases.some((c, i) => c.id !== "QA-" + String(i + 1).padStart(2, "0")) ||
    JSON.stringify(
      ["answered", "insufficient", "conflict", "denied"].map((status) =>
        quality.cases.filter((c) => c.expected === status).length,
      ),
    ) !== "[10,4,3,3]"
  )
    throw Error("INVALID_QA_QUALITY_INVENTORY");
  const qualityNames = quality.cases.map((c) => "F0403-CASE " + c.id + " " + c.name);
  const testReportBytes = readFileSync(path.join(out, "vitest.json")),
    tests = JSON.parse(testReportBytes),
    obligations = {
      ...JSON.parse(readFileSync("acceptance/f09-tests.json")),
      ...JSON.parse(readFileSync("acceptance/f10-tests.json")),
      ...JSON.parse(readFileSync("acceptance/f11-tests.json")),
      ...JSON.parse(readFileSync("acceptance/f0401-tests.json")),
      ...JSON.parse(readFileSync("acceptance/f0402-tests.json")),
      ...JSON.parse(readFileSync("acceptance/f0403-tests.json")),
      ...JSON.parse(readFileSync("acceptance/f0801-tool-tests.json")),
    };
  obligations["L2-F04-03"].push(...qualityNames);
  const toolTasks = isEvidence ? ["L2-F04-02"] : selectedSubtasks(selection.task);
  if (toolTasks.some((task) => !obligations[task]?.length))
    throw Error("MISSING_SELECTED_TASK_ASSERTIONS");
  validateReport(tests, suiteFiles, Object.values(obligations).flat());
  receipt.assertions = toolTasks.map((task) => ({
    task,
    result: isEvidence ? "PASS_REGRESSION" : "PASS_CURRENT_CONTROLLED",
    tests: obligations[task],
    verificationId: id,
  }));
  receipt.testCount = tests.numPassedTests;
  run("build", ["scripts/run.mjs", "build"]);
  if (isDocumentQa) {
    run("learn-check", ["../learn/scripts/run.mjs", "check"]);
    run("learn-test", ["../learn/scripts/run.mjs", "test", "--reporter=json", "--outputFile=" + path.join(out, "learn-vitest.json")]);
    const learnReport = JSON.parse(readFileSync(path.join(out, "learn-vitest.json")));
    const learnFiles = collection("F", [
      ...walk(path.resolve(app, "../learn/src")),
      ...walk(path.resolve(app, "../learn/tests")),
    ]);
    const learnAssertions = [
      "F0401-LEARN current authorized learner block returns only owned source metadata and a canonical tool link",
      "F0401-LEARN-REVOKE wrong owner unsigned stale or withdrawn learn content is unavailable",
    ];
    if (isEvidence) learnAssertions.push(...JSON.parse(readFileSync("acceptance/f0501-learn-tests.json")));
    if (isOwnerExport) learnAssertions.push(...JSON.parse(readFileSync("acceptance/f0502-learn-tests.json")));
    if (isEvidencePackage) learnAssertions.push(...JSON.parse(readFileSync("acceptance/f0503-learn-tests.json")));
    validateReport(learnReport, learnFiles, learnAssertions, true, true);
    if (isOwnerExport) {
      const archive = readFileSync(path.resolve(app,"../learn/.artifacts/owner-evidence",id+".zip"));
      if (archive.length > 128000 || archive.readUInt32LE(0) !== 0x04034b50)
        throw Error("INVALID_OWNER_EXPORT_PROOF");
      writeFileSync(path.join(out,"owner-evidence-sample.zip"),archive);
      receipt.ownerExportSampleSha256 = hash(archive);
    }
    receipt.learnTestCount = learnReport.numPassedTests;
    receipt.learnAssertions = learnAssertions;
    run("learn-build", ["../learn/scripts/run.mjs", "build"]);
    run("tool-http", ["scripts/run.mjs", "test:smoke"]);
    run("document-qa-browser", ["scripts/run.mjs", "test:document-qa"]);
    const location = JSON.parse(readFileSync(".artifacts/document-qa-browser-latest.json"));
    const proof = JSON.parse(readFileSync(location.receipt));
    if (proof.result !== "PASS_F0401_DOCUMENT_QA_BROWSER" || proof.verificationId !== id ||
        proof.checks.length !== 4 || proof.externalRequests || proof.modelCalls || proof.realCloudCalls ||
        proof.pageErrors.length) throw Error("MISSING_CURRENT_DOCUMENT_QA_BROWSER_PROOF");
    writeFileSync(path.join(out, "document-qa-browser.json"), JSON.stringify(proof, null, 2) + "\n");
    writeFileSync(path.join(out, "document-qa-browser-artifacts.json"), JSON.stringify(location, null, 2) + "\n");
    if (isQaExecution || isEvidence) {
      run("document-qa-execution", ["scripts/run.mjs", "test:document-qa-execution"]);
      const executionLocation = JSON.parse(readFileSync(".artifacts/document-qa-execution-latest.json"));
      const workerProof = JSON.parse(readFileSync(executionLocation.receipt));
      if (workerProof.result !== "PASS_F0402_DOCUMENT_QA_WORKER" || workerProof.verificationId !== id ||
          workerProof.checks.length !== 5 || workerProof.fixtureCalls !== 2 || workerProof.externalRequests ||
          workerProof.modelCalls || workerProof.realCloudCalls || workerProof.pageErrors.length)
        throw Error("MISSING_CURRENT_DOCUMENT_QA_EXECUTION_PROOF");
      if (isEvidence && workerProof.artifactRouteChecks !== 3)
        throw Error("MISSING_CURRENT_EVIDENCE_ROUTE_PROOF");
      if (isOwnerExport && workerProof.ownerExportRoute !== "AUTH_REQUIRED")
        throw Error("MISSING_CURRENT_OWNER_EXPORT_ROUTE_PROOF");
      writeFileSync(path.join(out, "document-qa-execution.json"), JSON.stringify(workerProof, null, 2) + "\n");
      writeFileSync(path.join(out, "document-qa-execution-artifacts.json"), JSON.stringify(executionLocation, null, 2) + "\n");
      receipt.fixtureProviderCalls = workerProof.fixtureCalls;
    }
    writeFileSync(path.join(out, "tool-http.json"), readFileSync(".artifacts/f0901-http/receipt.json"));
    run("deployment", ["scripts/run.mjs", "check:deployment"]);
    if (digest() !== receipt.sourceDigest) throw Error("SOURCE_CHANGED_DURING_RUN");
    writeFileSync(path.join(out, "source-inputs.json"), JSON.stringify(initial, null, 2) + "\n");
    receipt.result = "PASS_F_CONTROLLED";
    receipt.packageComplete = isQaPackage || isEvidencePackage;
    if (isQaPackage) {
      const cases = quality.cases.map((c,i) => ({
        id:c.id, expected:c.expected, assertion:qualityNames[i], result:"PASS_FIXTURE",
      }));
      writeFileSync(path.join(out,"document-qa-quality.json"),JSON.stringify({
        stage:"F", mode:"fixture", sha:receipt.sha, verificationId:id,
        dataset:{file:qualityFile,version:quality.version,sha256:hash(qualityBytes)},
        cases, realQuality:"NOT_RUN", realModelCalls:0,
      },null,2)+"\n");
      receipt.qualityCaseCount = cases.length;
    }
    receipt.gate = "NOT_RUN";
    receipt.realCloudCalls = 0;
    receipt.modelCalls = 0;
    receipt.notRun = [...(!isQaExecution ? ["F04-02_EXECUTION"] : []), ...(!isQaPackage ? ["F04-03_QUALITY_BUDGET_ACCEPTANCE"] : ["REAL_QUALITY_20X3"]), "REAL_CLOUD", "I", "P", "RELEASE"];
    if (isEvidence) receipt.notRun = [...(isOwnerExport ? [] : ["F05-02_EXPORT"]),...(isEvidencePackage ? [] : ["F05-03_LIFECYCLE_PACKAGE"]),"F06_LIVE_RETEST_TRANSFER","REAL_CLOUD","I","P","RELEASE"];
    save();
    console.log(JSON.stringify({
      result: receipt.result, task: receipt.task,
      receipt: path.relative(app, path.join(out, "receipt.json")),
      toolTests: receipt.testCount, learnTests: receipt.learnTestCount, next: receipt.nextTask,
    }));
    process.exit(0);
  }

  if (
    selection.task.startsWith("L2-F10") ||
    selection.task.startsWith("L2-F11")
  ) {
    // No www/shared business changes in this slice: check affected tool consumers,
    // frozen core reproduction/loading and static Node image configuration only.
    run("core-load", [
      "--import",
      path.join(app, "scripts/fixture-guard.mjs"),
      "../../packages/prompt-optimizer-adapter/scripts/smoke.mjs",
    ]);
    if (
      [
        "L2-F10",
        "L2-F10-02",
        "L2-F10-03",
        "L2-F11-01",
        "L2-F11-02",
        "L2-F11-03",
        "L2-F11",
      ].includes(selection.task)
    ) {
      run("prompt-http-worker", ["scripts/run.mjs", "test:prompt"]);
      const proof = JSON.parse(
        readFileSync(".artifacts/f1002-process/receipt.json"),
      );
      if (
        proof.result !== "PASS_F1002_FIXED_CORE_HTTP_WORKER" ||
        proof.verificationId !== id ||
        proof.realCloudCalls ||
        proof.realModelCalls ||
        proof.actualLoopbackHttpRequests !== 5 ||
        proof.worker.attempts !== 4 ||
        proof.worker.successes !== 2 ||
        proof.coreInClient
      )
        throw Error("MISSING_F1002_CURRENT_BUILT_WORKER_PROOF");
      writeFileSync(
        path.join(out, "prompt-http-worker.json"),
        JSON.stringify(proof, null, 2) + "\n",
      );
    }
    if (
      [
        "L2-F10",
        "L2-F10-03",
        "L2-F11-01",
        "L2-F11-02",
        "L2-F11-03",
        "L2-F11",
      ].includes(selection.task)
    ) {
      run("upgrade-restart-rollback", ["scripts/run.mjs", "test:upgrade"]);
      const location = JSON.parse(
        readFileSync(".artifacts/f1003-process/latest.json"),
      );
      const proof = JSON.parse(readFileSync(location.receipt));
      if (
        proof.result !== "PASS_F1003_PERSISTENT_UPGRADE_ROLLBACK" ||
        proof.verificationId !== id ||
        proof.realCloudCalls ||
        proof.realModelCalls ||
        proof.phases.length !== 7 ||
        proof.phases.filter((x) => x.signal === "SIGKILL").length !== 2 ||
        proof.actualLoopbackModelRequests !== 7 ||
        proof.coreInClient
      )
        throw Error("MISSING_CURRENT_F1003_UPGRADE_PROOF");
      writeFileSync(
        path.join(out, "upgrade-process.json"),
        JSON.stringify(proof, null, 2) + "\n",
      );
      writeFileSync(
        path.join(out, "upgrade-artifacts.json"),
        JSON.stringify(location, null, 2) + "\n",
      );
    }
    if (selection.task.startsWith("L2-F11")) {
      run("workshop-browser", ["scripts/run.mjs", "test:workshop"]);
      const location = JSON.parse(
        readFileSync(".artifacts/workshop-latest.json"),
      );
      const proof = JSON.parse(readFileSync(location.receipt));
      if (
        proof.result !== "PASS_F1101_BROWSER_WORKSHOP" ||
        proof.verificationId !== id ||
        proof.realCloudCalls ||
        proof.realModelCalls ||
        proof.externalRequests ||
        proof.pageErrors.length ||
        proof.actualLoopbackModelRequests !== 5 ||
        proof.checks.length !== 6
      )
        throw Error("MISSING_CURRENT_WORKSHOP_BROWSER_PROOF");
      writeFileSync(
        path.join(out, "workshop-browser.json"),
        JSON.stringify(proof, null, 2) + "\n",
      );
      writeFileSync(
        path.join(out, "workshop-artifacts.json"),
        JSON.stringify(location, null, 2) + "\n",
      );
    }
    if (["L2-F11-02", "L2-F11-03", "L2-F11"].includes(selection.task)) {
      run("comparison-process", ["scripts/run.mjs", "test:comparison-process"]);
      run("comparison-browser", ["scripts/run.mjs", "test:comparison-browser"]);
      for (const [label, file] of [
        ["comparison-process", ".artifacts/comparison-process-latest.json"],
        ["comparison-browser", ".artifacts/comparison-browser-latest.json"],
      ]) {
        const location = JSON.parse(readFileSync(file)),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.verificationId !== id ||
          proof.realCloudCalls ||
          proof.realModelCalls ||
          (label === "comparison-process"
            ? proof.result !== "PASS_F1102_BUSINESS_PROCESS_RESTART" ||
              proof.actualLoopbackModelRequests !== 3 ||
              proof.phases.length !== 3 ||
              proof.phases.filter((x) => x.signal === "SIGKILL").length !== 1
            : proof.result !== "PASS_F1102_COMPARISON_BROWSER" ||
              proof.actualLoopbackModelRequests !== 9 ||
              proof.checks.length !== 6 ||
              proof.externalRequests ||
              proof.pageErrors.length ||
              proof.coreInClient)
        )
          throw Error("MISSING_CURRENT_" + label.toUpperCase() + "_PROOF");
        writeFileSync(
          path.join(out, label + ".json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(out, label + "-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
    }
    if (["L2-F11", "L2-F11-03"].includes(selection.task)) {
      for (const [label, command, file, expected, calls] of [
        [
          "quality-dataset",
          "test:quality",
          ".artifacts/quality-check.json",
          "PASS_F1103_QUALITY_DATASET_STRUCTURE_ONLY",
          0,
        ],
        [
          "assets-process",
          "test:assets-process",
          ".artifacts/assets-process-latest.json",
          "PASS_F1103_ASSET_UPGRADE_RESTART_ROLLBACK",
          8,
        ],
        [
          "assets-browser",
          "test:assets-browser",
          ".artifacts/assets-browser-latest.json",
          "PASS_F1103_ASSET_HISTORY_BROWSER",
          2,
        ],
      ]) {
        run(label, ["scripts/run.mjs", command]);
        const location = JSON.parse(readFileSync(file)),
          proof = location.receipt
            ? JSON.parse(readFileSync(location.receipt))
            : location;
        if (
          proof.result !== expected ||
          proof.verificationId !== id ||
          proof.realCloudCalls ||
          proof.realModelCalls ||
          (proof.actualLoopbackModelRequests ?? 0) !== calls ||
          proof.externalRequests ||
          proof.pageErrors?.length ||
          (label === "assets-process" &&
            (proof.phases.length !== 5 ||
              proof.phases.filter((x) => x.signal === "SIGKILL").length !==
                1)) ||
          (label === "assets-browser" && proof.checks.length !== 7)
        )
          throw Error("MISSING_CURRENT_" + label.toUpperCase());
        writeFileSync(
          path.join(out, label + ".json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        if (location.receipt)
          writeFileSync(
            path.join(out, label + "-artifacts.json"),
            JSON.stringify(location, null, 2) + "\n",
          );
      }
    }
    run("deployment", ["scripts/run.mjs", "check:deployment"]);
    if (digest() !== receipt.sourceDigest)
      throw Error("SOURCE_CHANGED_DURING_RUN");
    receipt.coreBuild = JSON.parse(
      readFileSync(
        path.resolve(
          app,
          "../../packages/prompt-optimizer-adapter/.artifacts/build-receipt.json",
        ),
      ),
    );
    if (
      receipt.coreBuild.result !== "PASS_FIXED_BUILD_REPRODUCED" ||
      receipt.coreBuild.networkCalls ||
      receipt.coreBuild.realCloudCalls
    )
      throw Error("MISSING_FIXED_CORE_BUILD_PROOF");
    receipt.packageComplete = ["L2-F10", "L2-F11"].includes(selection.task);
    receipt.result =
      selection.task === "L2-F11"
        ? "PASS_F_CONTROLLED"
        : selection.task === "L2-F11-03"
          ? "PASS_F1103_CONTROLLED"
          : selection.task === "L2-F11-02"
            ? "PASS_F1102_CONTROLLED"
            : selection.task === "L2-F11-01"
              ? "PASS_F1101_CONTROLLED"
              : [
                    "L2-F10",
                    "L2-F10-03",
                    "L2-F11-01",
                    "L2-F11-02",
                    "L2-F11-03",
                    "L2-F11",
                  ].includes(selection.task)
                ? selection.task === "L2-F10"
                  ? "PASS_F_CONTROLLED"
                  : "PASS_F1003_CONTROLLED"
                : selection.task === "L2-F10-02"
                  ? "PASS_F1002_CONTROLLED"
                  : "PASS_F1001_CONTROLLED";
    receipt.notRun = ["L2-F11", "L2-F11-03"].includes(selection.task)
      ? [
          "real provider/tokenizer/usage/pricing/cancellation/quality/PG/SSO/image/CI/deployment rollback",
          "F05/F08 actual course and mentor integration",
          "performance/teaching/release; all L2 Gates",
        ]
      : selection.task === "L2-F11-02"
        ? [
            "F11-03 actual prompt assets/reopen/history/quality datasets; full F11 package",
            "real provider/tokenizer/usage/pricing/cancellation/quality/PG/SSO/image/CI/deployment rollback",
            "performance/teaching/release; all L2 Gates",
          ]
        : selection.task === "L2-F11-01"
          ? [
              "F11-02 business A/B and F11-03 actual assets/history/quality set",
              "real model tokenizer/quality/PG/SSO/provider/image/CI/deployment rollback",
              "performance/teaching/release; all L2 Gates",
            ]
          : [
              ...(selection.task === "L2-F10-01"
                ? [
                    "F10-02 request-level bridge, cancellation and actual transport accounting",
                  ]
                : []),
              ...([
                "L2-F10",
                "L2-F10-03",
                "L2-F11-01",
                "L2-F11-02",
                "L2-F11-03",
                "L2-F11",
              ].includes(selection.task)
                ? []
                : ["F10-03 upgrade/rollback and in-flight version routing"]),
              "F11 UI/A-B/asset business",
              "learn Node22 runtime (unchanged inputs only)",
              "clean standalone tool installation; native PG/SSO/cloud/provider/image/CI/quality/performance/teaching/release",
            ];
    writeFileSync(
      path.join(out, "source-inputs.json"),
      JSON.stringify(initial, null, 2) + "\n",
    );
    for (const name of [
      "source-receipt.json",
      "build-receipt.json",
      "install-receipt.json",
    ])
      writeFileSync(
        path.join(out, name),
        readFileSync(
          path.resolve(
            app,
            "../../packages/prompt-optimizer-adapter/.artifacts",
            name,
          ),
        ),
      );
    if (
      [
        "L2-F10",
        "L2-F10-03",
        "L2-F11-01",
        "L2-F11-02",
        "L2-F11-03",
        "L2-F11",
      ].includes(selection.task)
    ) {
      const handoff = JSON.parse(
        readFileSync(
          ["L2-F11", "L2-F11-03"].includes(selection.task)
            ? "acceptance/f1103-handoff.json"
            : selection.task === "L2-F11-02"
              ? "acceptance/f1102-handoff.json"
              : selection.task === "L2-F11-01"
                ? "acceptance/f11-handoff.json"
                : "acceptance/f10-handoff.json",
        ),
      );
      if (
        handoff.gate !== "NOT_RUN" ||
        handoff.items.some((x) => x.status !== "NOT_RUN")
      )
        throw Error("INVALID_F10_HANDOFF");
      writeFileSync(
        path.join(out, "handoff.json"),
        JSON.stringify(handoff, null, 2) + "\n",
      );
      writeFileSync(
        path.join(out, "candidate-b-receipt.json"),
        readFileSync(
          path.resolve(
            app,
            "../../packages/prompt-optimizer-adapter/.artifacts/candidate-b-receipt.json",
          ),
        ),
      );
      if (receipt.packageComplete && sourceBound) {
        const candidate = {
          version: 1,
          scope:
            selection.task === "L2-F11"
              ? "F11_PROMPT_WORKSHOP_ONLY"
              : "F10_ENGINE_ADAPTER_PACKAGE_ONLY",
          result:
            selection.task === "L2-F11"
              ? "FROZEN_F11_CONTROLLED_CANDIDATE_ONLY"
              : "FROZEN_F10_CONTROLLED_CANDIDATE_ONLY",
          sha: receipt.sha,
          sourceDigest: receipt.sourceDigest,
          verificationId: id,
          inputs: initial,
          assertions: receipt.assertions,
          rootLockDigest: receipt.rootLockDigest,
          appLockDigest: receipt.appLockDigest,
          pending: handoff.items,
          gate: "NOT_RUN",
        };
        writeFileSync(
          path.join(
            out,
            selection.task === "L2-F11"
              ? "f11-candidate.json"
              : "f10-candidate.json",
          ),
          JSON.stringify(candidate, null, 2) + "\n",
        );
        receipt.candidateSha256 = hash(
          readFileSync(
            path.join(
              out,
              selection.task === "L2-F11"
                ? "f11-candidate.json"
                : "f10-candidate.json",
            ),
          ),
        );
      }
      save();
    }
    save();
    console.log(
      JSON.stringify({
        result: receipt.result,
        receipt: path.relative(app, path.join(out, "receipt.json")),
        tests: receipt.testCount,
        realCloudCalls: 0,
        next: receipt.nextTask,
      }),
    );
    process.exit(0);
  }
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
  receipt.testInventory = {
    executed: receipt.testCount,
    registered: Object.values(obligations).flat().length,
    byTask: Object.entries(obligations).map(([task, names]) => ({
      task,
      count: names.length,
      scope: toolTasks.includes(task) ? "selected" : "regression",
    })),
  };
  receipt.toolReportSha256 = hash(testReportBytes);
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
      next: receipt.nextTask,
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
