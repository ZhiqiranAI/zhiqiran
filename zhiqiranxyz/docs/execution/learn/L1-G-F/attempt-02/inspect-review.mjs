import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  app = path.join(root, "zhiqiranxyz/apps/learn");
const read = (f) => readFileSync(path.join(root, f)),
  hash = (b) => createHash("sha256").update(b).digest("hex"),
  json = (f) => JSON.parse(read(f));
const write = (name, value) =>
  writeFileSync(path.join(here, name), JSON.stringify(value, null, 2) + "\n");
const runner = "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-02/runner/";
const { verifyFrozen } =
  await import("../../../../../apps/learn/scripts/l1-closure.mjs");
const { originalDefinitions, atomicProofs } =
  await import("../../../../../apps/learn/scripts/l1-atomic.mjs");
const integrity = verifyFrozen(path.join(root, runner));
const candidate = json(runner + "l1-candidate.json"),
  receipt = json(runner + "receipt.json"),
  tests = json(runner + "vitest.json"),
  atomic = json(runner + "closure-evidence/atomic.json");
assert.equal(candidate.sourceSha, "039cd7331af6616e2c1eb9e3745164743489be14");
assert.equal(candidate.inputs.length, 630);
assert.equal(receipt.testCount, 358);
assert.equal(candidate.summary.wwwTests, 21);
assert.equal(candidate.summary.httpChecks, 58);
const fresh = JSON.parse(readFileSync(path.join(here, "targeted/vitest.json")));
assert.equal(fresh.success, true);
assert.equal(fresh.numTotalTests, 33);
assert.equal(fresh.numPassedTests, 33);
assert.equal(fresh.numFailedTests, 0);
assert.equal(fresh.numPendingTests, 0);
assert.equal(fresh.numTodoTests, 0);
assert.equal(fresh.testResults.length, 4);
const ts = createRequire(path.join(app, "package.json"))("typescript"),
  walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
const names = [
    "runtimeDatabase",
    "configuredProductionDatabase",
    "createProductionSecurityArchive",
    "createOperationsMaintenance",
    "createRecoveryService",
    "createPostgresRecoveryPort",
    "createProductionOperations",
  ],
  calls = [];
for (const f of [
  ...walk(path.join(app, "src")),
  ...walk(path.join(app, "scripts")),
].filter((f) => /\.(?:tsx?|mjs)$/.test(f))) {
  const text = readFileSync(f, "utf8"),
    tree = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true);
  function visit(n) {
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      names.includes(n.expression.text)
    )
      calls.push({
        symbol: n.expression.text,
        file: path.relative(root, f),
        line: tree.getLineAndCharacterOfPosition(n.getStart(tree)).line + 1,
        args: n.arguments.map((a) => a.getText(tree)),
        testOrFixture: /\.test\.|fixture-|smoke\.mjs$/.test(f),
      });
    ts.forEachChild(n, visit);
  }
  visit(tree);
}
const factory = calls.filter(
  (c) =>
    c.symbol === "configuredProductionDatabase" &&
    c.file.endsWith("/workspace.server.ts"),
);
assert.equal(factory.length, 2);
assert.ok(factory.some((c) => c.args.length === 0));
assert.ok(factory.some((c) => c.args[0] === "ports"));
for (const symbol of [
  "createOperationsMaintenance",
  "createRecoveryService",
  "createPostgresRecoveryPort",
]) {
  const c = calls.filter((c) => c.symbol === symbol && !c.testOrFixture);
  assert.equal(c.length, 1);
  assert.ok(c[0].file.endsWith("/production-operations.server.ts"));
}
assert.equal(
  calls.filter(
    (c) => c.symbol === "createProductionSecurityArchive" && !c.testOrFixture,
  ).length,
  2,
);
const entry = read(
  "zhiqiranxyz/apps/learn/scripts/production-operations.mjs",
).toString();
assert.ok(
  entry.indexOf("validateProduction(process.env)") <
    entry.indexOf(
      'await import("../.output/package-worker/operations-admin.mjs")',
    ),
);
assert.ok(
  read("zhiqiranxyz/apps/learn/scripts/worker.config.mjs")
    .toString()
    .includes('"operations-admin"'),
);
assert.ok(
  read("zhiqiranxyz/apps/learn/src/server/platform/database.server.ts")
    .toString()
    .includes("after !== before && !driver.securityArchive"),
);
const productionFiles = [
  "src/server/workspace.server.ts",
  "src/server/platform/production-database.server.ts",
  "src/server/platform/database.server.ts",
  "scripts/security-archive.mjs",
  "scripts/production-policy.mjs",
  "src/server/operations-config.server.ts",
  "src/server/production-operations.server.ts",
  "src/server/postgres-recovery.server.ts",
  "scripts/production-operations.mjs",
  "scripts/worker.config.mjs",
  "db/initialization/permissions.sql",
  "deploy/Dockerfile",
  "deploy/units.json",
].map((f) => ({
  file: "zhiqiranxyz/apps/learn/" + f,
  sha256: hash(read("zhiqiranxyz/apps/learn/" + f)),
}));
const frozen = new Map(candidate.inputs.map((f) => [f.file, f.sha256]));
for (const f of productionFiles) assert.equal(f.sha256, frozen.get(f.file));
write("source-inspection.json", {
  sourceSha: candidate.sourceSha,
  sourceDigest: candidate.sourceDigest,
  calls,
  reviewedFiles: productionFiles,
  defaultRuntimeArchiveInjection: true,
  productionMaintenanceCalls: 1,
  productionRecoveryCalls: 1,
  productionPostgresDriverCalls: 1,
  archiveGuardPreserved: true,
  entryBeforeTransportGuard: true,
  realServicesExecuted: false,
});
const definitions = originalDefinitions(
  read("zhiqiranxyz/docs/execution/learn/L1-F01-01/attempt-01/assertions.md"),
);
assert.equal(definitions.length, 94);
assert.deepEqual(atomic, atomicProofs(tests, receipt));
const deferred = new Set(["AC-OPS-02.L1-F08.01", "AC-OPS-02.L1-F08.02"]),
  partial = new Set(["AC-COURSE-04.L1-F03.02", "AC-COURSE-05.L1-F08.02"]);
