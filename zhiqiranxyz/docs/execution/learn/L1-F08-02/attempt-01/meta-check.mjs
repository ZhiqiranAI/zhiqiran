import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  app = path.join(root, "zhiqiranxyz/apps/learn");
const sha = (b) => createHash("sha256").update(b).digest("hex"),
  read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  git = (args) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
  );
const r = json("runner/receipt.json");
assert.equal(r.task, "L1-F08-02");
assert.equal(r.sha, "70675d7359073903c6ea495890bcfb0d3c516dce");
assert.equal(r.dirty, true);
assert.equal(r.result, "PASS_F_CONTROLLED");
assert.equal(r.testCount, 325);
assert.equal(r.commands.length, 5);
assert.ok(r.commands.every((c) => c.exit === 0 && !c.signal));
assert.equal(r.realCloudCalls, 0);
assert.equal(r.gateResult, "NOT_RUN");
assert.equal(r.deployment.flowEnabled, false);
assert.equal(r.deployment.imageBuilt, false);
const sources = [
  "src",
  "tests",
  "scripts",
  "db",
  "deploy",
  "content",
  "../../packages/core/src/courses",
  "../www/src",
  "../www/scripts",
]
  .flatMap((p) => walk(path.join(app, p)))
  .filter((f) => !f.endsWith(".md") && !f.endsWith("routeTree.gen.ts"))
  .sort()
  .map((f) => [path.relative(app, f), sha(readFileSync(f))]);
assert.equal(
  sha(sources.map(([f, d]) => f + ":" + d).join("\n")),
  r.sourceDigest,
);
for (const [f, d] of Object.entries(r.configDigests))
  assert.equal(sha(readFileSync(path.join(app, f))), d, f);
assert.equal(
  sha(readFileSync(path.join(root, "pnpm-lock.yaml"))),
  r.lockDigest,
);
assert.equal(
  sha(
    walk(path.join(app, "content"))
      .sort()
      .map((f) => sha(readFileSync(f)))
      .join("\n"),
  ),
  r.fixtureDigest,
);
const t = json("runner/vitest.json"),
  w = json("runner/www-vitest.json");
assert.equal(t.numTotalTests, 325);
assert.equal(t.numPassedTests, 325);
assert.equal(t.numFailedTests, 0);
assert.equal(t.numPendingTests, 0);
assert.equal(t.numTodoTests, 0);
assert.equal(t.testResults.length, 43);
assert.equal(w.numPassedTests, 21);
assert.equal(w.numFailedTests, 0);
const delivery = t.testResults.find((f) =>
  f.name.endsWith("/tests/delivery.test.ts"),
);
assert.equal(delivery.assertionResults.length, 12);
for (const id of r.assertions)
  assert.ok(
    delivery.assertionResults.some(
      (a) => a.status === "passed" && a.fullName.includes(id),
    ),
    id,
  );
const http = read("runner/http.log").toString();
const previous = JSON.parse(
  http
    .split("\n")
    .find((l) => l.startsWith('{"result":"PASS_FIXTURE_HTTP_ONLY"')),
);
assert.equal(previous.checks.length, 44);
assert.equal(previous.realCloudCalls, 0);
for (const [f, n] of [
  ["edition", 4],
  ["teaching", 4],
  ["operations", 6],
]) {
  const a = json("http/" + f + ".json");
  assert.equal(a.checks.length, n);
  assert.equal(a.externalRequests, 0);
}
assert.ok(http.includes("F0801-HTTP PASS_LOCAL_OPERATIONS_HTTP_BROWSER"));
const multi = json("policy/scope-multi.json");
assert.notEqual(multi.base, multi.before);
assert.notEqual(multi.before, multi.head);
assert.ok(
  multi.byUnit["learn-web"].files.includes("zhiqiranxyz/apps/learn/old.ts"),
);
assert.equal(multi.byUnit.www.baseSha, multi.before);
assert.equal(multi.externalActions, false);
const state = json("policy/delivery-state.json"),
  stale = json("policy/stale-state.json"),
  unknown = json("policy/unknown-restart.json"),
  rollback = json("policy/rollback-state.json");
