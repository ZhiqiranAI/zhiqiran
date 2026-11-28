import { spawnSync, execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  selectSuite,
  requireMode,
  validateTestReport,
  digest,
} from "./stage-policy.mjs";
import { firstBatchInputs, firstBatchPredecessors, firstBatchRepair, freezeFirstBatch } from "./first-batch-freeze.mjs";
import courseCoverage from "../acceptance/first-batch-courses.json" with { type: "json" };
import { validateProduction } from "./production-policy.mjs";
import { groups } from "./online-stage-groups.mjs";
import { authorization } from "./online-stage-evidence.mjs";
import { readRealAdmission } from "./real-admission.mjs";
import { isL2I01, loadI01Inputs, validateI01Runtime } from "./i01-policy.mjs";
import { verifyI01Development } from "./i01-development.mjs";
import { captureEvidence, freeze } from "./l1-closure.mjs";
import { validateDeployment } from "./deployment-check.mjs";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
const stage = process.argv[2];
const args = process.argv.slice(3).filter((x) => x !== "--");
const options = {};
let output;
try {
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--validate-only" || key === "--development") {
      if (options[key]) throw new Error("UNKNOWN_OR_MISSING_ARGUMENT");
      options[key] = true;
      continue;
    }
    if (
      !["--task", "--phase", "--admission"].includes(key) ||
      !args[i + 1] ||
      options[key]
    )
      throw new Error("UNKNOWN_OR_MISSING_ARGUMENT");
    options[key] = args[++i];
  }
  if (!["F", "I", "P", "RELEASE"].includes(stage))
    throw new Error("UNKNOWN_STAGE");
  const task =
    stage === "RELEASE" ? `${options["--phase"]}-RELEASE` : options["--task"];
  if (stage === "RELEASE" ? !!options["--task"] : !!options["--phase"])
    throw new Error("MIXED_TASK_SELECTOR");
  const transitionTasks = ["L2-F03-03", "L2-F03"];
  const isTransition = transitionTasks.includes(task);
  const isFirstBatchClosure = ["L2-F08-03", "L2-F08"].includes(task);
  const hostedFirstBatch = task === "L2-F08" && process.env.GITHUB_ACTIONS === "true";
  const isFirstBatchEndToEnd = task === "L2-F08-02" || isFirstBatchClosure;
  const isFirstBatch = task === "L2-F08-01" || isFirstBatchEndToEnd;
  const isAdpContent = ["L2-F07", "L2-F07-01", "L2-F07-02", "L2-F07-03"].includes(task);
  const isAdpWorkflow = task === "L2-F07" || task === "L2-F07-03";
  const isQuestionCorrection = task === "L2-F15-02";
  const isRemediationPackage = task === "L2-F15";
  const isCertificationOperations = task === "L2-F15-03" || isRemediationPackage;
  const isRemediation = task === "L2-F15-01" || isQuestionCorrection || isCertificationOperations;
  const isMockDelivery = task === "L2-F14-02";
  const isMockPackage = task === "L2-F14";
  const isMockReport = task === "L2-F14-03" || isMockPackage;
  const isMockTask = task === "L2-F14-01" || isMockDelivery || isMockReport;
  const isPracticePackage = task === "L2-F13";
  const isPracticeReport = task === "L2-F13-02";
  const isPracticeSession = task === "L2-F13-01" || isPracticeReport || isPracticePackage;
  const isCertificationPackage = task === "L2-F12";
  const isQuestionBank = task === "L2-F12-02";
  const isCertification = task === "L2-F12-01" || isQuestionBank || isCertificationPackage;
  const isRetestSchedule = task === "L2-F06-02";
  const isRetestDelivery = ["L2-F06-03", "L2-F06"].includes(task);
  const isRetestTask = task === "L2-F06-01" || isRetestSchedule || isRetestDelivery;
  if (
    !(
      stage === "RELEASE"
        ? /^L[123]-RELEASE$/
        : new RegExp(`^L[123]-${stage}\\d{2}(?:-0[123])?$`)
    ).test(task ?? "")
  )
    throw new Error("UNKNOWN_TASK");
  if (task?.startsWith("L1-")) throw Error("L1_RETIRED: use the original candidate to replay historical evidence");
  const development = options["--development"] === true;
  if (development && (stage !== "I" || task !== "L2-I01"))
    throw new Error("I01_DEVELOPMENT_TASK_REQUIRED");
  requireMode(development ? "F" : stage, process.env, task);
  const sha = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const dirty = !!execFileSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).trim();
  const prebuild = options["--validate-only"] === true;
  if (development) {
    const result = verifyI01Development(options["--admission"], { sha, dirty }, prebuild);
    console.log(JSON.stringify(result));
    process.exit(0);
  }
  const i01 = stage === "I" && isL2I01(task);
  let realAdmission, i01Inputs, admissionDigest;
  if (stage !== "F") {
    if (groups[task] && options["--admission"]) admissionDigest = digest(readFileSync(options["--admission"]));
    realAdmission = readRealAdmission(stage, task, options["--admission"], prebuild, { sha, dirty });
    if (groups[task]) authorization(realAdmission.receipt, realAdmission.root, prebuild ? Date.now() : undefined);
    if (i01) i01Inputs = loadI01Inputs(realAdmission.receipt, realAdmission.root, prebuild);
  } else if (options["--admission"] || prebuild || options["--phase"]) {
    throw new Error("F_DISALLOWS_REAL_ADMISSION");
  }
  const suite = selectSuite(stage, task);
  const closureInputs = isFirstBatchClosure ? firstBatchInputs(sha) : undefined;
  let closurePredecessors;
  const closureProofs = {};

  const retestPredecessors = isRetestTask
    ? [
        ["L2-F03", "learn/L2-F03-03", "24703a840dbecdcfd3489c275b615fe0608b7d7c8028ff6b0431a7a9fb061128"],
        ["L2-F05-03", "tool/L2-F05-03", "9f23d46327da2c9e33a151b1b4addd9552fd4bad228f7069987d4a4a6b6152a2"],
        ...(isRetestSchedule || isRetestDelivery
          ? [["L2-F06-01", "learn/L2-F06-01", "3c6c40fb55a38e7890babf0f63ab1447f2bacbeff03a6a5472239427ed8f65ba"]]
          : []),
        ...(isRetestDelivery
          ? [["L2-F06-02", "learn/L2-F06-02", "f4526d6eedddb1576a3a469d454b21b6768ebc6cdbdb84971ad4b4495a720807"]]
          : []),
      ].map(([id, directory, expected]) => {
        const bytes = readFileSync(path.resolve(app, "../../docs/execution", directory, "attempt-01/receipt.json"));
        const prior = JSON.parse(bytes);
        if (
          digest(bytes) !== expected || prior.task !== id || !prior.sourceBound ||
          prior.result !== "PASS_F_CONTROLLED" || prior.packageComplete !== !id.startsWith("L2-F06-") ||
          spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha]).status !== 0
        ) throw Error("FIRST_RETEST_PREDECESSOR_NOT_ACCEPTED");
        return { task: id, sha: prior.sha, sha256: expected };
      })
    : undefined;
  let certificationPredecessor;
  if (isCertification) {
    const bytes = readFileSync(path.resolve(app, isCertificationPackage
      ? "../../docs/execution/learn/L2-F12-02/attempt-01/receipt.json"
      : isQuestionBank
      ? "../../docs/execution/learn/L2-F12-01/attempt-01/receipt.json"
      : "../../docs/execution/learn/L2-F01-03/attempt-01/full-f01/receipt.json"));
    const prior = JSON.parse(bytes);
    const sha256 = digest(bytes);
    if (sha256 !== (isCertificationPackage
        ? "05e749d7282c238052e8c4b8d55cedee9563959571937737ba13f6bd878fce66"
        : isQuestionBank
        ? "3ee1f3849af8da395377e02ff454f714ae9c3bda3903365a5ca240b029563ea9"
        : "9344e76450187df89ecc9e5904b7e171f23cfc0b717734f1e28c9119e8e7e92c") ||
        prior.task !== (isCertificationPackage ? "L2-F12-02" : isQuestionBank ? "L2-F12-01" : "L2-F01") ||
        !prior.sourceBound || prior.packageComplete !== !(isQuestionBank || isCertificationPackage) ||
        prior.result !== "PASS_F_CONTROLLED" ||
        spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha]).status !== 0)
      throw Error("CERTIFICATION_PREDECESSOR_NOT_ACCEPTED");
    certificationPredecessor = { task: prior.task, sha: prior.sha, sha256 };
  }
  const practicePredecessors = isPracticeSession ? [
    ["L2-F12", "docs/execution/learn/L2-F12-03/attempt-01/receipt.json", "94a0897337c92cef9408ce408ffbc5ebd7c0f2aaa1325da5ac2de4ef772e90aa"],
    ["L2-F02", "docs/execution/learn/L2-F02-03/attempt-01/full-f02/receipt.json", "5167275971dfce99aaf72dcb7acb7e94f8add02b1482b47aa3aa5a4083f1f287"],
    ...(isPracticeReport || isPracticePackage ? [["L2-F13-01", "docs/execution/learn/L2-F13-01/attempt-01/receipt.json", "6b34507831486c21944dcddaaa32bbfe448373be36b6bb7488f308ffd0549680"]] : []),
    ...(isPracticePackage ? [["L2-F13-02", "docs/execution/learn/L2-F13-02/attempt-01/receipt.json", "6cf04fe7c40dffbb1ee0e19890dda52d4a52bdf22ccd7b16c966b50551bbf370"]] : []),
  ].map(([id, file, expected]) => {
    const bytes = readFileSync(path.resolve(app, "../..", file));
    const prior = JSON.parse(bytes);
    if (digest(bytes) !== expected || prior.task !== id || !prior.sourceBound || prior.packageComplete !== !id.startsWith("L2-F13-") ||
        prior.result !== "PASS_F_CONTROLLED" ||
        spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha]).status !== 0)
      throw Error("PRACTICE_PREDECESSOR_NOT_ACCEPTED");
    return { task: id, sha: prior.sha, sha256: expected };
  }) : undefined;
  let mockPredecessor;
  if (isMockTask) {
    const [file, priorTask, expectedHash] = isMockReport
      ? ["L2-F14-02", "L2-F14-02", "857bbc2a24421240bd629eacb389e06de4abeeb28c4c187efb72535c96681de4"]
      : isMockDelivery
      ? ["L2-F14-01", "L2-F14-01", "57c358c4fc1149a514c83570381a6202cc524528c2c38cc701f5482e9e6c62bb"]
      : ["L2-F13-03", "L2-F13", "c610aa9bde7465b422e66745d2cece110267e0b8ec88d6367bb132c3c6b81e4f"];
    const bytes = readFileSync(path.resolve(app, `../../docs/execution/learn/${file}/attempt-01/receipt.json`));
    const prior = JSON.parse(bytes);
    const sha256 = digest(bytes);
    if (sha256 !== expectedHash ||
        prior.task !== priorTask || !prior.sourceBound || prior.packageComplete !== (priorTask === "L2-F13") ||
        prior.result !== "PASS_F_CONTROLLED" ||
        spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha]).status !== 0)
      throw Error("MOCK_PREDECESSOR_NOT_ACCEPTED");
    mockPredecessor = { task: prior.task, sha: prior.sha, sha256 };
  }
  const remediationPredecessors = isRemediation ? [
    ["L2-F03", "L2-F03-03", "24703a840dbecdcfd3489c275b615fe0608b7d7c8028ff6b0431a7a9fb061128"],
    ["L2-F06", "L2-F06-03", "6caed59f7ab65005de3d292b92ca5fcec7163bf84cbf13f09d48186ff0ce350a"],
    ["L2-F14", "L2-F14-03", "e317e90c252e91a0f60b25a76235295e638ead2fc2b072f0611dfca27faa36c1"],
    ...(isQuestionCorrection || isCertificationOperations ? [
      ["L2-F15-01", "L2-F15-01", "f6de3b3c1d90e24341021393f53cf1134cdd4843da8aea858f19d7a9d540535d"],
    ] : []),
    ...(isCertificationOperations ? [
      ["L2-F15-02", "L2-F15-02", "dc2d3e207f200b345f8207f261183ff21c0ab82133be6fff24a0d97f10b6074a"],
    ] : []),
  ].map(([task, pathPart, sha256]) => {
    const bytes = readFileSync(path.resolve(app, `../../docs/execution/learn/${pathPart}/attempt-01/receipt.json`));
    const prior = JSON.parse(bytes);
    if (digest(bytes) !== sha256 || prior.task !== task || prior.result !== "PASS_F_CONTROLLED" ||
        !prior.sourceBound || prior.packageComplete !== !["L2-F15-01", "L2-F15-02"].includes(task) ||
        spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha]).status !== 0)
      throw Error("REMEDIATION_PREDECESSOR_NOT_ACCEPTED");
    return { task, sha: prior.sha, sha256 };
  }) : undefined;
  let l2Prerequisite;
  if (
    [
      "L2-F01-01",
      "L2-F01-02",
      "L2-F01-03",
      "L2-F01",
      "L2-F02-01",
      "L2-F02-02",
      ...transitionTasks,
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task)
  ) {
    const file = path.resolve(
        app,
        "../../docs/execution/learn/L1-G-F/attempt-02/gate.json",
      ),
      bytes = readFileSync(file),
      gate = JSON.parse(bytes);
    if (
      stage !== "F" ||
      digest(bytes) !==
        "1ebc7cd04f73dc8293785de2326159d883605b940ec992c0d2866438bf2183f0" ||
      gate.sha !== "039cd7331af6616e2c1eb9e3745164743489be14" ||
      gate.result !== "PASS" ||
      gate.admission !== "READY" ||
      spawnSync("git", ["merge-base", "--is-ancestor", gate.sha, sha])
        .status !== 0
    )
      throw Error("L2_SELF_PREDECESSOR_NOT_ACCEPTED");
    l2Prerequisite = {
      task: "L1-G-F",
      sha: gate.sha,
      result: gate.result,
      admission: gate.admission,
      sha256: digest(bytes),
    };
  }

  let entitlementPredecessor;
  if (
    [
      "L2-F01-02",
      "L2-F01-03",
      "L2-F01",
      "L2-F02-01",
      "L2-F02-02",
      ...transitionTasks,
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task)
  ) {
    const bytes = readFileSync(
        path.resolve(
          app,
          "../../docs/execution/learn/L2-F01-01/attempt-01/receipt.json",
        ),
      ),
      prior = JSON.parse(bytes);
    if (
      digest(bytes) !==
        "3b822df2c72e869d5472055b079575111ed1f289f805609815b6abde2f03db02" ||
      prior.sha !== "1a13d191609eabba59e5bccd9c542d6678a8a883" ||
      !prior.sourceBound ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== false ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_ENTITLEMENT_PREDECESSOR");
    entitlementPredecessor = {
      task: "L2-F01-01",
      sha: prior.sha,
      sha256: digest(bytes),
      verificationId: prior.verificationId,
    };
  }
  let mediaPredecessor;
  if (
    [
      "L2-F01-03",
      "L2-F01",
      "L2-F02-01",
      "L2-F02-02",
      ...transitionTasks,
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task)
  ) {
    const bytes = readFileSync(
        path.resolve(
          app,
          "../../docs/execution/learn/L2-F01-02/attempt-01/receipt.json",
        ),
      ),
      prior = JSON.parse(bytes);
    if (
      digest(bytes) !==
        "ecaedd493a81f7190c6d74310454af9b7f48c507de8d749b4161fe6196a986a2" ||
      prior.sha !== "b79ce55761b891ebb34b8124c5ad36fd06db9f46" ||
      !prior.sourceBound ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== false ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_MEDIA_PREDECESSOR");
    mediaPredecessor = {
      task: "L2-F01-02",
      sha: prior.sha,
      sha256: digest(bytes),
      verificationId: prior.verificationId,
    };
  }
  let goalPredecessor;
  if (
    [
      "L2-F02-01",
      "L2-F02-02",
      ...transitionTasks,
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task)
  ) {
    const folder = path.resolve(
        app,
        "../../docs/execution/learn/L2-F01-03/attempt-01/full-f01",
      ),
      bytes = readFileSync(path.join(folder, "receipt.json")),
      prior = JSON.parse(bytes),
      candidateBytes = readFileSync(path.join(folder, "f01-candidate.json")),
      candidate = JSON.parse(candidateBytes);
    if (
      digest(bytes) !==
        "9344e76450187df89ecc9e5904b7e171f23cfc0b717734f1e28c9119e8e7e92c" ||
      digest(candidateBytes) !==
        "a0d4c4edd61f9c08db0cd78523ef1185b677ffdcaf6b4f5d19584d74cb815cfb" ||
      prior.sha !== "56cbe2d7bc5b086e81a73a9c27df7b57f61d53f0" ||
      !prior.sourceBound ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== true ||
      candidate.sha !== prior.sha ||
      candidate.verificationId !== prior.verificationId ||
      candidate.gate !== "NOT_RUN" ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_FULL_F01_PREDECESSOR");
    goalPredecessor = {
      task: "L2-F01",
      sha: prior.sha,
      sha256: digest(bytes),
      candidateSha256: digest(candidateBytes),
      verificationId: prior.verificationId,
    };
  }
  let continuationPredecessor;
  if (
    [
      ...transitionTasks,
      "L2-F02-02",
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task)
  ) {
    const bytes = readFileSync(
        path.resolve(
          app,
          "../../docs/execution/learn/L2-F02-01/attempt-01/receipt.json",
        ),
      ),
      prior = JSON.parse(bytes);
    if (
      digest(bytes) !==
        "c0b64edf50e6a3490adeabebcd1520bd45111401a84a1883cc11fd5419f4310a" ||
      prior.sha !== "1e6c8d8d3bd4ecb8468d5a7579a87fb4a3df1dc9" ||
      !prior.sourceBound ||
      prior.task !== "L2-F02-01" ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== false ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_F0201_PREDECESSOR");
    continuationPredecessor = {
      task: prior.task,
      sha: prior.sha,
      sha256: digest(bytes),
      verificationId: prior.verificationId,
    };
  }
  let recoveryPredecessor;
  if (
    [
      ...transitionTasks,
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task)
  ) {
    const bytes = readFileSync(
        path.resolve(
          app,
          "../../docs/execution/learn/L2-F02-02/attempt-01/receipt.json",
        ),
      ),
      prior = JSON.parse(bytes);
    if (
      digest(bytes) !==
        "6d54c93efd8d86aa44cc26d87827c63435680ad6c98f15c41c3c0b473a066589" ||
      prior.sha !== "749aac46a6082a6ea02dc6caef29547fa74b3bb8" ||
      !prior.sourceBound ||
      prior.task !== "L2-F02-02" ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== false ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_F0202_PREDECESSOR");
    recoveryPredecessor = {
      task: prior.task,
      sha: prior.sha,
      sha256: digest(bytes),
      verificationId: prior.verificationId,
    };
  }
  let attemptPredecessor;
  if ([...transitionTasks, "L2-F03-01", "L2-F03-02"].includes(task)) {
    const folder = path.resolve(
        app,
        "../../docs/execution/learn/L2-F02-03/attempt-01/full-f02",
      ),
      bytes = readFileSync(path.join(folder, "receipt.json")),
      prior = JSON.parse(bytes),
      candidateBytes = readFileSync(path.join(folder, "f02-candidate.json")),
      candidate = JSON.parse(candidateBytes);
    if (
      digest(bytes) !==
        "5167275971dfce99aaf72dcb7acb7e94f8add02b1482b47aa3aa5a4083f1f287" ||
      digest(candidateBytes) !==
        "842d84b11dbebcbc4cb17d019bc8dddf11f936b56865c4c524557d7dba5a2bf4" ||
      prior.sha !== "85ce60e8ee9f71b882386c7904268b7aa28f8b19" ||
      !prior.sourceBound ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== true ||
      candidate.sha !== prior.sha ||
      candidate.verificationId !== prior.verificationId ||
      candidate.gate !== "NOT_RUN" ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_FULL_F02_PREDECESSOR");
    attemptPredecessor = {
      task: "L2-F02",
      sha: prior.sha,
      sha256: digest(bytes),
      candidateSha256: digest(candidateBytes),
      verificationId: prior.verificationId,
    };
  }
  let decisionPredecessor;
  if (isTransition || task === "L2-F03-02") {
    const bytes = readFileSync(
        path.resolve(
          app,
          "../../docs/execution/learn/L2-F03-01/attempt-01/receipt.json",
        ),
      ),
      prior = JSON.parse(bytes);
    if (
      digest(bytes) !==
        "2bf1475520c5188ba3e94bd6f5d32b46cfc87fd1dbbf2c75fd6b83fa4e0bc773" ||
      prior.sha !== "0ddcd956c0a281d703c1de67be9db92b394f3d76" ||
      !prior.sourceBound ||
      prior.result !== "PASS_F_CONTROLLED" ||
      prior.packageComplete !== false ||
      prior.task !== "L2-F03-01" ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_F0301_PREDECESSOR");
    decisionPredecessor = {
      task: prior.task,
      sha: prior.sha,
      sha256: digest(bytes),
      verificationId: prior.verificationId,
    };
  }
  let transitionPredecessor;
  if (isTransition) {
    const bytes = readFileSync(
      "../../docs/execution/learn/L2-F03-02/attempt-01/receipt.json",
    );
    const prior = JSON.parse(bytes);
    const sha256 = digest(bytes);
    if (
      sha256 !==
        "2c949f6cc56188b49365c03d26fe1723989a0de1d3dbad70c45aaa968cd2a06b" ||
      prior.task !== "L2-F03-02" ||
      prior.result !== "PASS_F_CONTROLLED" ||
      !prior.sourceBound ||
      prior.packageComplete !== false ||
      spawnSync("git", ["merge-base", "--is-ancestor", prior.sha, sha])
        .status !== 0
    )
      throw Error("MISSING_SOURCE_BOUND_F0302_PREDECESSOR");
    transitionPredecessor = {
      task: prior.task,
      sha: prior.sha,
      sha256,
      verificationId: prior.verificationId,
    };
  }
  for (const file of suite.files)
    if (!existsSync(path.join(app, file)))
      throw new Error("MISSING_TEST_FILE:" + file);
  if (stage !== "F") {
    if (options["--validate-only"]) {
      console.log(
        JSON.stringify({ result: "ADMISSION_VALIDATED_NOT_RUN", task, stage }),
      );
      process.exit(0);
    }
    if (i01) validateI01Runtime(i01Inputs.target, process.env);
    else if (!groups[task]) validateProduction(process.env);
  }
  output = path.join(
    app,
    ".artifacts/verify",
    task,
    new Date().toISOString().replaceAll(":", "-") + "-" + randomUUID(),
  );
  mkdirSync(output, { recursive: true });
  const receipt = {
    version: 1,
    verificationId: randomUUID(),
    task,
    stage,
    sha,
    dirty,
    result: "FAIL",
    assertions: suite.assertions,
    adapterMode: stage === "F" ? "fixture" : "real",
    node: process.version,
    lockDigest: digest(readFileSync(path.join(app, "../../../pnpm-lock.yaml"))),
    commands: [],
    testCount: 0,
    suiteDigest: digest(JSON.stringify(suite)),
    releaseScope:
      stage === "F"
        ? (suite.releaseScope ?? "L1-learn-foundation")
        : JSON.parse(readFileSync(options["--admission"], "utf8")).releaseScope,
  };
  function sourceFiles(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? sourceFiles(path.join(dir, e.name))
        : [path.join(dir, e.name)],
    );
  }
  const sourceRoots = [
    "src",
    "tests",
    "scripts",
    "db",
    "deploy",
    "acceptance",
    "content",
    "../../packages/core/src/courses",
  ];
  if (suite.publicConsumer) sourceRoots.push("../www/src", "../www/scripts");
  if (isFirstBatch) sourceRoots.push("../tool/src", "../tool/tests", "../tool/scripts", "../tool/db",
    "../../packages/ai-execution/src", "../../packages/tool-contracts/src");
  const sourceDigest = () =>
    digest(
      sourceRoots
        .flatMap((dir) => sourceFiles(path.join(app, dir)))
        .filter(
          (file) => !file.endsWith("routeTree.gen.ts") && !file.endsWith(".md"),
        )
        .sort()
        .map(
          (file) => path.relative(app, file) + ":" + digest(readFileSync(file)),
        )
        .join("\n"),
    );
  receipt.sourceDigest = sourceDigest();
  if (
    [
      "L2-F01-01",
      "L2-F01-02",
      "L2-F01-03",
      "L2-F01",
      "L2-F02-01",
      "L2-F02-02",
      ...transitionTasks,
      "L2-F03-02",
      "L2-F03-01",
      "L2-F02-03",
      "L2-F02",
    ].includes(task) || isRetestTask || isCertification || isPracticeSession || isMockTask || isRemediation || isFirstBatch
  ) {
    receipt.predecessor = l2Prerequisite;
    if (transitionPredecessor)
      receipt.transitionPredecessor = transitionPredecessor;
    if (decisionPredecessor) receipt.decisionPredecessor = decisionPredecessor;
    if (attemptPredecessor) receipt.attemptPredecessor = attemptPredecessor;
    if (entitlementPredecessor)
      receipt.entitlementPredecessor = entitlementPredecessor;
    if (mediaPredecessor) receipt.mediaPredecessor = mediaPredecessor;
    if (goalPredecessor) receipt.goalPredecessor = goalPredecessor;
    if (continuationPredecessor)
      receipt.continuationPredecessor = continuationPredecessor;
    if (recoveryPredecessor) receipt.recoveryPredecessor = recoveryPredecessor;
    receipt.packageComplete = ["L2-F01", "L2-F02", "L2-F03"].includes(task);
    receipt.nextTask = isTransition
      ? "L2-F04-01"
      : task === "L2-F03-02"
        ? "L2-F03-03"
        : task === "L2-F03-01"
          ? "L2-F03-02"
          : task === "L2-F02"
            ? "L2-F03-01"
            : task === "L2-F02-03"
              ? "L2-F02"
              : task === "L2-F02-02"
                ? "L2-F02-03"
                : task === "L2-F02-01"
                  ? "L2-F02-02"
                  : [
                        "L2-F01-03",
                        "L2-F01",
                        "L2-F02-01",
                        "L2-F02-02",
                        ...transitionTasks,
                        "L2-F03-02",
                        "L2-F03-01",
                        "L2-F02-03",
                        "L2-F02",
                      ].includes(task)
                    ? "L2-F02-01"
                    : task === "L2-F01-02"
                      ? "L2-F01-03"
                      : "L2-F01-02";
    if (isRetestTask) {
      receipt.predecessors = retestPredecessors;
      receipt.packageComplete = task === "L2-F06";
      receipt.nextTask = isRetestDelivery
        ? "L2-F12-01"
        : isRetestSchedule ? "L2-F06-03" : "L2-F06-02";
    }
    if (isCertification) {
      receipt.predecessors = [certificationPredecessor];
      receipt.packageComplete = isCertificationPackage;
      receipt.nextTask = isCertificationPackage ? "L2-F13-01" : isQuestionBank ? "L2-F12-03" : "L2-F12-02";
      receipt.certificationDigest = JSON.parse(readFileSync("acceptance/l21201-certification.json", "utf8")).specDigest;
    }
    if (isPracticeSession) {
      receipt.predecessors = practicePredecessors;
      receipt.packageComplete = isPracticePackage;
      receipt.nextTask = isPracticePackage ? "L2-F14-01" : isPracticeReport ? "L2-F13-03" : "L2-F13-02";
    }
    if (isMockTask) {
      receipt.predecessors = [mockPredecessor];
      receipt.packageComplete = isMockPackage;
      receipt.nextTask = isMockPackage ? "L2-F15-01" : isMockReport ? "L2-F14" : isMockDelivery ? "L2-F14-03" : "L2-F14-02";
    }
    if (isFirstBatch) {
      receipt.packageComplete = false;
      receipt.nextTask = isFirstBatchClosure ? "L2-G-F" : isFirstBatchEndToEnd ? "L2-F08-03" : "L2-F08-02";
      const scope = path.resolve(app, "../../docs/release/first-batch.md");
      const committedScope = execFileSync("git", ["show", sha + ":zhiqiranxyz/docs/release/first-batch.md"]);
      receipt.releaseScopeDigest = digest(readFileSync(scope));
      if (receipt.releaseScopeDigest !== digest(committedScope)) throw Error("FIRST_BATCH_SCOPE_NOT_COMMITTED");
      if (isFirstBatchClosure) {
        closurePredecessors = firstBatchPredecessors(sha);
        receipt.predecessors = closurePredecessors.map(({ row, sha }) => ({ ...row, sha }));
        receipt.repair = firstBatchRepair(sha);
      }
    }
    if (isRemediation) {
      receipt.predecessors = remediationPredecessors;
      receipt.packageComplete = isRemediationPackage;
      receipt.nextTask = isRemediationPackage ? "L2-F07-01" : isCertificationOperations ? "L2-F15"
        : isQuestionCorrection ? "L2-F15-03" : "L2-F15-02";
    }
    const gitRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf8",
    }).trim();
    const inputs = [
      ...sourceRoots
        .flatMap((dir) => sourceFiles(path.join(app, dir)))
        .filter(
          (file) => !file.endsWith("routeTree.gen.ts") && !file.endsWith(".md"),
        ),
      ...[
        "package.json",
        "vite.config.ts",
        "vitest.config.ts",
        "tsconfig.json",
        "../../packages/core/package.json",
        ...(isFirstBatch ? ["../tool/package.json","../tool/vite.config.ts","../tool/vitest.config.ts","../tool/tsconfig.json"] : []),
      ].map((f) => path.resolve(app, f)),
    ]
      .sort()
      .map((file) => ({
        file: path.relative(app, file),
        sha256: digest(readFileSync(file)),
      }));
    receipt.sourceBound = inputs.every((x) => {
      try {
        return (
          digest(
            execFileSync(
              "git",
              [
                "show",
                sha + ":" + path.relative(gitRoot, path.resolve(app, x.file)),
              ],
              { stdio: ["ignore", "pipe", "ignore"] },
            ),
          ) === x.sha256
        );
      } catch {
        return false;
      }
    });
    writeFileSync(
      path.join(output, "source-inputs.json"),
      JSON.stringify(inputs, null, 2) + "\n",
    );
  }

  const configFiles = [
    "package.json",
    "vite.config.ts",
    "vitest.config.ts",
    "tsconfig.json",
    "../../packages/core/package.json",
  ];
  if (suite.publicConsumer)
    configFiles.push(
      "../www/package.json",
      "../www/vite.config.ts",
      "../www/vitest.config.ts",
      "../www/tsconfig.json",
    );
  receipt.configDigests = Object.fromEntries(
    configFiles.map((file) => [
      file,
      digest(readFileSync(path.join(app, file))),
    ]),
  );
  receipt.fixtureDigest = digest(
    sourceFiles(path.join(app, "content"))
      .sort()
      .map((file) => digest(readFileSync(file)))
      .join("\n"),
  );
  const save = () =>
    writeFileSync(
      path.join(output, "receipt.json"),
      JSON.stringify(receipt, null, 2) + "\n",
    );
  function run(label, script, extra = [], env = {}) {
    const cmd = [script, ...extra];
    const child = spawnSync(process.execPath, cmd, {
      cwd: app,
      env: { ...process.env, LEARN_VERIFICATION_ID: receipt.verificationId,
        ...(isFirstBatchClosure ? { LEARN_FIRST_BATCH_EVIDENCE: output } : {}),
        ...env,
        ...(isFirstBatch ? { TOOL_ADAPTER_MODE: "fixture", TOOL_VERIFICATION_ID: receipt.verificationId } : {}) },
      encoding: "utf8",
      timeout: hostedFirstBatch && label === "test" ? 1800000 : (suite.timeoutMs ?? 180000),
      maxBuffer: 16 * 1024 * 1024,
    });
    writeFileSync(
      path.join(output, label + ".log"),
      (child.stdout ?? "") + (child.stderr ?? ""),
    );
    process.stdout.write(child.stdout ?? "");
    process.stderr.write(child.stderr ?? "");
    receipt.commands.push({
      label,
      command: ["node", ...cmd],
      exit: child.status,
      signal: child.signal ?? null,
      ...(child.error ? { errorCode: child.error.code ?? "SUBPROCESS_ERROR" } : {}),
    });
    save();
    if (child.error || child.status !== 0)
      throw new Error("COMMAND_FAILED:" + label);
  }
  try {
    if (stage === "F") {
      receipt.deployment = validateDeployment();
      run("check", "scripts/run.mjs", ["check"]);
      run("test", "scripts/run.mjs", [
        "test",
        "--reporter=json",
        ...(hostedFirstBatch ? ["--reporter=default"] : []),
        "--outputFile=" + path.join(output, "vitest.json"),
      ]);
      function files(dir) {
        return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory()
            ? files(path.join(dir, e.name))
            : [path.join(dir, e.name)],
        );
      }
      const collected = ["src", "tests"]
        .flatMap((dir) => files(path.join(app, dir)))
        .map((f) => path.relative(app, f).replaceAll("\\", "/"))
        .filter(
          (f) =>
            /\.test\.tsx?$/.test(f) &&
            !/(?:integration|performance)(?:\/|\.test)/.test(f),
        );
      const testReport = JSON.parse(readFileSync(path.join(output, "vitest.json"), "utf8"));
      receipt.testCount = validateTestReport(
        testReport,
        [...new Set([...suite.files, ...collected])],
      );
      if (
        [
          "L2-F01-01",
          "L2-F01-02",
          "L2-F01-03",
          "L2-F01",
          "L2-F02-01",
          "L2-F02-02",
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        const report = JSON.parse(
            readFileSync(path.join(output, "vitest.json")),
          ),
          required = isTransition
            ? (task === "L2-F03" ? ["01", "02", "03"] : ["03"]).flatMap(
                (part) =>
                  JSON.parse(
                    readFileSync("acceptance/l203" + part + "-tests.json"),
                  ),
              )
            : task === "L2-F03-02"
              ? JSON.parse(readFileSync("acceptance/l20302-tests.json"))
              : task === "L2-F03-01"
                ? JSON.parse(readFileSync("acceptance/l20301-tests.json"))
                : task === "L2-F02-03"
                  ? JSON.parse(readFileSync("acceptance/l20203-tests.json"))
                  : task === "L2-F02"
                    ? ["01", "02", "03"].flatMap((n) =>
                        JSON.parse(
                          readFileSync(
                            "acceptance/l2020" + n.slice(-1) + "-tests.json",
                          ),
                        ),
                      )
                    : task === "L2-F02-02"
                      ? JSON.parse(readFileSync("acceptance/l20202-tests.json"))
                      : task === "L2-F02-01"
                        ? JSON.parse(
                            readFileSync("acceptance/l20201-tests.json"),
                          )
                        : task === "L2-F01"
                          ? ["01", "02", "03"].flatMap((s) =>
                              JSON.parse(
                                readFileSync(
                                  "acceptance/l201" + s + "-tests.json",
                                ),
                              ),
                            )
                          : JSON.parse(
                              readFileSync(
                                "acceptance/l2010" +
                                  task.slice(-1) +
                                  "-tests.json",
                              ),
                            ),
          names = report.testResults.flatMap((f) =>
            f.assertionResults.map((a) => a.fullName),
          );
        if (!required.length || required.some((n) => !names.includes(n)))
          throw Error("MISSING_SELF_ASSERTION");
      }
      if (isAdpContent || isRetestTask || isCertification || isPracticeSession || isMockTask || isRemediation || isFirstBatch) {
        if (!isAdpContent && !receipt.sourceBound) throw Error("SOURCE_NOT_COMMITTED");
        const tests = testReport.testResults.flatMap((f) => f.assertionResults);
        for (const id of suite.assertions) {
          const matches = tests.filter((a) => a.title.startsWith(id + " "));
          if (matches.length !== 1 || matches[0].status !== "passed")
            throw Error("MISSING_TASK_ASSERTION:" + id);
        }
      }
      run("build", "scripts/run.mjs", ["build"]);
      run("http", "scripts/run.mjs", ["test:smoke"]);
      if (isFirstBatchClosure) {
        const bindCourseProof = (file) => {
          const bytes = readFileSync(path.join(output, file));
          const proof = JSON.parse(bytes);
          if (proof.verificationId !== receipt.verificationId)
            throw Error("FIRST_BATCH_COURSE_PROOF_RUN:" + file);
          return { proof, sha256: digest(bytes) };
        };
        const release = bindCourseProof("course-release-fixture.json");
        const reconciliation = bindCourseProof("course-reconciliation-fixture.json");
        if (release.proof.subject !== "prompt-basics" || !release.proof.practice?.retest ||
            reconciliation.proof.formalMerchantEvidence !== "NOT_RUN" ||
            Object.keys(reconciliation.proof.results).length !== 7)
          throw Error("INCOMPLETE_FIRST_BATCH_COURSE_FIXTURE");
        closureProofs["course-release-fixture"] = { result: "PASS_FIXTURE", sha256: release.sha256 };
        closureProofs["course-reconciliation-fixture"] = { result: "PASS_FIXTURE", sha256: reconciliation.sha256 };
        for (const entry of courseCoverage.browser) {
          run(entry.label, "scripts/run.mjs", [entry.command],
            entry.label === "course-release-browser" ? { LEARN_RELEASE_RECEIPT: release.proof.receipt } : {});
          const { proof, sha256 } = bindCourseProof(entry.file);
          if (proof.result !== entry.result || proof.scope !== "fixture")
            throw Error("FIRST_BATCH_COURSE_BROWSER_PROOF:" + entry.label);
          closureProofs[entry.label] = { result: proof.result, sha256, coverage: entry.coverage };
        }
      }
      if (isAdpWorkflow) {
        run("adp-media-browser", "scripts/run.mjs", ["test:adp-media"]);
        const proof = JSON.parse(readFileSync(path.join(app, ".artifacts/adp-study-video-browser", receipt.verificationId + ".json"), "utf8"));
        if (proof.result !== "PASS_ADP_MEDIA_BROWSER_FIXTURE" || proof.verificationId !== receipt.verificationId ||
            proof.realCloudCalls !== 0 || proof.checks.length !== 3) throw Error("ADP_MEDIA_BROWSER_EVIDENCE");
      }
      if (suite.publicConsumer) run("www", "../www/scripts/verify-local.mjs",
        isFirstBatchClosure ? [path.join(output, "www-vitest.json")] : []);
      if (isFirstBatchClosure) {
        for (const label of ["api", "shared"])
          run(label, "scripts/first-batch-local.mjs", [label, path.join(output, label + "-vitest.json")]);
      }
      if (isFirstBatch) {
        const toolRunner = "../tool/scripts/run.mjs";
        run("tool-check", toolRunner, ["check"]);
        const reportPath = path.join(output, "tool-vitest.json");
        run("tool-test", toolRunner, ["test", "--reporter=json", "--outputFile=" + reportPath]);
        const tool = JSON.parse(readFileSync(reportPath, "utf8"));
        receipt.toolTestCount = validateTestReport(tool, ["tests/control.test.ts","tests/document-qa.test.ts","tests/persistence.test.ts"]);
        receipt.toolAssertions = ["L20801-TOOL-ORDER","F0403-SHARED","F0403-QUOTA","F0902-QUOTA","F0902-DISPATCH"];
        for (const id of receipt.toolAssertions) {
          const matches = tool.testResults.flatMap((f) => f.assertionResults).filter((a) => a.title.startsWith(id + " "));
          if (matches.length !== 1 || matches[0].status !== "passed") throw Error("MISSING_TOOL_ASSERTION:" + id);
        }
        run("tool-build", toolRunner, ["build"]);
        run("tool-http", toolRunner, ["test:smoke"]);
        if (isFirstBatchEndToEnd) {
          for (const [label, command, folder, result] of [
            ["cross-app-browser", "test:document-qa-execution", "document-qa-execution", "PASS_F0402_DOCUMENT_QA_WORKER"],
            ["prompt-comparison-process", "test:comparison-process", "comparison-process", "PASS_F1102_BUSINESS_PROCESS_RESTART"],
          ]) {
            run(label, toolRunner, [command]);
            const location = JSON.parse(readFileSync(path.resolve(app, "../tool/.artifacts", folder + "-latest.json"), "utf8"));
            const proof = JSON.parse(readFileSync(location.receipt, "utf8"));
            if (proof.result !== result || proof.verificationId !== receipt.verificationId ||
                proof.realCloudCalls !== 0 || proof.externalRequests || proof.realModelCalls || proof.modelCalls ||
                proof.pageErrors?.length || (label === "cross-app-browser"
                  ? proof.fixtureCalls !== 2 || proof.checks.length !== 5
                  : proof.actualLoopbackModelRequests !== 3 || proof.phases.length !== 3 ||
                    proof.phases.filter((phase) => phase.signal === "SIGKILL").length !== 1))
              throw Error("MISSING_CURRENT_FIRST_BATCH_PROOF:" + label);
            const bytes = JSON.stringify(proof, null, 2) + "\n";
            writeFileSync(path.join(output, label + ".json"), bytes);
            closureProofs[label] = { result, sha256: digest(bytes) };

          }
        }
        if (isFirstBatchClosure) {
          for (const [label, command, file, result, calls] of [
            ["upgrade-process", "test:upgrade", "f1003-process/latest.json", "PASS_F1003_PERSISTENT_UPGRADE_ROLLBACK", 7],
            ["workshop-browser", "test:workshop", "workshop-latest.json", "PASS_F1101_BROWSER_WORKSHOP", 5],
            ["comparison-browser", "test:comparison-browser", "comparison-browser-latest.json", "PASS_F1102_COMPARISON_BROWSER", 9],
            ["assets-process", "test:assets-process", "assets-process-latest.json", "PASS_F1103_ASSET_UPGRADE_RESTART_ROLLBACK", 8],
            ["assets-browser", "test:assets-browser", "assets-browser-latest.json", "PASS_F1103_ASSET_HISTORY_BROWSER", 2],
            ["quality-dataset", "test:quality", "quality-check.json", "PASS_F1103_QUALITY_DATASET_STRUCTURE_ONLY", 0],
          ]) {
            run(label, toolRunner, [command]);
            const location = JSON.parse(readFileSync(path.resolve(app, "../tool/.artifacts", file)));
            const proof = location.receipt ? JSON.parse(readFileSync(location.receipt)) : location;
            if (proof.result !== result || proof.verificationId !== receipt.verificationId || proof.realCloudCalls !== 0 ||
                proof.realModelCalls || proof.modelCalls || proof.externalRequests || proof.pageErrors?.length ||
                proof.coreInClient || (proof.actualLoopbackModelRequests ?? 0) !== calls)
              throw Error("MISSING_CURRENT_FIRST_BATCH_PROOF:" + label);
            const bytes = JSON.stringify(proof, null, 2) + "\n";
            writeFileSync(path.join(output, label + ".json"), bytes);
            closureProofs[label] = { result, sha256: digest(bytes) };
          }
          run("profiles", "scripts/first-batch-local.mjs", ["profiles", path.join(output, "profiles.json")]);
        }
      }

      if (
        [
          "L2-F01-01",
          "L2-F01-02",
          "L2-F01-03",
          "L2-F01",
          "L2-F02-01",
          "L2-F02-02",
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        run("self-entitlements-browser", "scripts/run.mjs", ["test:self"]);
        const location = JSON.parse(
            readFileSync(".artifacts/self-entitlements-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20101_SELF_ENTITLEMENTS_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 7 ||
          proof.modelCalls ||
          proof.realCloudCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_SELF_BROWSER_PROOF");
        writeFileSync(
          path.join(output, "self-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "self-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }

      if (
        [
          "L2-F01-02",
          "L2-F01-03",
          "L2-F01",
          "L2-F02-01",
          "L2-F02-02",
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        run("study-media-browser", "scripts/run.mjs", ["test:study"]);
        const location = JSON.parse(
            readFileSync(".artifacts/study-media-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20102_ACTUAL_STUDY_MEDIA_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 7 ||
          proof.realCloudCalls ||
          proof.realModelCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_STUDY_MEDIA_PROOF");
        writeFileSync(
          path.join(output, "study-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "study-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if (
        [
          "L2-F01-03",
          "L2-F01",
          "L2-F02-01",
          "L2-F02-02",
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        run("prerequisites-browser", "scripts/run.mjs", ["test:prerequisites"]);
        const location = JSON.parse(
            readFileSync(".artifacts/prerequisites-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20103_PREREQUISITE_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 7 ||
          proof.realCloudCalls ||
          proof.modelCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_PREREQUISITE_BROWSER");
        writeFileSync(
          path.join(output, "prerequisites-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "prerequisites-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if (
        [
          "L2-F02-01",
          "L2-F02-02",
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        run("personal-goals-browser", "scripts/run.mjs", ["test:goals"]);
        const location = JSON.parse(
            readFileSync(".artifacts/personal-goals-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20201_MANUAL_GOALS_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 7 ||
          proof.modelCalls ||
          proof.realCloudCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_MANUAL_GOAL_BROWSER");
        writeFileSync(
          path.join(output, "goals-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "goals-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if (
        [
          ...transitionTasks,
          "L2-F02-02",
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        run("account-continuation-browser", "scripts/run.mjs", [
          "test:continuation",
        ]);
        const location = JSON.parse(
            readFileSync(".artifacts/continuation-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20202_ACCOUNT_CONTINUATION_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 7 ||
          proof.modelCalls ||
          proof.realCloudCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_CONTINUATION_BROWSER");
        writeFileSync(
          path.join(output, "continuation-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "continuation-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if (
        [
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task)
      ) {
        run("continuation-recovery-browser", "scripts/run.mjs", [
          "test:continuation:recovery",
        ]);
        const location = JSON.parse(
            readFileSync(
              ".artifacts/continuation-recovery-browser-latest.json",
            ),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20203_CONTINUATION_RECOVERY_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 7 ||
          proof.modelCalls ||
          proof.realCloudCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_RECOVERY_BROWSER");
        writeFileSync(
          path.join(output, "recovery-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "recovery-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if ([...transitionTasks, "L2-F03-01", "L2-F03-02"].includes(task)) {
        run("attempts-browser", "scripts/run.mjs", [
          isTransition ? "test:attempt-transitions" : "test:attempts",
        ]);
        const location = JSON.parse(
            readFileSync(".artifacts/attempts-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !==
            (isTransition
              ? "PASS_L20303_TRANSITIONS_BROWSER"
              : "PASS_L20301_ATTEMPTS_BROWSER") ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== (isTransition ? 11 : 7) ||
          proof.modelCalls ||
          proof.realCloudCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_ATTEMPTS_BROWSER");
        writeFileSync(
          path.join(output, "attempts-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "attempts-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if (isTransition || task === "L2-F03-02") {
        run("reviews-browser", "scripts/run.mjs", ["test:reviews"]);
        const location = JSON.parse(
            readFileSync(".artifacts/reviews-browser-latest.json"),
          ),
          proof = JSON.parse(readFileSync(location.receipt));
        if (
          proof.result !== "PASS_L20302_REVIEWS_BROWSER" ||
          proof.verificationId !== receipt.verificationId ||
          proof.checks.length !== 8 ||
          proof.modelCalls ||
          proof.realCloudCalls ||
          proof.externalRequests ||
          proof.pageErrors.length
        )
          throw Error("MISSING_CURRENT_REVIEWS_BROWSER");
        writeFileSync(
          path.join(output, "reviews-browser.json"),
          JSON.stringify(proof, null, 2) + "\n",
        );
        writeFileSync(
          path.join(output, "reviews-browser-artifacts.json"),
          JSON.stringify(location, null, 2) + "\n",
        );
      }
      if (sourceDigest() !== receipt.sourceDigest)
        throw new Error("SOURCE_CHANGED_DURING_RUN");
      if (task === "L1-F08") receipt.closureEvidence = captureEvidence(output);
      if (isFirstBatchClosure) {
        receipt.candidate = freezeFirstBatch(output, receipt, closureInputs, closurePredecessors, closureProofs);
        receipt.packageComplete = true;
      }
      receipt.result = "PASS_F_CONTROLLED";
      receipt.realCloudCalls = 0;
      receipt.gateResult = "NOT_RUN";
      if (
        [
          "L2-F01-03",
          "L2-F01",
          "L2-F02-01",
          "L2-F02-02",
          ...transitionTasks,
          "L2-F03-02",
          "L2-F03-01",
          "L2-F02-03",
          "L2-F02",
        ].includes(task) &&
        !receipt.sourceBound
      )
        throw Error("SOURCE_NOT_COMMITTED");
      if (task === "L2-F01") {
        const candidate = {
          task,
          sha,
          verificationId: receipt.verificationId,
          sourceDigest: receipt.sourceDigest,
          sourceBound: receipt.sourceBound,
          result: "PASS_F_CONTROLLED",
          packageComplete: true,
          gate: "NOT_RUN",
          scope: receipt.releaseScope,
          fullF03Workflow: "NOT_RUN",
        };
        writeFileSync(
          path.join(output, "f01-candidate.json"),
          JSON.stringify(candidate, null, 2) + "\n",
        );
        writeFileSync(
          ".artifacts/l2-f01-candidate.json",
          JSON.stringify(candidate, null, 2) + "\n",
        );
      }
      if (task === "L2-F03") {
        const candidate = {
          task,
          sha,
          verificationId: receipt.verificationId,
          sourceDigest: receipt.sourceDigest,
          sourceBound: receipt.sourceBound,
          result: "PASS_F_CONTROLLED",
          packageComplete: true,
          gate: "NOT_RUN",
          scope: receipt.releaseScope,
        };
        writeFileSync(
          path.join(output, "f03-candidate.json"),
          JSON.stringify(candidate, null, 2) + "\n",
        );
      }
      if (task === "L2-F02") {
        const candidate = {
          task,
          sha,
          verificationId: receipt.verificationId,
          sourceDigest: receipt.sourceDigest,
          sourceBound: receipt.sourceBound,
          result: "PASS_F_CONTROLLED",
          packageComplete: true,
          gate: "NOT_RUN",
          scope: receipt.releaseScope,
          fullF03Workflow: "NOT_RUN",
          syncLatency: "NOT_RUN",
        };
        writeFileSync(
          path.join(output, "f02-candidate.json"),
          JSON.stringify(candidate, null, 2) + "\n",
        );
        writeFileSync(
          ".artifacts/l2-f02-candidate.json",
          JSON.stringify(candidate, null, 2) + "\n",
        );
      }
    } else {
      // Real files must be explicitly registered under their stage directory.
      // No placeholder suite can succeed, no F tests can substitute for I/P.
      run("test", "scripts/real-tests.mjs", [
        stage,
        task,
        options["--admission"],
        path.join(output, "vitest.json"),
      ], admissionDigest ? { LEARN_STAGE_ADMISSION_DIGEST: admissionDigest } : {});
      receipt.testCount = validateTestReport(
        JSON.parse(readFileSync(path.join(output, "vitest.json"), "utf8")),
        suite.files,
        suite.assertions,
      );
      if (i01) {
        const { environmentDigest, configDigest, imageDigest } = realAdmission.receipt;
        Object.assign(receipt, { environmentDigest, configDigest, imageDigest, delivery: i01Inputs.delivery });
      }
      if (groups[task]) {
        const { environmentDigest, configDigest, imageDigest, stageAuthorization, stageEvidence } = realAdmission.receipt;
        Object.assign(receipt, { environmentDigest, configDigest, imageDigest, admissionDigest, stageAuthorization, stageEvidence });
      }
      receipt.result = "PASS_" + stage;
    }
    if (task === "L1-F08") receipt.candidateFile = "l1-candidate.json";
    save();
    if (task === "L2-P01") {
      const { environmentDigest, configDigest, imageDigest } = receipt;
      writeFileSync(path.join(output, "predecessor.json"), JSON.stringify({
        id: task, sha, result: "DONE", environmentDigest, configDigest, imageDigest,
        receiptDigest: digest(readFileSync(path.join(output, "receipt.json"))),
      }, null, 2) + "\n");
    }
    const candidate = task === "L1-F08" ? freeze(output) : undefined;
    console.log(
      JSON.stringify({
        result: receipt.result,
        task,
        receipt: path.relative(app, path.join(output, "receipt.json")),
        testCount: receipt.testCount,
        candidate,
      }),
    );
  } catch (error) {
    receipt.failure = error.message;
    save();
    throw error;
  }
} catch (error) {
  console.error(
    JSON.stringify({
      result: "FAIL_CLOSED",
      stage,
      code: error.message,
      receiptDirectory: output ?? null,
    }),
  );
  process.exitCode = 1;
}
