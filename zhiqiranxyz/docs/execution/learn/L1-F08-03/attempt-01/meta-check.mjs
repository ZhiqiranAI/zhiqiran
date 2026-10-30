import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  sha = (b) => createHash("sha256").update(b).digest("hex"),
  read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  git = (args) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const source = "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9",
  initial = "8d978de0d7421d941e0f35547b418b5bdc033bdb";
const current = JSON.parse(
  execFileSync(
    process.execPath,
    [
      path.join(root, "zhiqiranxyz/apps/learn/scripts/freeze-l1-candidate.mjs"),
      path.join(here, "runner"),
    ],
    { encoding: "utf8" },
  ),
);
assert.equal(current.result, "PASS_FROZEN_SOURCE_AND_EVIDENCE_ONLY");
assert.equal(current.sourceSha, source);
assert.equal(current.gate, "NOT_RUN");
const candidate = json("runner/l1-candidate.json"),
  r = json("runner/receipt.json"),
  t = json("runner/vitest.json");
assert.equal(candidate.inputs.length, 617);
assert.equal(candidate.sourceMatchesCommittedTree, true);
assert.equal(r.sha, source);
assert.equal(r.dirty, true);
assert.equal(t.numTotalTests, 335);
assert.equal(t.numPassedTests, 335);
assert.equal(t.testResults.length, 44);
assert.equal(candidate.summary.httpChecks, 58);
assert.equal(candidate.summary.wwwTests, 21);
assert.equal(candidate.summary.newBrowserChecks, 0);
assert.equal(candidate.summary.journeys.length, 6);
assert.deepEqual(json("pending.json"), candidate.pending);
assert.deepEqual(json("rv-f-slices.json").rv, candidate.summary.rv);
assert.equal(candidate.pending.length, 41);
assert.ok(
  candidate.pending.every(
    (p) =>
      p.status === "NOT_RUN" &&
      p.targetTask &&
      p.targetStage &&
      p.missingPrerequisite,
  ),
);
assert.equal(
  candidate.pending.filter((p) => p.sourceTask === "L1-F07-03").length,
  14,
);
assert.equal(candidate.originalEvidence.length, 4);
assert.ok(
  candidate.originalEvidence.every(
    (e) => e.scope === "ORIGINAL_SCOPE_ONLY" && !e.currentRuntimePass,
  ),
);
assert.equal(candidate.releaseScope.deliveryMode, "offline_cohort");
const commandReceipt = JSON.parse(
  read("development-runs/f0803-verify1.log")
    .toString()
    .split("\n")
    .find((l) => l.startsWith('{"result":"PASS_F_CONTROLLED"')),
);
assert.equal(
  commandReceipt.candidate.sha256,
  sha(read("runner/l1-candidate.json")),
);
assert.equal(commandReceipt.candidate.sourceSha, source);
const mutations = json("frozen-mutation-results.json");
assert.equal(mutations.checks.length, 5);
assert.ok(
  mutations.checks.every((c) => c.exit !== 0 && c.result === "FAIL_CLOSED"),
);
assert.equal(mutations.realCloudCalls, 0);
const logs = json("log-format.json");
assert.equal(sha(read(logs.archive)), logs.archiveSha256);
for (const l of logs.logs) {
  assert.equal(sha(read(l.readableFile)), l.readableSha256);
  assert.equal(
    sha(
      execFileSync(
        "tar",
        ["-xOf", path.join(here, logs.archive), l.originalFile],
        { maxBuffer: 32 * 1024 * 1024 },
      ),
    ),
    l.originalSha256,
  );
  if (l.rawPreservedInRunner)
    assert.equal(sha(read(l.originalFile)), l.originalSha256);
}
assert.equal(
  git(["diff", initial, "--", "zhiqiranxyz/apps/learn/content/private"]).length,
  0,
);
const old = git([
  "diff",
  "--name-only",
  initial,
  "--",
  "zhiqiranxyz/docs/execution/learn",
])
  .toString()
  .trim()
  .split("\n")
  .filter(Boolean);
