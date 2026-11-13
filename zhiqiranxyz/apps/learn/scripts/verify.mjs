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
  validateAdmission,
  validateTestReport,
  digest,
} from "./stage-policy.mjs";
import { validateProduction } from "./production-policy.mjs";
import { captureEvidence, freeze, verifyFrozen } from "./l1-closure.mjs";
import { readI01, checkI01Assertions } from "./i01-admission.mjs";
import { readI0202, taskI0202, assertionsI0202, checkI0202Window } from "./i0202-admission.mjs";
import { readRV04Admission, rv04Scope, rv07ClosedScope } from "./i0202-rv04-admission.mjs";
import { runRV04Formal } from "./run-rv04-formal.mjs";
import { runRV04Local } from "./run-rv04-local.mjs";
import { readI02, taskI02 } from "./i02-admission.mjs";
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
    if (key === "--validate-only" || key === "--local-run") {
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
  if (
    !(
      stage === "RELEASE"
        ? /^L[123]-RELEASE$/
        : new RegExp(`^L[123]-${stage}\\d{2}(?:-0[123])?$`)
    ).test(task ?? "")
  )
    throw new Error("UNKNOWN_TASK");
  const i0202AdmissionBytes = stage === "I" && task === taskI0202 && options["--admission"]
    ? readFileSync(options["--admission"]) : null;
  const i0202Receipt = i0202AdmissionBytes ? JSON.parse(i0202AdmissionBytes) : null;
  const documentSlice = [rv04Scope, rv07ClosedScope].includes(i0202Receipt?.releaseScope);
  const localRun = options["--local-run"] === true;
  if (localRun && (!documentSlice || options["--validate-only"])) throw Error("RV04_LOCAL_RUN_SELECTOR");
  if (!documentSlice) requireMode(stage, process.env);
  const sha = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const dirty = !!execFileSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).trim();
  if (documentSlice) {
    const result = readRV04Admission({
      admission: options["--admission"], receipt: i0202Receipt, sha, dirty,
      env: process.env, validateOnly: options["--validate-only"] === true, localRun, verifyFrozen,
    });
    const artifactLabel = result.releaseScope.replace("/", "-");
    if (localRun) {
      output = path.join(app, ".artifacts/verify/" + artifactLabel + "-LOCAL",
        new Date().toISOString().replaceAll(":", "-") + "-" + randomUUID());
      const receipt = runRV04Local({ app, output, admission: path.resolve(options["--admission"]),
        admissionSha256: digest(i0202AdmissionBytes), bindings: result });
      console.log(JSON.stringify({ ...receipt, receiptDirectory: output }));
    } else if (options["--validate-only"]) {
      console.log(JSON.stringify(result));
    } else {
      output = path.join(app, ".artifacts/verify/" + artifactLabel,
        new Date().toISOString().replaceAll(":", "-") + "-" + randomUUID());
      const receipt = runRV04Formal({ app, output,
        admission: path.resolve(options["--admission"]),
        admissionSha256: digest(i0202AdmissionBytes), bindings: result });
      console.log(JSON.stringify({ ...receipt, receiptDirectory: output }));
    }
    process.exit(0);
  }
  if (stage !== "F") {
    if (!options["--admission"]) throw new Error("MISSING_ADMISSION");
    validateAdmission(
      stage,
      task,
      i0202Receipt ?? JSON.parse(readFileSync(options["--admission"], "utf8")),
      {
        sha,
        dirty,
        prebuild: options["--validate-only"] === true || task === "L1-I01",
        checkEvidence: (id, gate) => {
          try {
            const file = path.resolve(
              path.dirname(path.resolve(options["--admission"])),
              gate.evidence,
            );
            const body = readFileSync(file);
            const evidence = JSON.parse(body);
            return (
              gate.evidenceDigest === digest(body) &&
              evidence.id === id &&
              evidence.result === gate.result &&
              evidence.sha === gate.sha
            );
          } catch {
            return false;
          }
        },
        isAncestor: (base, head) =>
          typeof base === "string" &&
          /^[a-f0-9]{40}$/.test(base) &&
          spawnSync("git", ["merge-base", "--is-ancestor", base, head])
            .status === 0,
      },
    );
  } else if (
    options["--admission"] ||
    options["--validate-only"] ||
    options["--phase"]
  )
    throw new Error("F_DISALLOWS_REAL_ADMISSION");
  const i0202 = stage === "I" && task === taskI0202;
  const scope0202 = i0202 ? readI0202({ admission: options["--admission"], sha, env: process.env, verifyFrozen,
    isAncestor: (base, head) => spawnSync("git", ["merge-base", "--is-ancestor", base, head]).status === 0 }) : null;
  const i01 = stage === "I" && task === "L1-I01";
  const i02 = stage === "I" && task === taskI02;
  if (i02) readI02({ admission: options["--admission"], sha, env: process.env, verifyFrozen });
  if (i01) readI01({ admission: options["--admission"], sha, env: process.env, verifyFrozen });
  const registeredSuite = selectSuite(stage, task);
  const suite = scope0202 ? { ...registeredSuite, assertions: assertionsI0202[scope0202.batch.batch] } : registeredSuite;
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
    if (!i01 && !i02 && !i0202) validateProduction(process.env);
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
    ...(scope0202 ? { batch: scope0202.batch.batch, slice: scope0202.batch.slice } : {}),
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
  function run(label, script, extra = []) {
    const cmd = [script, ...extra];
    const child = spawnSync(process.execPath, cmd, {
      cwd: app,
      env: { ...process.env, LEARN_VERIFICATION_ID: receipt.verificationId,
        ...(i01 ? { LEARN_I01_ADMISSION: path.resolve(options["--admission"]) } : {}),
        ...(i0202 ? {
          LEARN_I0202_ADMISSION: path.resolve(options["--admission"]),
          LEARN_I0202_LEDGER: path.join(output, "oss-write-ledger.jsonl"),
          LEARN_I0202_PREVIEW_DIAGNOSTICS: path.join(output, "preview-diagnostics.jsonl"),
        } : {}),
        ...(i02 ? { LEARN_I02_ADMISSION: path.resolve(options["--admission"]) } : {}),
      },
      encoding: "utf8",
      timeout: scope0202 ? Math.max(1, Math.min(suite.timeoutMs, checkI0202Window(scope0202.manifest) - Date.now())) : (suite.timeoutMs ?? 180000),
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
      receipt.testCount = validateTestReport(
        JSON.parse(readFileSync(path.join(output, "vitest.json"), "utf8")),
        [...new Set([...suite.files, ...collected])],
      );
      run("build", "scripts/run.mjs", ["build"]);
      run("http", "scripts/run.mjs", ["test:smoke"]);
      if (suite.publicConsumer) run("www", "../www/scripts/verify-local.mjs");
      if (sourceDigest() !== receipt.sourceDigest)
        throw new Error("SOURCE_CHANGED_DURING_RUN");
      if (task === "L1-F08") receipt.closureEvidence = captureEvidence(output);
      receipt.result = "PASS_F_CONTROLLED";
      receipt.realCloudCalls = 0;
      receipt.gateResult = "NOT_RUN";
    } else {
      // Real files must be explicitly registered under their stage directory.
      // No placeholder suite can succeed, no F tests can substitute for I/P.
      run("test", "scripts/real-tests.mjs", [
        stage,
        ...suite.files,
        "--outputFile=" + path.join(output, "vitest.json"),
      ]);
      const report = JSON.parse(readFileSync(path.join(output, "vitest.json"), "utf8"));
      if (i01 || i02 || i0202) checkI01Assertions(report, suite.assertions);
      receipt.testCount = validateTestReport(report, suite.files);
      receipt.result = i0202 ? "PASS_I_SLICE" : "PASS_" + stage;
    }
    if (task === "L1-F08") receipt.candidateFile = "l1-candidate.json";
    save();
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