const rows = definitions.map((d) => {
  const a = atomic.rows.find((a) => a.assertionId === d.assertionId);
  assert.ok(a);
  for (const key of Object.keys(d)) assert.equal(a[key], d[key]);
  assert.equal(
    a.applicability,
    deferred.has(d.assertionId)
      ? "DEFERRED_L2"
      : partial.has(d.assertionId)
        ? "L1_PARTIAL"
        : "L1",
  );
  assert.equal(
    a.status,
    deferred.has(d.assertionId) ? "NOT_APPLICABLE_L1" : "PASS_F_CONTROLLED",
  );
  for (const f of a.implementation)
    assert.equal(f.sha256, frozen.get("zhiqiranxyz/apps/learn/" + f.file));
  for (const b of a.branches)
    for (const p of b.proofs) {
      assert.equal(p.status, "passed");
      assert.equal(
        p.testSourceSha256,
        frozen.get("zhiqiranxyz/apps/learn/" + p.file),
      );
    }
  return {
    ...a,
    reviewDisposition: deferred.has(d.assertionId)
      ? "ACCEPT_ORIGINAL_ID_WITH_L2_HANDOFF"
      : partial.has(d.assertionId)
        ? "ACCEPT_L1_SLICE_KEEP_DEFERRED_PART"
        : "ACCEPT_CURRENT_F_PROOF",
    scopeReview: deferred.has(d.assertionId)
      ? "Frozen baseline L1-offline / L2 personal progress; retain NOT_RUN L2-F08-01"
      : partial.has(d.assertionId)
        ? "Frozen baseline L1 current files/publication, later personal attempts or media/subtitles; not a complete later-stage pass"
        : "Original L1 functional predicate, precise current cases and implementation bytes reviewed",
  };
});
assert.equal(
  rows.reduce((n, r) => n + r.branches.length, 0),
  209,
);
assert.equal(rows.filter((r) => r.status === "PASS_F_CONTROLLED").length, 92);
write("atomic-review.json", {
  sourceSha: candidate.sourceSha,
  verificationId: candidate.verificationId,
  originalCount: 94,
  applicableScopedPass: 92,
  fullyApplicable: 90,
  partiallyApplicable: 2,
  fullyDeferredNotPassed: 2,
  branches: 209,
  notClaimed94FullPass: true,
  rows,
});
const pending = candidate.pending,
  old = json(
    "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/pending.json",
  );
assert.equal(pending.length, 49);
assert.equal(old.length, 41);
for (const p of old)
  assert.deepEqual(
    pending.find((x) => x.assertionId === p.assertionId),
    p,
  );