assert.ok(old.every((f) => f.includes("/L1-F08-03/")));
const inputs = json("document-inputs.json"),
  docs = new Map(inputs.documents.map((d) => [d.file, d]));
assert.equal(inputs.sourceSha, source);
assert.equal(docs.size, 7);
for (const d of docs.values()) {
  assert.equal(sha(d.text), d.sha256);
  assert.equal(sha(git(["show", ":" + d.file])), d.sha256);
}
const plan = docs.get(
    "zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md",
  ).text,
  tasks = [
    ...plan.matchAll(
      /^- \[([ x])\] <a id="task-l[123]-(?:[fip]\d{2}|release)-0[123]"/gm,
    ),
  ];
assert.equal(tasks.length, 114);
assert.equal(tasks.filter((t) => t[1] === "x").length, 24);
assert.ok(plan.includes('- [x] <a id="task-l1-f08-03"'));
const cards = [
  ...plan.matchAll(
    /^- task_id \/ phase \/ stage：`(L[123]-(?:[FIP]\d{2}|RELEASE)) \/[^\n]+\n[\s\S]*?^- task_status：`(\w+)`/gm,
  ),
];
assert.equal(cards.length, 38);
assert.equal(cards.filter((c) => c[2] === "DONE").length, 8);
assert.equal(cards.filter((c) => c[2] === "IN_PROGRESS").length, 0);
const gates = plan.split("\n").filter((l) => /^\| L[123]-G-[FIP] \|/.test(l));
assert.equal(gates.length, 9);
assert.ok(gates.every((l) => l.includes("NOT_RUN / NOT_ASSESSED")));
const manifest = json("change-files.json"),
  staged = git(["diff", "--cached", "--name-only", "-z"])
    .toString()
    .split("\0")
    .filter(Boolean);
if (staged.length)
  assert.deepEqual(
    [...staged].sort(),
    [...manifest.evidenceCommitFiles].sort(),
  );
const sourceFiles = git(["diff", "--name-only", "-z", initial, source])
    .toString()
    .split("\0")
    .filter(Boolean),
  all = staged.length
    ? [...new Set([...sourceFiles, ...staged])]
    : git(["diff", "--name-only", "-z", initial, "HEAD"])
        .toString()
        .split("\0")
        .filter(Boolean);
assert.deepEqual([...all].sort(), manifest.files.map((f) => f.file).sort());
assert.ok(all.every((f) => f.startsWith("zhiqiranxyz/")));
assert.ok(!all.includes("zhiqiranxyz/docs/ZhiqiranXYZ平台PRD.md"));
for (const f of manifest.files)
  if (f.sha256 !== null)
    assert.equal(sha(git(["show", ":" + f.file])), f.sha256, f.file);
for (const file of all.filter((f) => f.endsWith(".md"))) {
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
const result = {
  result: "PASS_LOCAL_META",
  sourceSha: source,
  sourceDigest: candidate.sourceDigest,
  candidateSha256: sha(read("runner/l1-candidate.json")),
  committedInputFiles: 617,
  sourceAndEvidenceUnchanged: true,
  learnTests: 335,
  learnTestFiles: 44,
  newClosureTests: 10,
  wwwTests: 21,
  httpChecks: 58,
  newBrowserChecks: 0,
  rvFSlices: 9,
  compositeJourneys: 6,
  pendingL1Obligations: 41,
  originalTeachingCasesNotRun: 14,
  frozenMutationRefusals: 5,
  documentBaselineTasks: 114,
  doneTasks: 24,
  donePackages: 8,
  gate: "NOT_RUN",
  admission: "NOT_ASSESSED",
  realCloudCalls: 0,
  images: "NOT_BUILT",
  externalPublication: "NOT_RUN",
  privateSourcesAndHistoricalEvidence: "UNCHANGED",
  parallelPlanning: "PRESERVED_UNCOMMITTED_AND_EXCLUDED",
  nextExecutableTask: "L1-G-F-review",
  scopeLinksAndFileHashes: "PASS",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
