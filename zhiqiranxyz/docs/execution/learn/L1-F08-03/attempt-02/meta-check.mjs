import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../..");
const read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  sha = (b) => createHash("sha256").update(b).digest("hex");
const { verifyFrozen } =
  await import("../../../../../apps/learn/scripts/l1-closure.mjs");
const { atomicProofs } =
  await import("../../../../../apps/learn/scripts/l1-atomic.mjs");
const checked = verifyFrozen(path.join(here, "runner")),
  c = json("runner/l1-candidate.json"),
  r = json("runner/receipt.json"),
  t = json("runner/vitest.json"),
  a = json("runner/closure-evidence/atomic.json");
assert.equal(c.sourceSha, "039cd7331af6616e2c1eb9e3745164743489be14");
assert.equal(r.sha, c.sourceSha);
assert.equal(c.sourceDigest, r.sourceDigest);
assert.equal(r.dirty, true);
assert.equal(r.result, "PASS_F_CONTROLLED");
assert.equal(r.realCloudCalls, 0);
assert.equal(t.numPassedTests, 358);
assert.equal(t.numTotalTests, 358);
assert.equal(t.numFailedTests, 0);
assert.equal(t.numPendingTests, 0);
assert.equal(t.numTodoTests, 0);
assert.equal(t.testResults.length, 47);
assert.equal(c.summary.wwwTests, 21);
assert.equal(c.summary.httpChecks, 58);
assert.equal(c.summary.rv.length, 9);
assert.equal(c.summary.journeys.length, 6);
assert.equal(c.summary.newBrowserChecks, 0);
assert.deepEqual(a, atomicProofs(t, r));
assert.deepEqual(a, c.summary.atomic);
assert.equal(a.originalCount, 94);
assert.equal(a.applicableCount, 92);
assert.equal(a.deferredCount, 2);
assert.equal(new Set(a.rows.map((x) => x.assertionId)).size, 94);
assert.equal(
  a.rows.reduce((n, x) => n + x.branches.length, 0),
  209,
);
assert.equal(a.rows.filter((x) => x.status === "PASS_F_CONTROLLED").length, 92);
assert.equal(a.rows.filter((x) => x.status === "NOT_APPLICABLE_L1").length, 2);
assert.equal(a.rows.filter((x) => x.applicability === "L1_PARTIAL").length, 2);
const production = t.testResults.find((f) =>
  f.name.endsWith("/production-operations.test.ts"),
);
assert.equal(production.assertionResults.length, 15);
assert.ok(production.assertionResults.every((x) => x.status === "passed"));
const pending = json("pending.json"),
  delta = json("handoff-delta.json");
assert.deepEqual(pending, c.pending);
assert.equal(pending.length, 49);
assert.ok(pending.every((x) => x.status === "NOT_RUN"));
assert.equal(delta.added.length, 8);
const old = JSON.parse(
  readFileSync(path.join(here, "../attempt-01/pending.json")),
);
assert.equal(old.length, 41);
for (const entry of old)
  assert.deepEqual(
    pending.find((x) => x.assertionId === entry.assertionId),
    entry,
  );
assert.equal(pending.filter((x) => x.sourceTask === "L1-F07-03").length, 14);
assert.equal(pending.filter((x) => x.targetStage === "F").length, 4);
const finding = json("finding-resolutions.json");
assert.equal(finding.status, "CLOSED_F_CONTROLLED");
assert.equal(finding.candidateSha256, sha(read("runner/l1-candidate.json")));
assert.equal(finding.oldGate.result, "FAIL");
assert.deepEqual(finding.newCandidateGate, {
  id: "L1-G-F",
  result: "NOT_RUN",
  admission: "NOT_ASSESSED",
});
const preserved = json("preserved-inputs.json");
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
for (const f of json("document-inputs.json").files)
  assert.equal(
    sha(
      execFileSync("git", ["show", ":" + f.path], {
        cwd: root,
        maxBuffer: 4 * 1024 * 1024,
      }),
    ),
    f.committedTaskSnapshotSha256,
    f.path,
  );
const formats = json("log-format.json");
const whitespace = json("whitespace-check.json");
assert.equal(whitespace.fullCachedCheck.exit, 2);
assert.equal(whitespace.sourceRangeCheck.exit, 0);
assert.equal(whitespace.allOtherStagedFilesCheck.exit, 0);
assert.deepEqual(
  whitespace.rawLogExceptions.map((x) => x.path),
  [
    "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-02/development-runs/earlier-source-pass/www.log",
    "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-02/runner/www.log",
  ],
);
for (const entry of whitespace.rawLogExceptions) {
  const bytes = readFileSync(path.join(root, entry.path));
  assert.equal(sha(bytes), entry.sha256);
  assert.equal(
    bytes.toString().split("\n")[134],
    "[plugin builtin:vite-reporter] ",
  );
}
assert.equal(sha(read(formats.archive)), formats.archiveSha256);
for (const l of formats.logs) {
  assert.equal(sha(read(l.readableFile)), l.readableSha256, l.readableFile);
  assert.equal(
    sha(
      execFileSync(
        "tar",
        ["-xOf", path.join(here, formats.archive), l.originalFile],
        { maxBuffer: 16 * 1024 * 1024 },
      ),
    ),
    l.originalSha256,
    l.originalFile,
  );
  if (l.rawPreservedInRunner)
    assert.equal(sha(read(l.originalFile)), l.originalSha256, l.originalFile);
}
for (const f of json("evidence-files.json"))
  assert.equal(sha(read(f.path)), f.sha256, f.path);
const manifest = json("change-files.json");
assert.ok(manifest.files.every((f) => f.path.startsWith("zhiqiranxyz/")));
assert.ok(!manifest.files.some((f) => f.path.endsWith("平台PRD.md")));
let links = 0;
for (const file of ["review.md", "atomic-applicability.md"])
  for (const m of read(file)
    .toString()
    .matchAll(/\]\(([^)]+)\)/g)) {
    const target = m[1].split("#")[0];
    if (
      !target ||
      target === "./meta-checks.json" ||
      /^[a-z]+:\/\//.test(target) ||
      path.isAbsolute(target)
    )
      continue;
    assert.ok(
      existsSync(path.resolve(here, decodeURIComponent(target))),
      target,
    );
    links++;
  }
const result = {
  result: "PASS_F08_REPAIR_AND_FROZEN_EVIDENCE_ONLY",
  sourceSha: c.sourceSha,
  sourceDigest: c.sourceDigest,
  verificationId: c.verificationId,
  tests: 358,
  testFiles: 47,
  wwwTests: 21,
  httpGroups: 58,
  originalAtomicDefinitions: 94,
  applicablePassed: 92,
  fullyDeferredNotPassed: 2,
  partiallyDeferred: 2,
  branches: 209,
  rv: 9,
  pending: 49,
  originalPendingPreserved: 41,
  originalFilesPreserved: preserved.files.length,
  linksChecked: links,
  rawFrozenLogWhitespaceExceptions: 2,
  GF003: "CLOSED_F_CONTROLLED",
  oldGate: "FAIL/BLOCKED preserved",
  newCandidateGate: "NOT_RUN/NOT_ASSESSED",
  realCloudCalls: 0,
  externalActions: false,
  next: "L1-G-F-review",
  frozenCheck: checked.result,
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
