import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import courseCoverage from "../acceptance/first-batch-courses.json" with { type: "json" };
import { digest, validateTestReport } from "./stage-policy.mjs";
import { isDeferredL2Assertion, isDeferredL2TestFile } from "./l2-test-policy.mjs";
import { engineBuild, engineBuilds, loadCore, verifyArtifact } from "../../../packages/prompt-optimizer-adapter/src/core.server.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const source = [
  "zhiqiranxyz/apps", "zhiqiranxyz/packages", "zhiqiranxyz/scripts", "zhiqiranxyz/vendor",
  "zhiqiranxyz/package.json", "zhiqiranxyz/tsconfig*.json", "zhiqiranxyz/vitest.config.ts",
  "zhiqiranxyz/.env.example", "zhiqiranxyz/docs/release/first-batch.md",
  "zhiqiran-shared", "tooling/vitest/base.ts", "pnpm-lock.yaml", "pnpm-workspace.yaml",
  ":(exclude,glob)**/routeTree.gen.ts",
  ":(exclude,glob)zhiqiranxyz/apps/learn/content/private/fde-*/**",
];
const packages = ["L2-F01","L2-F02","L2-F03","L2-F04","L2-F05","L2-F06","L2-F08","L2-F09","L2-F10","L2-F11"];
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const read = (file) => readFileSync(path.join(root, file));
const parse = (file) => JSON.parse(read(file));
const write = (dir, file, data) => writeFileSync(path.join(dir, file), JSON.stringify(data, null, 2) + "\n");

export function firstBatchInputs(sha) {
  if (git("rev-parse", "HEAD") !== sha ||
      git("diff", "--name-only", sha, "--", ...source) ||
      git("ls-files", "--others", "--exclude-standard", "--", ...source))
    throw Error("FIRST_BATCH_INPUTS_NOT_COMMITTED");
  const files = git("ls-files", "-z", "--", ...source).split("\0").filter(Boolean);
  return files.map((file) => ({ file, sha256: digest(read(file)) }));
}

export function firstBatchPredecessors(sha) {
  const definitions = parse("zhiqiranxyz/apps/learn/acceptance/first-batch-predecessors.json");
  const expected = packages.filter((name) => name !== "L2-F08");
  if (definitions.length !== expected.length ||
      definitions.map((row) => row.package).join() !== expected.join())
    throw Error("FIRST_BATCH_PREDECESSOR_SET");
  return definitions.map((row) => {
    const bytes = read("zhiqiranxyz/" + row.file);
    const prior = JSON.parse(bytes);
    if (row.sha256 !== digest(bytes) || prior.task !== row.task || !prior.sourceBound ||
        prior.result !== "PASS_F_CONTROLLED" || prior.packageComplete !== true ||
        !/^[a-f0-9]{40}$/.test(prior.sha))
      throw Error("FIRST_BATCH_PREDECESSOR_NOT_ACCEPTED:" + row.task);
    git("merge-base", "--is-ancestor", prior.sha, sha);
    const selectors = [
      ...prior.assertions.flatMap((entry) =>
        (typeof entry === "string" ? [entry] : entry.tests).map((title) => [row.application, title])),
      ...(prior.learnAssertions ?? []).map((title) => ["learn", title]),
      ...(prior.toolAssertions ?? []).map((title) => ["tool", title]),
    ];
    return { row, sha: prior.sha, selectors: selectors.filter(
      ([app, title]) => app !== "learn" || !isDeferredL2Assertion(title),
    ) };
  });
}

