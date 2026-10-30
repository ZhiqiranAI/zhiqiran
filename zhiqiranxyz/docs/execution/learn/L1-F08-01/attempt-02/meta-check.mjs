import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  app = path.join(root, "zhiqiranxyz/apps/learn");
const read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  hash = (b) => createHash("sha256").update(b).digest("hex");
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
  );
const r = json("runner/receipt.json"),
  t = json("runner/vitest.json"),
  w = json("runner/www-vitest.json");
assert.equal(r.task, "L1-F08-01");
assert.equal(r.result, "PASS_F_CONTROLLED");
assert.equal(r.sha, "63eedbc18560730cdbe980070b4007fcaf6121d6");
assert.equal(r.dirty, true);
assert.equal(r.realCloudCalls, 0);
assert.equal(r.gateResult, "NOT_RUN");
assert.equal(r.commands.length, 5);
assert.ok(r.commands.every((c) => c.exit === 0));
assert.equal(t.numTotalTests, 350);
assert.equal(t.numPassedTests, 350);
assert.equal(t.numFailedTests, 0);
assert.equal(t.numPendingTests, 0);
assert.equal(t.numTodoTests, 0);
assert.equal(t.testResults.length, 45);
assert.equal(w.numPassedTests, 21);
assert.equal(w.numFailedTests, 0);
const scoped = t.testResults.find((f) =>
  f.name.endsWith("/production-operations.test.ts"),
);
assert.equal(scoped.assertionResults.length, 15);
assert.ok(scoped.assertionResults.every((a) => a.status === "passed"));
const roots = [
  "src",
  "tests",
  "scripts",
  "db",
  "deploy",
  "acceptance",
  "content",
  "../../packages/core/src/courses",
  "../www/src",
  "../www/scripts",
];
const inputs = roots
  .flatMap((d) => walk(path.resolve(app, d)))
  .filter((f) => !f.endsWith(".md") && !f.endsWith("routeTree.gen.ts"))
  .sort()
  .map((f) => ({ path: path.relative(app, f), sha256: hash(readFileSync(f)) }));
assert.deepEqual(inputs, json("source-inputs.json"));
assert.equal(
  hash(inputs.map((f) => f.path + ":" + f.sha256).join("\n")),
  r.sourceDigest,
);
for (const [f, h] of Object.entries(r.configDigests))
  assert.equal(hash(readFileSync(path.resolve(app, f))), h, f);
assert.equal(
  hash(readFileSync(path.join(root, "pnpm-lock.yaml"))),
  r.lockDigest,
);
assert.equal(
  hash(
    walk(path.join(app, "content"))
      .sort()
      .map((f) => hash(readFileSync(f)))
      .join("\n"),
  ),
  r.fixtureDigest,
);
const resolutions = json("finding-resolutions.json");
assert.equal(resolutions.currentVerificationId, r.verificationId);
assert.equal(resolutions.sourceDigest, r.sourceDigest);
assert.deepEqual(
  resolutions.findings.map((f) => [f.id, f.status]),
  [
    ["GF-001", "CLOSED_F_CONTROLLED"],
    ["GF-002", "CLOSED_F_CONTROLLED"],
    ["GF-003", "OPEN"],
  ],
);
assert.equal(resolutions.reviewResultUnchanged, "FAIL");
assert.equal(resolutions.admission, "BLOCKED");
assert.equal(resolutions.candidateRefrozen, false);
for (const id of r.assertions.filter((i) => i.startsWith("F0801-R2-")))
  assert.ok(
    scoped.assertionResults.some((a) => a.fullName.includes(id)),
    id,
  );
const injection = json("production-protocol/injection.json"),
  capture = json("production-protocol/backup-protocol.json"),
  restore = json("production-protocol/restore-protocol.json"),
  failed = json("production-protocol/restore-failure.json"),
  daily = json("production-protocol/maintenance.json");
