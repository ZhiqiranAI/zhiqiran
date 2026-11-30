import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { firstBatchInputs, validateCourseCoverage } from "./first-batch-freeze.mjs";
import { digest } from "./stage-policy.mjs";
import { l2TestReport } from "./l2-test-policy.mjs";

const output = path.resolve(process.argv[2] ?? "");
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
const read = (file) => readFileSync(path.join(output, file));
const parse = (file) => JSON.parse(read(file));
const check = (condition, code) => {
  if (!condition) throw Error(code);
};

const candidate = parse("candidate.json");
const receipt = parse("receipt.json");
const assertions = parse("assertions.json");
const sha = candidate.sha;
check(/^[a-f0-9]{40}$/.test(sha) && sha === receipt.sha, "GATE_SHA_MISMATCH");
check(receipt.task === "L2-F08" && receipt.stage === "F" && receipt.adapterMode === "fixture" &&
  receipt.sourceBound && !receipt.dirty && receipt.packageComplete && receipt.result === "PASS_F_CONTROLLED" &&
  receipt.realCloudCalls === 0 && receipt.verificationId === candidate.verificationId &&
  receipt.commands.length > 0 && receipt.commands.every(({ exit, signal }) => exit === 0 && !signal) &&
  candidate.scope === "FIRST_BATCH_F_CONTROLLED_ONLY" &&
  candidate.gate === "NOT_RUN" && receipt.gateResult === "NOT_RUN" &&
  candidate.adp === "CLOSED_IN_CONTROLLED_FIRST_BATCH" &&
  receipt.deployment.result === "PASS_STATIC_ONLY" &&
  receipt.candidate.sha256 === digest(read("candidate.json")), "GATE_F_RECEIPT_INVALID");

const inputs = parse("candidate-inputs.json");
check(candidate.inputDigest === digest(JSON.stringify(inputs)) &&
  JSON.stringify(inputs) === JSON.stringify(firstBatchInputs(sha)), "GATE_FROZEN_INPUTS_CHANGED");
const runnerInputs = parse("source-inputs.json");
const learnDir = path.join(root, "zhiqiranxyz/apps/learn");
for (const row of runnerInputs) {
  const relative = path.relative(root, path.resolve(learnDir, row.file));
  check(!relative.startsWith("..") && row.sha256 === digest(git("show", sha + ":" + relative)),
    "GATE_RUNNER_INPUT_CHANGED:" + row.file);
}
const releaseScope = "zhiqiranxyz/docs/release/first-batch.md";
check(receipt.releaseScopeDigest === candidate.scopeDigest && candidate.scopeDigest ===
  digest(git("show", sha + ":" + releaseScope)), "GATE_RELEASE_SCOPE_MISMATCH");

const oldGate = JSON.parse(git("show", sha + ":zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-07/gate.json"));
const oldEvidence = JSON.parse(git("show", sha + ":zhiqiranxyz/docs/execution/learn/L2-G-F/attempt-07/f-evidence-check.json"));
const inputMap = new Map(inputs.map((item) => [item.file, item.sha256]));
const learnSql = candidate.sql.learn;
const numbered = learnSql.filter(({ file }) => /\/\d{3}-[^/]+\.sql$/.test(file));
check(numbered.length === 57 && numbered.every(({ file }, i) => path.basename(file).startsWith(String(i + 1).padStart(3, "0") + "-")) &&
  learnSql.some(({ file }) => file.endsWith("/permissions.sql")) &&
  Object.values(candidate.sql).flat().every(({ file, sha256 }) => inputMap.get(file) === sha256),
  "GATE_MIGRATION_SEQUENCE");
for (const { file, sha256 } of numbered.slice(0, 49))
  check(sha256 === digest(git("show", oldGate.sha + ":" + file)), "GATE_HISTORICAL_MIGRATION_CHANGED:" + file);
const i01PrivateTrialBaseline = "806971bfd16edff268c232140d37dbd8db893a47";
for (const { file, sha256 } of numbered.slice(49, 55))
  check(sha256 === digest(git("show", i01PrivateTrialBaseline + ":" + file)), "GATE_APPLIED_MIGRATION_CHANGED:" + file);
const i02DevelopmentTrialBaseline = "68c1c79e1dbc94f64c6365cd76e07e246e44bfa5";
const { file: i02Migration, sha256: i02MigrationSha } = numbered[55];
check(i02MigrationSha === digest(git("show", i02DevelopmentTrialBaseline + ":" + i02Migration)),
  "GATE_APPLIED_MIGRATION_CHANGED:" + i02Migration);

