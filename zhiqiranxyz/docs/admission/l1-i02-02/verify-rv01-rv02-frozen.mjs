import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scope = "L1-I02-02/RV01-RV02";
const candidateSha = "f43602ac0fb17a06f15a0f32f41e14ba4979bbf1";
const frozenSha = "605b6093afac8d64799d95b8133d34fb83a75e4634d6e4267063ca9181f10dcc";
const [checkout, mode, ...extra] = process.argv.slice(2);
assert.ok(checkout && (mode === undefined || mode === "--check-gate") && extra.length === 0,
  "Usage: node verify-rv01-rv02-frozen.mjs <candidate-checkout> [--check-gate]");

const entry = fileURLToPath(import.meta.url);
const admission = path.dirname(entry);
const workspace = path.resolve(admission, "../../../..");
const app = path.resolve(checkout, "zhiqiranxyz/apps/learn");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const read = (file) => {
  assert.ok(lstatSync(file).isFile(), `Expected a regular file: ${file}`);
  return readFileSync(file);
};
const git = (args, input) => execFileSync("git", args, {
  cwd: checkout, input, maxBuffer: 128 * 1024 * 1024,
});
const splitNull = (bytes) => bytes.toString().split("\0").filter(Boolean);
const fingerprint = (file) => hash(read(file));
const jsonDigest = (value) => hash(JSON.stringify(value));

const frozenBytes = read(path.join(admission, "rv01-rv02-f43602a-frozen-evidence.json"));
assert.equal(hash(frozenBytes), frozenSha, "Frozen evidence digest");
const frozen = JSON.parse(frozenBytes);
assert.equal(frozen.scope, scope);
assert.equal(frozen.candidateSha, candidateSha);
assert.equal(git(["rev-parse", "--show-toplevel"]).toString().trim(), path.resolve(checkout));
assert.equal(git(["rev-parse", "HEAD"]).toString().trim(), candidateSha, "Candidate HEAD");
assert.equal(git(["rev-parse", "HEAD^{tree}"]).toString().trim(), frozen.gitTree);
assert.equal(git(["rev-parse", "HEAD^"]).toString().trim(), frozen.baseSha);
assert.equal(git(["status", "--porcelain", "--untracked-files=no"]).length, 0,
  "Candidate has tracked changes");
assert.deepEqual(
  splitNull(git(["diff", "--name-only", "-z", frozen.baseSha, candidateSha])),
  frozen.changedPaths,
);

const committed = splitNull(git(["ls-tree", "-r", "-z", candidateSha, "--", ...frozen.inputPaths]))
  .map((line) => {
    const tab = line.indexOf("\t");
    const [, kind, oid] = line.slice(0, tab).split(" ");
    assert.equal(kind, "blob");
    return { file: line.slice(tab + 1), oid };
  })
  .filter(({ file }) => !file.endsWith(".md"))
  .sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
assert.equal(committed.length, frozen.inputCount);
assert.equal(frozen.inputs.length, frozen.inputCount);
assert.equal(jsonDigest(frozen.inputs), frozen.inputDigest);
const objects = git(["cat-file", "--batch"], committed.map(({ oid }) => oid + "\n").join(""));
let offset = 0;
for (const [index, { file, oid }] of committed.entries()) {
  const end = objects.indexOf(10, offset);
  const [found, kind, size] = objects.subarray(offset, end).toString().split(" ");
  assert.equal(found, oid);
  assert.equal(kind, "blob");
  const content = objects.subarray(end + 1, end + 1 + Number(size));
  offset = end + 2 + Number(size);
  const expected = frozen.inputs[index];
  assert.equal(expected.file, file);
  assert.equal(expected.bytes, content.length, file);
  assert.equal(expected.sha256, hash(content), file);
  assert.deepEqual(read(path.join(checkout, file)), content, file);
}
assert.equal(offset, objects.length);
for (const file of splitNull(git(["ls-files", "--others", "--exclude-standard", "-z", "--", ...frozen.inputPaths]))) {
  const expected = frozen.untrackedLocalDiagnosticsExcludedFromCommittedInputSet[file];
  assert.ok(typeof expected === "string", `Unregistered untracked input: ${file}`);
  assert.equal(fingerprint(path.join(checkout, file)), expected, file);
}

const evidence = new Map(frozen.originalEvidence.map(({ path: file, sha256 }) => {
  const bytes = read(path.join(workspace, file));
  assert.equal(hash(bytes), sha256, file);
  return [file, bytes];
}));
const archived = (attempt, file = "receipt.json") =>
  evidence.get(`zhiqiranxyz/docs/execution/learn/L1-I02-02/${attempt}/${file}`);
const routes = JSON.parse(archived("attempt-38"));
const browser = JSON.parse(archived("attempt-39"));
const tests = JSON.parse(archived("attempt-39", "f-targeted-tests.json"));
for (const receipt of [routes, browser, tests]) assert.equal(receipt.candidateSha, candidateSha);
assert.equal(routes.result, "PASS_LOCAL_BROWSER_ONLY");
assert.equal(routes.typeCheck.result, "PASS");
assert.equal(routes.build.result, "PASS");
assert.equal(browser.priorReceiptSha256, hash(archived("attempt-38")));
assert.equal(tests.browserEvidenceSha256, hash(archived("attempt-39")));
assert.equal(tests.scope, scope);
assert.deepEqual(frozen.fTests, { status: tests.status, passed: tests.passedTests,
  failed: tests.failedTests, skipped: tests.skippedTests });