assert.ok(pending.every((p) => p.status === "NOT_RUN"));
assert.equal(pending.filter((p) => p.targetStage === "F").length, 4);
const teaching = json(
  "zhiqiranxyz/apps/learn/content/private/fde-publication/p-acceptance.json",
);
assert.equal(teaching.cases.length, 14);
assert.ok(
  teaching.cases.every(
    (c) =>
      c.execution === "NOT_RUN" &&
      c.operator === null &&
      c.reviewer === null &&
      c.evidence.length === 0,
  ),
);
write("handoff-review.json", {
  count: 49,
  original41Unchanged: true,
  notPlatformTotal: true,
  teachingCases: 14,
  allNotRun: true,
  additions: pending.filter(
    (x) => !old.some((p) => p.assertionId === x.assertionId),
  ),
  pending,
});
const oldMatrix = json(
  "zhiqiranxyz/docs/execution/learn/L1-G-F/attempt-01/delivery-matrix.json",
);
const refresh = (ref) => ({ ...ref, sha256: hash(read(ref.file)) });
const matrix = {
  candidateSourceSha: candidate.sourceSha,
  packages: oldMatrix.packages.map((p) => ({
    ...p,
    state:
      p.id === "L1-F01" ? "PASS_DOCUMENT_SCOPE_ONLY" : "PASS_CURRENT_F_SCOPE",
    historicalReceiptsNotRebound: true,
  })),
  subtaskMatrix: oldMatrix.subtaskMatrix.map((p) => {
    const evidence = p.evidence.map(refresh),
      implementation = p.implementation.map(refresh);
    if (p.id === "L1-F08-01")
      evidence.push(
        refresh({
          file: "zhiqiranxyz/docs/execution/learn/L1-F08-01/attempt-02/review.md",
        }),
      );
    if (p.id.startsWith("L1-F08-"))
      evidence.push(
        refresh({
          file: "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-02/review.md",
        }),
      );
    return {
      ...p,
      reviewScope: p.id.startsWith("L1-F01-")
        ? "DOCUMENT_SCOPE_ONLY"
        : "CURRENT_F_ONLY",
      currentDisposition: "DONE",
      evidence,
      implementation,
      historicalResultNotRebound: true,
    };
  }),
  currentRuntime: {
    verificationId: candidate.verificationId,
    tests: 358,
    files: 47,
    www: 21,
    http: 58,
  },
  reviewOnly: true,
};
assert.equal(matrix.packages.length, 8);
assert.equal(matrix.subtaskMatrix.length, 24);
write("delivery-matrix.json", matrix);
const findings = [
  {
    id: "GF-001",
    result: "CLOSED_F_REVIEWED",
    basis:
      "Default runtime factory injects archive; guarded local real-policy delete/close, locking and UNKNOWN cases passed",
  },
  {
    id: "GF-002",
    result: "CLOSED_F_REVIEWED",
    basis:
      "Non-test composition, PostgreSQL protocol driver and guarded administrative CLI exist; local native bytes plus controlled tool transport cover restart/replay/quarantine",
  },
  {
    id: "GF-003",
    result: "CLOSED_F_REVIEWED",
    basis:
      "All 94 IDs individually retained; 90 full L1, 2 partial, 2 deferred; 209 exact branch mappings and new frozen whole-suite evidence checked",
  },
];
write("finding-resolutions.json", {
  previousReview: "../attempt-01/gate.json",
  oldGateUnchanged: true,
  findings,
  newBlockingFindings: [],
  scope: "F_CONTROLLED_ONLY",
});
write("candidate-review.json", {
  ...integrity,
  candidateFile: runner + "l1-candidate.json",
  candidateSha256: hash(read(runner + "l1-candidate.json")),
  candidateEvidenceSha: "a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4",
  inputs: 630,
  verificationId: candidate.verificationId,
  frozenTestCount: 358,
  currentTargetedTests: 33,
  newFullSuiteExecuted: false,
});
const gate = {
  version: 1,
  id: "L1-G-F",
  stage: "F",
  reviewStatus: "COMPLETE",
  result: "PASS",
  sha: candidate.sourceSha,
  candidateSourceSha: candidate.sourceSha,
  candidateSourceDigest: candidate.sourceDigest,
  candidateEvidenceSha: "a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4",
  candidateFile: "../../L1-F08-03/attempt-02/runner/l1-candidate.json",
  candidateSha256: hash(read(runner + "l1-candidate.json")),
  admission: "READY",
  candidateDisposition: "ACCEPTED_FOR_G_F_ONLY",
  reason: "APPLICABLE_L1_F_IMPLEMENTATION_AND_EVIDENCE_REVIEWED",
  closedFindings: findings.map((f) => f.id),
  unresolvedBlockingFindings: [],
  originalAtomicDefinitions: 94,
  applicableScopedPass: 92,
  fullyDeferredNotPassed: 2,
  partiallyDeferred: 2,
  pendingNotRun: 49,
  reviewer: "Codex local acceptance review; not an independent human signoff",
  reviewedAt: "2026-10-31 Asia/Shanghai",
  reviewBaseSha: "a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4",
  sourceUnchangedSinceFreeze: true,
  currentTargetedTests: 33,
  newFullSuiteExecuted: false,
  frozenControlledResults: {
    learn: 358,
    testFiles: 47,
    www: 21,
    httpGroups: 58,
    verificationId: candidate.verificationId,
  },
  nextExecutableTask: "L2-F09-01",
  realCloudCalls: 0,
  productionCredentialsUsed: false,
  externalPublication: "NOT_RUN",
  otherEightGates: "NOT_RUN",
  courseGates: "NOT_RUN",
  limitations: [
    "L1 offline F only; not real environment/deployment/performance/teaching acceptance",
    "I prerequisite satisfied only; separate environment admission and authorization remain required",
    "L2-F09-01 F may start; no L2 implementation or execution performed by this review",
  ],
};
write("gate.json", gate);
console.log(
  JSON.stringify({
    result: "PASS_LOCAL_GATE_REVIEW",
    gate: "PASS",
    admission: "READY",
    sourceSha: gate.sha,
    closedFindings: 3,
    atomicRows: 94,
    applicableScopedPass: 92,
    deferredNotPassed: 2,
    pending: 49,
    freshTargetedTests: 33,
    realCloudCalls: 0,
    next: "L2-F09-01",
  }),
);
