import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { digest, validateTestReport } from "./stage-policy.mjs";
import { engineBuild, engineBuilds, loadCore, verifyArtifact } from "../../../packages/prompt-optimizer-adapter/src/core.server.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const source = [
  "zhiqiranxyz/apps", "zhiqiranxyz/packages", "zhiqiranxyz/scripts", "zhiqiranxyz/vendor",
  "zhiqiranxyz/package.json", "zhiqiranxyz/tsconfig*.json", "zhiqiranxyz/vitest.config.ts",
  "zhiqiranxyz/.env.example", "zhiqiranxyz/docs/release/first-batch.md",
  "zhiqiran-shared", "tooling/vitest/base.ts", "pnpm-lock.yaml", "pnpm-workspace.yaml",
  ":(exclude,glob)**/routeTree.gen.ts",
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

export function firstBatchPredecessors(sha, releaseScopeDigest) {
  const definitions = parse("zhiqiranxyz/apps/learn/acceptance/first-batch-predecessors.json");
  if (definitions.length !== 11 || new Set(definitions.map((row) => row.task)).size !== 11 ||
      !["L2-F08-01", "L2-F08-02"].every((task) => definitions.some((row) => row.task === task)) ||
      [...new Set(definitions.map((row) => row.package))].join() !== packages.join())
    throw Error("FIRST_BATCH_PREDECESSOR_SET");
  return definitions.map((row) => {
    const bytes = read("zhiqiranxyz/" + row.file);
    const prior = JSON.parse(bytes);
    const subtask = row.package === "L2-F08";
    if (row.sha256 !== digest(bytes) || prior.task !== row.task || !prior.sourceBound ||
        prior.result !== "PASS_F_CONTROLLED" || prior.packageComplete !== !subtask ||
        (subtask && prior.releaseScopeDigest !== releaseScopeDigest) ||
        !/^[a-f0-9]{40}$/.test(prior.sha))
      throw Error("FIRST_BATCH_PREDECESSOR_NOT_ACCEPTED:" + row.task);
    git("merge-base", "--is-ancestor", prior.sha, sha);
    const selectors = [
      ...prior.assertions.flatMap((entry) =>
        (typeof entry === "string" ? [entry] : entry.tests).map((title) => [row.application, title])),
      ...(prior.learnAssertions ?? []).map((title) => ["learn", title]),
      ...(prior.toolAssertions ?? []).map((title) => ["tool", title]),
    ];
    return { row, sha: prior.sha, selectors };
  });
}

const reports = {
  learn: "vitest.json", tool: "tool-vitest.json", www: "www-vitest.json",
  api: "api-vitest.json", shared: "shared-vitest.json",
};
function collectAssertions(output, inputs, predecessors) {
  const appResults = Object.fromEntries(Object.entries(reports).map(([app, file]) => {
    const base = "zhiqiranxyz/" + (app === "shared" ? "" : "apps/" + app + "/");
    const expected = inputs.filter(({ file }) =>
      file.startsWith(base + (app === "shared" ? "packages/" : "")) &&
      /\.test\.tsx?$/.test(file) && !/(?:integration|performance)(?:\/|\.test)/.test(file),
    ).map(({ file }) => file.slice(base.length));
    const report = JSON.parse(readFileSync(path.join(output, file)));
    validateTestReport(report, expected);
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
  write(output, "assertions.json", { coverage, applications: appResults });
  return Object.fromEntries(Object.entries(appResults).map(([app, tests]) => [app, tests.length]));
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
  const assertions = collectAssertions(output, before, predecessors);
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
        (app === "learn" && !files.some((row) => row.file === "package-worker/index.mjs")) ||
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
    packages,
    engines: { default: engineBuild.buildId, registered: engines, profiles },
    sql: { learn: sql("learn/db/initialization/"), tool: sql("tool/db/forward/"), api: sql("api/scripts/auth/sql/"),
      execution: before.filter(({ file }) => file.startsWith("zhiqiranxyz/packages/ai-execution/db/") && file.endsWith(".sql")) },
    approvals, adp: "CLOSED_IN_CONTROLLED_FIRST_BATCH", gate: "NOT_RUN",
  };
  write(output, "candidate.json", candidate);
  return { sha256: digest(readFileSync(path.join(output, "candidate.json"))), assertions };
}
