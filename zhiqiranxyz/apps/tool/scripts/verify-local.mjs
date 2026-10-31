import { spawnSync, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
if (
  process.argv.length !== 2 ||
  process.env.NODE_ENV === "production" ||
  (process.env.TOOL_ADAPTER_MODE ?? "fixture") !== "fixture"
)
  throw Error("F0902_LOCAL_ONLY");
const id = randomUUID(),
  out = path.join(
    app,
    ".artifacts/verify",
    new Date().toISOString().replaceAll(":", "-") + "-" + id,
  );
mkdirSync(out, { recursive: true });
const hash = (b) => createHash("sha256").update(b).digest("hex");
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? ["node_modules", ".output", ".artifacts", ".tanstack", ".git"].includes(
          e.name,
        )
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
const receipt = {
  version: 1,
  task: "L2-F09-02",
  scope: "tool-durable-transactions-and-shared-execution-only",
  verificationId: id,
  sha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  dirty: !!execFileSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).trim(),
  result: "FAIL",
  sourceDigest: hash(JSON.stringify(initial)),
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
    "F09-03 stage runner/administration/SSE",
    "F10/F11 core and optimizer execution",
    "real SSO/cloud/Node22 clean install/image/CI/performance/teaching/release",
  ],
  nextTask: "L2-F09-03",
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
  run("check", ["scripts/run.mjs", "check"]);
  run("test", [
    "scripts/run.mjs",
    "test",
    "--reporter=json",
    "--outputFile=" + path.join(out, "vitest.json"),
  ]);
  const tests = JSON.parse(readFileSync(path.join(out, "vitest.json"))),
    expected = walk(path.join(app, "tests")).filter(
      (f) =>
        /\.test\.tsx?$/.test(f) &&
        !/(?:integration|performance)(?:\/|\.test)/.test(f),
    );
  if (
    !tests.success ||
    !tests.numTotalTests ||
    tests.numPassedTests !== tests.numTotalTests ||
    tests.numFailedTests ||
    tests.numPendingTests ||
    tests.numTodoTests ||
    expected.some(
      (f) =>
        !tests.testResults.some(
          (r) =>
            r.name === f &&
            r.assertionResults.length &&
            r.assertionResults.every((a) => a.status === "passed"),
        ),
    )
  )
    throw Error("EMPTY_FAILED_SKIPPED_OR_OMITTED_TESTS");
  receipt.testCount = tests.numPassedTests;
  run("build", ["scripts/run.mjs", "build"]);
  run("http", ["scripts/run.mjs", "test:smoke"]);
  run("www", ["../www/scripts/verify-local.mjs"]);
  run("persistence", ["scripts/run.mjs", "test:persistence"]);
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
  receipt.result = "PASS_F0902_CONTROLLED";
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
      next: "L2-F09-03",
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
