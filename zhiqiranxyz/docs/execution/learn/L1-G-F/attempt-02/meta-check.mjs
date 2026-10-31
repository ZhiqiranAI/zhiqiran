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
  hash = (b) => createHash("sha256").update(b).digest("hex"),
  git = (args) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const checks = JSON.parse(
  execFileSync(process.execPath, [path.join(here, "verify-review.mjs")], {
    encoding: "utf8",
  }),
);
assert.equal(checks.gate, "PASS");
assert.equal(checks.currentTargetedTests, 33);
assert.equal(checks.newFullSuiteExecuted, false);
const gate = json("gate.json"),
  base = "a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4";
assert.equal(gate.reviewedAt, "2026-10-31 Asia/Shanghai");
assert.equal(gate.reviewBaseSha, base);
assert.equal(gate.nextExecutableTask, "L2-F09-01");
assert.equal(gate.result, "PASS");
assert.equal(gate.admission, "READY");
assert.equal(gate.otherEightGates, "NOT_RUN");
assert.equal(gate.courseGates, "NOT_RUN");
assert.equal(gate.realCloudCalls, 0);
assert.equal(gate.productionCredentialsUsed, false);
assert.equal(gate.externalPublication, "NOT_RUN");
const { verifyFrozen } =
  await import("../../../../../apps/learn/scripts/l1-closure.mjs");
const frozen = verifyFrozen(
  path.resolve(here, "../../L1-F08-03/attempt-02/runner"),
);
assert.equal(frozen.sourceSha, gate.sha);
assert.equal(frozen.pending, 49);
const codeRoots = [
  "zhiqiranxyz/apps/learn/src",
  "zhiqiranxyz/apps/learn/scripts",
  "zhiqiranxyz/apps/learn/tests",
  "zhiqiranxyz/apps/learn/acceptance",
  "zhiqiranxyz/apps/learn/db",
  "zhiqiranxyz/apps/learn/deploy",
  "zhiqiranxyz/apps/learn/content",
];
assert.equal(
  git(["diff", "--name-only", "-z", base, "--", ...codeRoots])
    .toString()
    .split("\0")
    .filter((f) => f && !f.endsWith(".md")).length,
  0,
);
const preserved = json("preserved-inputs.json");
assert.equal(preserved.baseSha, base);
assert.equal(preserved.scope, "ORIGINAL_SCOPE_ONLY");
const blobs = execFileSync("git", ["hash-object", "--stdin-paths"], {
  cwd: root,
  input: preserved.files.map((f) => f.path).join("\n") + "\n",
  encoding: "utf8",
  maxBuffer: 4 * 1024 * 1024,
})
  .trim()
  .split("\n");