export function firstBatchRepair(sha) {
  const finding = "L2-GF-001";
  const gateFile = "docs/execution/learn/L2-G-F/attempt-01/gate.json";
  const receiptFile = "docs/execution/learn/L2-F08-01/attempt-02/receipt.json";
  const gateBytes = read("zhiqiranxyz/" + gateFile);
  const receiptBytes = read("zhiqiranxyz/" + receiptFile);
  const gate = JSON.parse(gateBytes);
  const receipt = JSON.parse(receiptBytes);
  const gateSha256 = digest(gateBytes);
  const receiptSha256 = digest(receiptBytes);
  const assertions = ["L20801-GOAL-FENCE", "L20801-HISTORICAL-GOAL"];
  if (gateSha256 !== "d9b37e8f1999e67c253b1c6289feb99d42334e04ecb09825f2b27a828142ebf3" ||
      receiptSha256 !== "050942c34867cbd44a9b9fcac67ccc874a32dda0a49848a2ee5981bf074c8129" ||
      gate.id !== "L2-G-F" || gate.result !== "FAIL" || gate.admission !== "BLOCKED" ||
      !gate.openBlockingFindings.includes(finding) ||
      receipt.task !== "L2-F08-01" || receipt.result !== "PASS_F_CONTROLLED" || !receipt.sourceBound ||
      receipt.packageComplete !== false || receipt.nextTask !== "L2-F08-03" ||
      receipt.releaseScopeDigest !== digest(execFileSync("git", ["show", receipt.sha + ":zhiqiranxyz/docs/release/first-batch.md"], { cwd: root })) ||
      receipt.repair.finding !== finding || receipt.repair.rejectedCandidate !== gate.sha ||
      receipt.repair.gateSha256 !== gateSha256 ||
      !assertions.every((id) => receipt.assertions.includes(id)))
    throw Error("FIRST_BATCH_REPAIR_NOT_ACCEPTED:" + finding);
  git("merge-base", "--is-ancestor", gate.sha, receipt.sha);
  git("merge-base", "--is-ancestor", receipt.sha, sha);
  const migration = "zhiqiranxyz/apps/learn/db/initialization/046-first-batch-attempt-provenance.sql";
  const migrationSha256 = digest(read(migration));
  const committedMigration = (revision) =>
    digest(execFileSync("git", ["show", revision + ":" + migration], { cwd: root }));
  if (migrationSha256 !== committedMigration(receipt.sha) || migrationSha256 !== committedMigration(sha))
    throw Error("FIRST_BATCH_REPAIR_MIGRATION_CHANGED");
  return {
    finding, assertions,
    rejectedGate: { file: gateFile, sha: gate.sha, sha256: gateSha256, result: gate.result, admission: gate.admission },
    repairReceipt: { file: receiptFile, sha: receipt.sha, sha256: receiptSha256, verificationId: receipt.verificationId },
    migration: { file: migration, sha256: migrationSha256 },
  };
}

const reports = {
  learn: "vitest.json", tool: "tool-vitest.json", www: "www-vitest.json",
  api: "api-vitest.json", shared: "shared-vitest.json",
};
function collectAssertions(output, inputs, predecessors, repair) {
  const appResults = Object.fromEntries(Object.entries(reports).map(([app, file]) => {
    const base = "zhiqiranxyz/" + (app === "shared" ? "" : "apps/" + app + "/");
    const expected = inputs.filter(({ file }) =>
      file.startsWith(base + (app === "shared" ? "packages/" : "")) &&
      /\.test\.tsx?$/.test(file) && !/(?:integration|performance)(?:\/|\.test)/.test(file),
    ).map(({ file }) => file.slice(base.length));
    const report = JSON.parse(readFileSync(path.join(output, file)));
    validateTestReport(report, app === "learn" ? expected.filter((file) => !isDeferredL2TestFile(file)) : expected);
    return [app, report.testResults.flatMap((result) => result.assertionResults.map((test) => ({
      file: path.relative(path.join(root, base), result.name),
      title: test.title, name: test.fullName, status: test.status,
    })))];
  }));
  const coverage = predecessors.map(({ row, sha, selectors }) => ({
    ...row, historicalSha: sha,
    current: selectors.map(([app, title]) => {
      const matches = appResults[app].filter((test) => test.title === title || test.title.startsWith(title + " "));
      if (!matches.length || matches.some((test) => test.status !== "passed"))
        throw Error("FIRST_BATCH_MISSING_ASSERTION:" + app + ":" + title);
      return { app, title, tests: matches.map((test) => test.name) };
    }),
  }));
  const repairCoverage = {
    ...repair,
    current: repair.assertions.map((id) => {
      const matches = appResults.learn.filter((test) => test.title.startsWith(id + " "));
      if (matches.length !== 1 || matches[0].status !== "passed")
        throw Error("FIRST_BATCH_MISSING_REPAIR_ASSERTION:" + id);
      return { id, ...matches[0] };
    }),
  };
  const courseAssertions = validateCourseCoverage(appResults);
  write(output, "assertions.json", { coverage, repair: repairCoverage, courses: courseAssertions, applications: appResults });
  return {
    assertions: Object.fromEntries(Object.entries(appResults).map(([app, tests]) => [app, tests.length])),
    repairCoverage,
    courseAssertions,
  };
}