const reports = {
  learn: "vitest.json", tool: "tool-vitest.json", www: "www-vitest.json",
  api: "api-vitest.json", shared: "shared-vitest.json",
};
check(Object.keys(candidate.assertions).length === Object.keys(reports).length, "GATE_APPLICATION_SET");
const counts = {};
for (const [application, report] of Object.entries(reports)) {
  const count = candidate.assertions[application];
  const entries = assertions.applications[application];
  const base = path.join(root, "zhiqiranxyz", application === "shared" ? "" : "apps/" + application);
  const raw = parse(report);
  if (application === "learn" && receipt.excludedVideoAssertions) {
    const normalized = l2TestReport(parse("vitest-raw.json"));
    check(JSON.stringify(normalized.report) === JSON.stringify(raw) &&
      JSON.stringify(normalized.excluded.video) === JSON.stringify(receipt.excludedVideoAssertions) &&
      JSON.stringify(normalized.excluded.docx) === JSON.stringify(receipt.excludedDocxAssertions),
    "GATE_DEFERRED_ASSERTIONS_MISMATCH");
  }
  const reported = raw.testResults.flatMap((row) => row.assertionResults.map((test) => ({
    file: path.relative(base, row.name), title: test.title, name: test.fullName, status: test.status,
  })));
  // Some historical parameterized tests intentionally share a display title.
  // Preserve their rows and use exact, unique selectors for registered cases.
  check(raw.success && raw.numTotalTests === count && raw.numPassedTests === count &&
    count === entries.length && entries.every(({ status }) => status === "passed") &&
    JSON.stringify(entries) === JSON.stringify(reported), "GATE_ASSERTION_COUNT:" + application);
  counts[application] = count;
}
check(counts.learn === receipt.testCount && counts.tool === receipt.toolTestCount &&
  JSON.stringify(counts) === JSON.stringify(receipt.candidate.assertions), "GATE_COUNT_MISMATCH");
const courseAssertions = validateCourseCoverage(assertions.applications);
check(courseAssertions.length === candidate.courses.assertions &&
  JSON.stringify(courseAssertions) === JSON.stringify(assertions.courses), "GATE_COURSE_COVERAGE");
const commands = new Map(receipt.commands.map((command) => [command.label, command]));
for (const file of candidate.courses.browserProofs)
  check(commands.has(file) && candidate.proofs[file], "GATE_MISSING_COURSE_BROWSER:" + file);
for (const [label, proof] of Object.entries(candidate.proofs)) {
  const bytes = read(label + ".json");
  const sealed = JSON.parse(bytes);
  check(digest(bytes) === proof.sha256 && sealed.verificationId === receipt.verificationId &&
    (!sealed.result || sealed.result === proof.result), "GATE_SUPPLEMENTAL_PROOF:" + label);
}

const buildCounts = {};
for (const [app, files] of Object.entries(candidate.builds)) {
  check(files.length > 0, "GATE_MISSING_BUILD:" + app);
  const build = path.join(root, "zhiqiranxyz/apps", app, ".output");
  for (const row of files)
    check(digest(readFileSync(path.join(build, row.file))) === row.sha256, "GATE_BUILD_CHANGED:" + app + ":" + row.file);
  buildCounts[app] = files.length;
}
check(!candidate.approvals.formalContent.length && !candidate.approvals.formalAudience.length &&
  candidate.approvals.rights === "FIXTURE_ONLY" && parse("handoff.json").every(({ status }) => status === "NOT_RUN"),
  "GATE_FORMAL_BOUNDARY");
console.log(JSON.stringify({
  result: "PASS_F_EVIDENCE_INTEGRITY",
  sha, verificationId: receipt.verificationId,
  candidateSha256: digest(read("candidate.json")), receiptSha256: digest(read("receipt.json")),
  assertionSha256: digest(read("assertions.json")), handoffSha256: digest(read("handoff.json")),
  gitInputsVerified: { candidate: inputs.length, runner: runnerInputs.length },
  unchangedHistoricalMigrations: 49, newMigrations: numbered.slice(49),
  candidateTestsPassed: counts, totalTestsPassed: Object.values(counts).reduce((a, b) => a + b, 0),
  historicalComparison: { sha: oldGate.sha, total: oldEvidence.totalTestsPassed,
    delta: Object.fromEntries(Object.entries(counts).map(([app, count]) => [app, count - oldEvidence.candidateTestsPassed[app]])) },
  courseAssertions: courseAssertions.length,
  historicalSelectorMappingsVerified: assertions.coverage.reduce((sum, row) => sum + row.current.length, 0),
  historicalRepairAssertionsVerified: assertions.repair.current.length,
  supplementalProofsVerified: Object.keys(candidate.proofs).length,
  commandsPassed: receipt.commands.length, localBuildFilesVerified: buildCounts,
  deployment: receipt.deployment.result,
  realCloudCalls: 0,
}, null, 2));