assert.equal(state.history[0].result, "PASS");
assert.equal(stale.pending.result, "PENDING");
assert.notEqual(stale.desiredSha, stale.pending.desiredSha);
assert.equal(unknown.exit, 0);
assert.equal(unknown.stdout.trim(), "DELIVERY_PENDING_RECONCILIATION");
assert.equal(unknown.state.pending.result, "UNKNOWN");
assert.equal(rollback.history[0].operation, "rollback");
assert.equal(rollback.history[0].result, "PASS");
assert.equal(json("policy/rollback-policy.json").externalActions, false);
for (const f of ["cli-validate.json", "cli-rollback.json"]) {
  const p = json(f);
  assert.equal(p.result, "ELIGIBLE_LOCAL_POLICY_ONLY");
  assert.equal(p.externalActions, false);
  assert.equal(p.gateResult, "NOT_RUN");
}
const inputs = json("document-inputs.json");
assert.equal(inputs.baseSha, r.sha);
assert.equal(inputs.documents.length, 7);
const docs = new Map(inputs.documents.map((d) => [d.file, d]));
for (const d of docs.values()) {
  assert.equal(sha(d.text), d.sha256);
  assert.equal(sha(git(["show", ":" + d.file])), d.sha256);
}
const plan = docs.get(
  "zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md",
).text;
const tasks = [
  ...plan.matchAll(
    /^- \[([ x])\] <a id="task-l[123]-(?:[fip]\d{2}|release)-0[123]"/gm,
  ),
];
assert.equal(tasks.length, 114);
assert.equal(tasks.filter((t) => t[1] === "x").length, 23);
assert.ok(plan.includes('- [x] <a id="task-l1-f08-02"'));
assert.ok(plan.includes('- [ ] <a id="task-l1-f08-03"'));
const gates = plan.split("\n").filter((l) => /^\| L[123]-G-[FIP] \|/.test(l));
assert.equal(gates.length, 9);
assert.ok(gates.every((l) => l.includes("NOT_RUN / NOT_ASSESSED")));
assert.equal(
  git(["diff", r.sha, "--", "zhiqiranxyz/apps/learn/content/private"]).length,
  0,
);
const historical = git([
  "diff",
  "--name-only",
  r.sha,
  "--",
  "zhiqiranxyz/docs/execution/learn",
])
  .toString()
  .trim()
  .split("\n")
  .filter(Boolean);
assert.ok(historical.every((f) => f.includes("/L1-F08-02/")));
const logs = json("log-format.json");
assert.equal(sha(read(logs.archive)), logs.archiveSha256);
for (const l of logs.logs) {
  assert.equal(sha(read(l.file)), l.readableSha256);
  assert.equal(
    sha(
      execFileSync("tar", ["-xOf", path.join(here, logs.archive), l.file], {
        maxBuffer: 32 * 1024 * 1024,
      }),
    ),
    l.originalSha256,
  );
}
const manifest = json("change-files.json"),
  staged = git(["diff", "--cached", "--name-only", "-z"])
    .toString()
    .split("\0")
    .filter(Boolean),
  changed = staged.length
    ? staged
    : git(["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", "HEAD"])
        .toString()
        .split("\0")
        .filter(Boolean);
assert.deepEqual([...changed].sort(), manifest.files.map((f) => f.file).sort());
assert.ok(changed.every((f) => f.startsWith("zhiqiranxyz/")));
assert.ok(!changed.includes("zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md"));
for (const f of manifest.files)
  if (f.sha256 !== null)
    assert.equal(sha(git(["show", ":" + f.file])), f.sha256, f.file);
for (const file of changed.filter((f) => f.endsWith(".md"))) {
  const text =
    docs.get(file)?.text ?? readFileSync(path.join(root, file), "utf8");
  for (const m of text.matchAll(/\]\((<[^>]+>|[^)]+)\)/g)) {
    const link = m[1].replace(/^<|>$/g, "");
    if (link.startsWith("#") || /^[a-z]+:/i.test(link) || path.isAbsolute(link))
      continue;
    assert.ok(
      existsSync(path.resolve(root, path.dirname(file), link.split("#")[0])),
      file + ":" + link,
    );
  }
}
git(["diff", "--check"]);
git(["diff", "--cached", "--check"]);
writeFileSync(
  path.join(here, "raw-source-digests.json"),
  JSON.stringify(Object.fromEntries(sources), null, 2) + "\n",
);
const result = {
  result: "PASS_LOCAL_META",
  sourceDigest: r.sourceDigest,
  sourceMatchesFinalRunner: true,
  learnTests: 325,
  learnTestFiles: 43,
  newPolicyTests: 12,
  wwwTests: 21,
  httpChecks: 58,
  actualTemporaryGitCommits: 3,
  independentProcessRestart: "PASS_LOCAL_ONLY",
  rollbackState: "PASS_LOCAL_ONLY",
  cloudCalls: 0,
  imageBuild: "NOT_RUN",
  flow: "DISABLED_NOT_RUN",
  distributedCoordination: "NOT_RUN",
  gate: "NOT_RUN",
  documentScope:
    "114-task committed baseline plus this task; parallel 126-task certification planning preserved in worktree and excluded",
  doneTasksInCommittedBaseline: 23,
  nextExecutableTask: "L1-F08-03",
  privateSourcesAndHistoricalEvidence: "UNCHANGED",
  scopeAndLinks: "PASS",
  stagedFileHashes: "PASS",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