assert.deepEqual(
  blobs,
  preserved.files.map((f) => f.gitBlob),
);
const docs = json("document-inputs.json");
assert.equal(docs.reviewBase, base);
assert.equal(docs.documents.length, 7);
const docText = new Map();
for (const d of docs.documents) {
  const b = git(["show", ":" + d.file]);
  assert.equal(hash(b), d.sha256, d.file);
  docText.set(d.file, b.toString());
}
const plan = docText.get("zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md");
const tasks = [
  ...plan.matchAll(
    /^- \[([ x])\] <a id="task-l[123]-(?:[fip]\d{2}|release)-0[123]"/gm,
  ),
];
assert.equal(tasks.length, 114);
assert.equal(tasks.filter((t) => t[1] === "x").length, 24);
const cards = [
  ...plan.matchAll(
    /^- task_id \/ phase \/ stage：`(L[123]-(?:[FIP]\d{2}|RELEASE)) \/[^\n]+\n[\s\S]*?^- task_status：`(\w+)`/gm,
  ),
];
assert.equal(cards.length, 38);
assert.equal(cards.filter((c) => c[2] === "DONE").length, 8);
assert.equal(cards.filter((c) => c[2] === "FIX_REQUIRED").length, 0);
const tool = plan.split("#### L2-F09：")[1].split("#### L2-F10：")[0];
assert.ok(
  tool.includes("task_status：`NOT_STARTED`；stage_admission：`READY`"),
);
const gates = plan.split("\n").filter((l) => /^\| L[123]-G-[FIP] \|/.test(l));
assert.equal(gates.length, 9);
assert.equal(
  gates.filter((l) => l.includes("NOT_RUN / NOT_ASSESSED")).length,
  8,
);
assert.ok(
  gates.find((l) => l.startsWith("| L1-G-F | ")).includes("PASS / READY"),
);
const dep = json("targeted/dependency-recovery.json"),
  lock = readFileSync(path.join(root, "pnpm-lock.yaml"), "utf8");
assert.equal(dep.version, "0.3.14");
assert.ok(lock.includes(dep.integrity));
assert.equal(dep.networkCalls, 0);
assert.equal(dep.lockOrManifestChanged, false);
assert.equal(
  git([
    "diff",
    base,
    "--",
    "pnpm-lock.yaml",
    "zhiqiranxyz/apps/learn/package.json",
  ]).length,
  0,
);
const initial = json("targeted/initial-vitest.json");
assert.equal(initial.success, false);
assert.equal(initial.numPassedTests, 18);
assert.ok(
  initial.testResults.some((f) =>
    f.message?.includes("Cannot find package '@electric-sql/pglite'"),
  ),
);
const logs = json("log-format.json");
assert.equal(hash(read(logs.archive)), logs.archiveSha256);
for (const l of logs.logs) {
  assert.equal(hash(read(l.file)), l.readableSha256, l.file);
  assert.equal(
    hash(
      execFileSync("tar", ["-xOf", path.join(here, logs.archive), l.file], {
        maxBuffer: 16 * 1024 * 1024,
      }),
    ),
    l.originalSha256,
    l.file,
  );
}
for (const f of json("evidence-files.json"))
  assert.equal(hash(read(f.path)), f.sha256, f.path);
const manifest = json("change-files.json");
assert.ok(
  manifest.files.every(
    (f) =>
      f.path.startsWith("zhiqiranxyz/") &&
      (f.path.endsWith(".md") || f.path.includes("/L1-G-F/attempt-02/")),
  ),
);
assert.ok(!manifest.files.some((f) => f.path.endsWith("平台PRD.md")));
let links = 0;
for (const file of manifest.files.filter((f) => f.path.endsWith(".md"))) {
  const text =
    docText.get(file.path) ?? readFileSync(path.join(root, file.path), "utf8");
  for (const m of text.matchAll(/\]\((<[^>]+>|[^)]+)\)/g)) {
    const target = m[1].replace(/^<|>$/g, "").split("#")[0];
    if (
      !target ||
      /^[a-z]+:/i.test(target) ||
      path.isAbsolute(target) ||
      target === "./meta-checks.json"
    )
      continue;
    assert.ok(
      existsSync(path.resolve(root, path.dirname(file.path), target)),
      file.path + ":" + target,
    );
    links++;
  }
}
git(["diff", "--check"]);
git(["diff", "--cached", "--check"]);
const result = {
  result: "PASS_LOCAL_G_F_REVIEW_INTEGRITY_ONLY",
  gate: "PASS",
  admission: "READY",
  reviewedSourceSha: gate.sha,
  candidateSha256: gate.candidateSha256,
  sourceAndOldEvidenceUnchanged: true,
  preservedOldFiles: preserved.files.length,
  reviewedPackages: 8,
  reviewedSubtasks: 24,
  originalAtomicRows: 94,
  applicableScopedPass: 92,
  fullyDeferredNotPassed: 2,
  partiallyDeferred: 2,
  branches: 209,
  pendingNotRun: 49,
  original41Preserved: true,
  teachingCasesNotRun: 14,
  freshTargetedTests: 33,
  frozenWholeSuiteTests: 358,
  newWholeSuiteExecuted: false,
  documentBaselineTasks: 114,
  doneTasks: 24,
  otherGatesNotRun: 8,
  linksChecked: links,
  dependencyRestoredOffline: true,
  realCloudCalls: 0,
  externalPublication: "NOT_RUN",
  next: "L2-F09-01",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