export function validateCourseCoverage(appResults) {
  const registered = new Set();
  return courseCoverage.tests.map((row) => {
    if (registered.has(row.id)) throw Error("FIRST_BATCH_DUPLICATE_COURSE_ASSERTION:" + row.id);
    registered.add(row.id);
    const found = appResults[row.application].filter(({ title }) => title.startsWith(row.id + " "));
    if (found.length !== 1 || found[0].file !== row.file || found[0].status !== "passed")
      throw Error("FIRST_BATCH_MISSING_COURSE_ASSERTION:" + row.id);
    return { ...row, test: found[0].name, result: found[0].status };
  });
}

function tree(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.name === "node_modules") return [];
    return entry.isDirectory() ? tree(file) : entry.isFile() ? [file] : [];
  });
}

export function freezeFirstBatch(output, receipt, before, predecessors, proofs) {
  if (digest(JSON.stringify(firstBatchInputs(receipt.sha))) !== digest(JSON.stringify(before)))
    throw Error("FIRST_BATCH_INPUTS_CHANGED");
  const { assertions, repairCoverage, courseAssertions } = collectAssertions(output, before, predecessors, receipt.repair);
  const engines = Object.values(engineBuilds).map((manifest) => {
    const prefix = "zhiqiranxyz/packages/prompt-optimizer-adapter/releases/" +
      (manifest.buildId === engineBuild.buildId ? "" : "candidate-b/");
    verifyArtifact(read(prefix + manifest.artifact), manifest);
    const templates = loadCore(manifest.buildId).ALL_TEMPLATES;
    return { ...manifest, builtInTemplateCount: Object.keys(templates).length,
      builtInTemplateDigest: digest(JSON.stringify(templates)) };
  });
  const approvals = parse("zhiqiranxyz/apps/learn/content/fixtures/first-batch.json");
  if (approvals.formalContent.length || approvals.formalAudience.length || approvals.rights !== "FIXTURE_ONLY")
    throw Error("FIRST_BATCH_UNEXPECTED_FORMAL_APPROVAL");
  const handoff = parse("zhiqiranxyz/apps/learn/acceptance/first-batch-handoff.json");
  if (!handoff.length || handoff.some((row) => row.status !== "NOT_RUN"))
    throw Error("FIRST_BATCH_HANDOFF_STATE");
  const builds = Object.fromEntries(["learn","tool","www","api"].map((app) => {
    const dir = path.join(root, "zhiqiranxyz/apps", app, ".output");
    const files = tree(dir).sort().map((file) => ({ file: path.relative(dir, file), sha256: digest(readFileSync(file)) }));
    if (!files.some((row) => row.file === "server/index.mjs") ||
        (app === "learn" && !["learn-worker/preview.mjs", "learn-worker/collector.mjs", "learn-worker/operations-admin.mjs"]
          .every((entry) => files.some(({ file }) => file === entry))) ||
        (app === "tool" && !files.some((row) => row.file === "worker/index.mjs")))
      throw Error("FIRST_BATCH_MISSING_BUILD:" + app);
    return [app, files];
  }));
  const profiles = JSON.parse(readFileSync(path.join(output, "profiles.json")));
  const sql = (prefix) => before.filter(({ file }) => file.startsWith("zhiqiranxyz/apps/" + prefix) && file.endsWith(".sql"));
  write(output, "candidate-inputs.json", before);
  write(output, "handoff.json", handoff);
  const candidate = {
    sha: receipt.sha, verificationId: receipt.verificationId, scopeDigest: receipt.releaseScopeDigest,
    node: receipt.node, scope: "FIRST_BATCH_F_CONTROLLED_ONLY",
    inputDigest: digest(JSON.stringify(before)), builds, assertions, proofs,
    packages, repair: repairCoverage,
    courses: { assertions: courseAssertions.length, browserProofs: courseCoverage.browser.map(({ label }) => label) },
    engines: { default: engineBuild.buildId, registered: engines, profiles },
    sql: { learn: sql("learn/db/initialization/"), tool: sql("tool/db/forward/"), api: sql("api/scripts/auth/sql/"),
      execution: before.filter(({ file }) => file.startsWith("zhiqiranxyz/packages/ai-execution/db/") && file.endsWith(".sql")) },
    approvals, adp: "CLOSED_IN_CONTROLLED_FIRST_BATCH", gate: "NOT_RUN",
  };
  write(output, "candidate.json", candidate);
  return { sha256: digest(readFileSync(path.join(output, "candidate.json"))), assertions };
}