assert.deepEqual(injection.actions, ["delete_goal", "close_account"]);
assert.equal(capture.nativePgTools, "NOT_RUN");
assert.equal(restore.pgToolsTransport, "CONTROLLED_SUBSTITUTE_NOT_REAL_CLI");
for (const k of [
  "lateDeletionReplayed",
  "actualObjectDeletion",
  "nativeDataSnapshot",
])
  assert.equal(restore[k], true);
assert.equal(restore.currentRows, 1);
assert.equal(restore.rights, "FRESH_CONFIRMATION_REQUIRED");
assert.equal(restore.roleAndTlsFacts, "NOT_RUN");
assert.equal(failed.normalRuntimeReads, 0);
assert.equal(failed.markerPreserved, true);
assert.equal(failed.retryRefused, true);
assert.equal(daily.rows.length, 1);
assert.equal(daily.rows[0].attempts, 1);
assert.ok(
  existsSync(
    path.join(here, "production-protocol/unknown-archive/pending.json"),
  ),
);
const http = json("http-browser/receipt.json");
assert.equal(http.verificationId, r.verificationId);
assert.equal(http.checks.length, 6);
assert.equal(http.externalRequests, 0);
assert.equal(http.realCloudCalls, 0);
const log = read("runner/http.log").toString(),
  legacy = JSON.parse(
    log
      .split("\n")
      .find((l) => l.startsWith('{"result":"PASS_FIXTURE_HTTP_ONLY"')),
  );
assert.equal(legacy.verificationId, r.verificationId);
assert.equal(legacy.checks.length, 44);
assert.equal(legacy.realCloudCalls, 0);
for (const marker of [
  "F0702-HTTP PASS_LOCAL_EDITION_HTTP_BROWSER",
  "F0703-HTTP PASS_LOCAL_TEACHING_HTTP_BROWSER",
  "F0801-HTTP PASS_LOCAL_OPERATIONS_HTTP_BROWSER",
])
  assert.ok(log.includes(marker));
assert.equal(hash(read("http-browser/personal-data.json")), http.exportSha256);
// Prior receipts/source material are checked as immutable Git blobs, without relabelling their old result for current source.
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
for (const f of json("document-inputs.json").files) {
  const body = execFileSync("git", ["show", ":" + f.path], {
    cwd: root,
    maxBuffer: 4 * 1024 * 1024,
  });
  assert.equal(hash(body), f.committedTaskSnapshotSha256, f.path);
}
const manifest = json("evidence-files.json");
for (const f of manifest) assert.equal(hash(read(f.path)), f.sha256, f.path);
// Validate repository-relative links only in newly delivered docs; historical/external references retain their original scope.
let links = 0;
const docs = [
  path.join(here, "review.md"),
  path.join(app, "deploy/operations-runbook.md"),
];
for (const file of docs)
  for (const m of readFileSync(file, "utf8").matchAll(/\]\(([^)]+)\)/g)) {
    const p = m[1].split("#")[0];
    if (!p || /^[a-z]+:\/\//.test(p) || p.startsWith("/")) continue;
    // This checked output is created only after all other assertions succeed.
    if (p === "./meta-checks.json") continue;
    assert.ok(
      existsSync(path.resolve(path.dirname(file), decodeURIComponent(p))),
      p,
    );
    links++;
  }
const changed = json("change-files.json");
assert.ok(changed.files.every((f) => f.path.startsWith("zhiqiranxyz/")));
assert.ok(!changed.files.some((f) => f.path.endsWith("平台PRD.md")));
const result = {
  result: "PASS_LOCAL_REPAIR_META_ONLY",
  task: "L1-F08-01",
  verificationId: r.verificationId,
  sourceDigest: r.sourceDigest,
  tests: 350,
  testFiles: 45,
  newProtocolTests: 15,
  wwwTests: 21,
  httpGroups: 58,
  originalFilesUnchanged: preserved.files.length,
  linksChecked: links,
  findings: {
    "GF-001": "CLOSED_F_CONTROLLED",
    "GF-002": "CLOSED_F_CONTROLLED",
    "GF-003": "OPEN",
  },
  gate: "FAIL/BLOCKED",
  realCloudCalls: 0,
  next: "L1-F08-03 repair",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
