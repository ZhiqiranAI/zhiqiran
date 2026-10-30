import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  sha = (b) => createHash("sha256").update(b).digest("hex"),
  git = (args) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 }),
  base = "3723aec41f2ba0a023d17eb06138d05421a22898";
const checked = JSON.parse(
  execFileSync(process.execPath, [path.join(here, "verify-review.mjs")], {
    encoding: "utf8",
  }),
);
assert.equal(checked.result, "PASS_REVIEW_EVIDENCE_INTEGRITY_ONLY");
assert.equal(checked.gate, "FAIL");
assert.equal(checked.newFullSuiteExecuted, false);
const gate = json("gate.json");
assert.equal(gate.sha, "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9");
assert.equal(gate.admission, "BLOCKED");
assert.equal(gate.realCloudCalls, 0);
assert.equal(gate.productionCredentialsUsed, false);
assert.equal(gate.externalPublication, "NOT_RUN");
assert.equal(gate.otherEightGates, "NOT_RUN");
assert.equal(
  git([
    "diff",
    base,
    "--",
    "zhiqiranxyz/apps/learn/src",
    "zhiqiranxyz/apps/learn/scripts",
    "zhiqiranxyz/apps/learn/tests",
    "zhiqiranxyz/apps/learn/db",
    "zhiqiranxyz/apps/learn/content",
  ]).length,
  0,
);
const old = git([
  "diff",
  "--name-only",
  base,
  "--",
  "zhiqiranxyz/docs/execution/learn",
])
  .toString()
  .trim()
  .split("\n")
  .filter(Boolean);
assert.ok(old.every((f) => f.includes("/L1-G-F/")));
const inputs = json("document-inputs.json"),
  docs = new Map(inputs.documents.map((d) => [d.file, d]));
assert.equal(inputs.reviewBase, base);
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
assert.equal(tasks.filter((t) => t[1] === "x").length, 22);
for (const id of ["01", "03"])
  assert.ok(plan.includes('- [ ] <a id="task-l1-f08-' + id + '"'));
assert.ok(plan.includes('- [x] <a id="task-l1-f08-02"'));
assert.ok(plan.includes('"L1-F08-01":"FIX_REQUIRED"'));
assert.ok(plan.includes('"L1-F08-03":"FIX_REQUIRED"'));
const cards = [
  ...plan.matchAll(
    /^- task_id \/ phase \/ stage：`(L[123]-(?:[FIP]\d{2}|RELEASE)) \/[^\n]+\n[\s\S]*?^- task_status：`(\w+)`/gm,
  ),
];
assert.equal(cards.length, 38);
assert.equal(cards.filter((c) => c[2] === "DONE").length, 7);
assert.equal(cards.filter((c) => c[2] === "FIX_REQUIRED").length, 1);
assert.equal(cards.find((c) => c[1] === "L1-F08")[2], "FIX_REQUIRED");
const gates = plan.split("\n").filter((l) => /^\| L[123]-G-[FIP] \|/.test(l));
assert.equal(gates.length, 9);
assert.equal(
  gates.filter((l) => l.includes("NOT_RUN / NOT_ASSESSED")).length,
  8,
);
assert.ok(
  gates.find((l) => l.startsWith("| L1-G-F | ")).includes("FAIL / BLOCKED"),
);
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
  all = staged.length
    ? staged
    : git(["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", "HEAD"])
        .toString()
        .split("\0")
        .filter(Boolean);
assert.deepEqual([...all].sort(), manifest.files.map((f) => f.file).sort());
assert.ok(
  all.every(
    (f) =>
      f.startsWith("zhiqiranxyz/") &&
      (f.endsWith(".md") || f.includes("/L1-G-F/")),
  ),
);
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
  result: "PASS_AUDIT_INTEGRITY_ONLY",
  gate: "FAIL",
  admission: "BLOCKED",
  candidateSourceSha: gate.sha,
  candidateHash: gate.candidateSha256,
  sourceAndHistoricalEvidenceUnchanged: true,
  packagesReviewed: 8,
  subtasksReviewed: 24,
  atomicL1FDefinitions: 94,
  perAtomicFullPassClaimed: false,
  findings: 3,
  localSqlOperationsReproduced: 2,
  explicitArchiveControls: 2,
  historicalControlledTests: 335,
  newFullSuiteExecuted: false,
  pendingNotRun: 41,
  realTeachingNotRun: 14,
  documentCommittedBaseline: {
    tasks: 114,
    done: 22,
    fixRequired: 2,
    notStarted: 90,
    donePackages: 7,
    fixRequiredPackages: 1,
  },
  otherGatesNotRun: 8,
  realCloudCalls: 0,
  externalPublication: "NOT_RUN",
  parallelPlanning: "PRESERVED_UNCOMMITTED_AND_EXCLUDED",
  nextExecutableTask: "L1-F08-01 repair",
  scopeLinksAndStagedHashes: "PASS",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