assert.deepEqual(frozen.fTests, { status: "PASS_TARGETED_F_TESTS", passed: 26, failed: 0, skipped: 0 });
const expectedTests = {
  "tests/auth.test.ts": 19,
  "tests/teaching-paths.test.ts": 4,
  "tests/ui/protected-route-cache.test.ts": 1,
  "tests/ui/teaching-permissions.test.tsx": 2,
};
assert.deepEqual(Object.fromEntries(tests.testResults.map(({ file, assertions }) =>
  [file, assertions.length])), expectedTests);
assert.equal(tests.testResults.length, Object.keys(expectedTests).length);
for (const test of tests.testResults) {
  assert.equal(fingerprint(path.join(app, test.file)), test.sha256);
  assert.ok(test.assertions.every(({ status }) => status === "passed"));
}
assert.equal(fingerprint(path.join(app, "vitest.config.ts")), tests.configSha256);
assert.equal(fingerprint(path.join(app, "scripts/fixture-guard.mjs")), tests.networkGuardSha256);

const output = path.join(app, ".output");
const files = routes.build.bundleFiles;
assert.equal(files.length, frozen.build.fileCount);
assert.equal(jsonDigest(files), frozen.build.bundleSha256);
assert.equal(routes.build.bundleSha256, frozen.build.bundleSha256);
assert.equal(browser.candidateOutputBundleSha256, frozen.build.bundleSha256);
assert.deepEqual(
  readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(output, path.join(entry.parentPath, entry.name))).sort(),
  files.map(({ path }) => path).sort(),
);
for (const file of files) assert.equal(fingerprint(path.join(output, file.path)), file.sha256, file.path);

assert.equal(browser.actualRestores, 0);
assert.equal(browser.result, "BLOCKED_BFCACHE_NOT_RESTORED");
const historyChecks = ["teacher-to-learner-history", "learner-to-teacher-history"];
for (const id of historyChecks) {
  const response = routes.checks.find((check) => check.id === id);
  assert.equal(response.result, "PASS");
  assert.equal(response.direct.status, 403);
  assert.equal(response.direct.cache, "private, no-store");
  assert.equal(response.historyHttpStatus, 403);
  assert.equal(response.historyCacheControl, "private, no-store");
  const observation = browser.checks.find((check) => check.id === id);
  assert.equal(observation.pageshowPersisted, false);
  assert.equal(observation.restoredPageLeakCheck, "NOT_RUN");
  assert.deepEqual(observation.bfcacheNotRestoredReasons, ["CacheControlNoStoreHTTPOnlyCookieModified"]);
}
assert.ok(routes.cleanup.startsWith("PASS") && browser.cleanup.startsWith("PASS"));
assert.equal(browser.control.cleanup, "PASS");
assert.equal(routes.externalRequests, 0);
assert.equal(browser.externalRequests, 0);

if (mode === "--check-gate") {
  const gate = JSON.parse(read(path.join(admission, "rv01-rv02-f43602a-f-gate.json")));
  assert.equal(gate.id, "L1-G-F");
  assert.equal(gate.scope, scope);
  assert.equal(gate.candidateSha, candidateSha);
  assert.equal(gate.result, "PASS");
  assert.equal(gate.issuedBy, "Codex");
  assert.equal(gate.authorization.by, "Anray");
  assert.equal(gate.authorization.source, "CURRENT_CONVERSATION");
  assert.ok(Number.isFinite(Date.parse(gate.issuedAt)));
  assert.equal(gate.frozenEvidence.sha256, frozenSha);
  assert.equal(gate.validator.sha256, fingerprint(entry));
  const validationPath = path.join(admission, gate.validation.path);
  assert.equal(fingerprint(validationPath), gate.validation.sha256);
  const validation = JSON.parse(read(validationPath));
  assert.equal(validation.result, "PASS_SCOPED_FROZEN_VALIDATION");
  assert.equal(validation.scope, scope);
  assert.equal(validation.candidateSha, candidateSha);
  assert.equal(validation.frozenEvidenceSha256, frozenSha);
  assert.equal(gate.formalAdmission, "BLOCKED");
  assert.equal(gate.formalRv01Rv02, "NOT_RUN");
  assert.equal(gate.restoredPageLeakAssertion, "NOT_RUN");
  assert.equal(gate.l1Gi, "NOT_RUN");
}
console.log(JSON.stringify({
  result: mode === "--check-gate" ? "PASS_SCOPED_F_GATE_VERIFIED" : "PASS_SCOPED_FROZEN_VALIDATION",
  scope,
  candidateSha,
  frozenEvidenceSha256: frozenSha,
  inputs: committed.length,
  buildFiles: files.length,
  passedTests: tests.passedTests,
  bfcacheRestores: browser.actualRestores,
  restoredPageLeakAssertion: "NOT_RUN",
  formalRv01Rv02: "NOT_RUN",
  l1Gi: "NOT_RUN",
}, null, 2));
