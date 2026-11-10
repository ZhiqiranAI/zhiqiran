import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  lstatSync,
  copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash } from "node:crypto";
import { validateTestReport, suites } from "./stage-policy.mjs";
import { atomicProofs, atomicHandoffs } from "./l1-atomic.mjs";
export const app = fileURLToPath(new URL("../", import.meta.url));
export const contract = JSON.parse(
  readFileSync(new URL("../acceptance/l1-closure.json", import.meta.url)),
);
export const hash = (b) => createHash("sha256").update(b).digest("hex");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function rvProofs(report) {
  return contract.rv.map((rv) => ({
    id: rv.id,
    status: "PASS_F_CONTROLLED",
    proofs: rv.proofs.map(([file, selector]) => {
      const result = report.testResults?.find((f) =>
        f.name.replaceAll("\\", "/").endsWith("/" + file),
      );
      const matches = result?.assertionResults?.filter((a) =>
        a.fullName.startsWith(selector),
      );
      if (!matches?.length || matches.some((a) => a.status !== "passed"))
        throw Error("MISSING_RV_PROOF:" + rv.id + ":" + selector);
      return { file, selector, tests: matches.map((a) => a.fullName) };
    }),
    realValidation: "NOT_RUN",
  }));
}
export function pendingList(teaching) {
  if (
    teaching.execution !== "NOT_RUN" ||
    teaching.externalAuthorization !== "NOT_GRANTED" ||
    teaching.cases?.length !== 14 ||
    new Set(teaching.cases.map((c) => c.id)).size !== 14 ||
    teaching.cases.some(
      (c) =>
        c.execution !== "NOT_RUN" ||
        c.evidence?.length ||
        c.operator !== null ||
        c.reviewer !== null,
    )
  )
    throw Error("TEACHING_STATUS_CHANGED");
  const base = contract.rv.flatMap((rv) =>
    ["I", "P"].map((stage) => ({
      assertionId: rv.id + "-" + stage,
      sourceTask: "L1-F08-03",
      targetStage: stage,
      targetTask: stage === "I" ? "L1-I02-02" : "L1-P02-03",
      status: "NOT_RUN",
      missingPrerequisite: rv.missing,
    })),
  );
  return [
    ...base,
    ...contract.obligations.map((o) => ({
      assertionId: o.id,
      sourceTask: "L1-F08-03",
      targetStage: o.targetStage,
      targetTask: o.targetTask,
      status: "NOT_RUN",
      missingPrerequisite: o.missingPrerequisite,
    })),
    ...teaching.cases.map((c) => ({
      assertionId: c.id,
      sourceTask: "L1-F07-03",
      targetStage: "P",
      targetTask: "L1-P02-02",
      status: c.execution,
      missingPrerequisite: c.requiredEvidence,
      definition: c,
    })),
    ...atomicHandoffs(),
  ];
}
export function validateRun(
  {
    receipt,
    tests,
    www,
    http,
    edition,
    teaching,
    operations,
    recovery,
    atomic,
  },
  expected,
) {
  if (
    receipt.task !== "L1-F08" ||
    receipt.result !== "PASS_F_CONTROLLED" ||
    receipt.stage !== "F" ||
    receipt.adapterMode !== "fixture" ||
    receipt.realCloudCalls !== 0 ||
    receipt.gateResult !== "NOT_RUN" ||
    receipt.sha !== expected.sha ||
    receipt.sourceDigest !== expected.sourceDigest ||
    !receipt.verificationId
  )
    throw Error("NOT_CURRENT_L1_RUN");
  if (!same(receipt.releaseScope, "L1-offline-candidate-controlled"))
    throw Error("RELEASE_SCOPE_CHANGED");
  if (
    !same(receipt.assertions, suites.F["L1-F08"].assertions) ||
    receipt.suiteDigest !== hash(JSON.stringify(suites.F["L1-F08"]))
  )
    throw Error("INCOMPLETE_PACKAGE_ASSERTIONS");
  if (
    !same(
      receipt.commands.map((c) => c.label),
      ["check", "test", "build", "http", "www"],
    ) ||
    receipt.commands.some((c) => c.exit !== 0 || c.signal)
  )
    throw Error("INCOMPLETE_RUN_COMMANDS");
  const count = validateTestReport(tests, expected.testFiles);
  if (receipt.testCount !== count) throw Error("TEST_COUNT_MISMATCH");
  validateTestReport(www, expected.wwwFiles);
  for (const id of [
    "L1-F02",
    "L1-F03",
    "L1-F04",
    "L1-F05",
    "L1-F06",
    "L1-F07",
    "L1-F08",
  ]) {
    const suite = suites.F[id];
    if (!suite?.files?.length) throw Error("MISSING_L1_SUITE:" + id);
    validateTestReport(tests, suite.files);
  }
  const lines = http.split("\n"),
    main = JSON.parse(
      lines.find((l) => l.startsWith('{"result":"PASS_FIXTURE_HTTP_ONLY"')) ??
        "null",
    );
  if (
    main?.realCloudCalls !== 0 ||
    main.checks?.length !== 44 ||
    main.verificationId !== receipt.verificationId
  )
    throw Error("STALE_HTTP_RUN");
  for (const [r, result, n] of [
    [edition, "PASS_LOCAL_EDITION_HTTP_BROWSER", 4],
    [teaching, "PASS_LOCAL_TEACHING_HTTP_BROWSER", 4],
    [operations, "PASS_LOCAL_OPERATIONS_HTTP_BROWSER", 6],
  ]) {
    if (
      r.result !== result ||
      r.externalRequests !== 0 ||
      r.realCloudCalls !== 0 ||
      r.checks?.length !== n ||
      r.verificationId !== receipt.verificationId
    )
      throw Error("STALE_JOURNEY_RECEIPT");
  }
  if (
    teaching.teacherTrial !== "NOT_RUN" ||
    operations.realIdentityProvider !== "NOT_RUN"
  )
    throw Error("INFLATED_EXTERNAL_ACCEPTANCE");
  if (
    recovery.result !== "PASS_LOCAL_ACTUAL_RESTORE" ||
    recovery.verificationId !== receipt.verificationId ||
    [
      "deletedAccountAbsent",
      "goalBodyErased",
      "oldRightsSuspended",
      "oldApprovalsSuspended",
      "actualObjectDeletion",
    ].some((k) => recovery[k] !== true) ||
    recovery.performance !== "NOT_RUN" ||
    recovery.gate !== "NOT_RUN"
  )
    throw Error("MISSING_RESTRICTIVE_RECOVERY");
  const originalAtomic = atomicProofs(tests, receipt);
  if (!same(atomic, originalAtomic))
    throw Error("MISSING_CURRENT_ATOMIC_EVIDENCE");
  return {
    testCount: count,
    wwwTests: www.numTotalTests,
    httpChecks: 58,
    rv: rvProofs(tests),
    atomic: originalAtomic,
    journeys: [
      "authoring-review-current",
      "class-invitation-staged-delivery",
      "role-specific-reading-projection",
      "approved-originals-HEAD-Range-ZIP",
      "D02-V0-M04-D06-branch-D16-originals",
      "account-lifecycle-and-restrictive-restore",
    ],
    newBrowserChecks: 0,
  };
}
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
  );
export function runtimeDigest(directory = app) {
  return hash(
    [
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
    ]
      .flatMap((p) => walk(path.join(directory, p)))
      .filter((f) => !f.endsWith(".md") && !f.endsWith("routeTree.gen.ts"))
      .sort()
      .map((f) => path.relative(directory, f) + ":" + hash(readFileSync(f)))
      .join("\n"),
  );
}
export function committedInputs(root, sha, paths) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error("INVALID_SOURCE_SHA");
  const git = (args) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
  const files = git(["ls-tree", "-r", "--name-only", "-z", sha, "--", ...paths])
    .toString()
    .split("\0")
    .filter(Boolean)
    .filter((f) => !f.endsWith(".md"));
  if (!files.length) throw Error("EMPTY_CANDIDATE_INPUTS");
  if (
    git(["ls-files", "--others", "--exclude-standard", "-z", "--", ...paths])
      .toString()
      .split("\0")
      .filter((f) => f && !f.endsWith(".md")).length
  )
    throw Error("UNCOMMITTED_CANDIDATE_INPUTS");
  return files.sort().map((file) => {
    const current = path.join(root, file);
    if (!lstatSync(current).isFile()) throw Error("NONREGULAR_CANDIDATE_INPUT");
    const bytes = readFileSync(current);
    if (hash(bytes) !== hash(git(["show", sha + ":" + file])))
      throw Error("SOURCE_NOT_COMMITTED:" + file);
    return { file, bytes: bytes.length, sha256: hash(bytes) };
  });
}
export function captureEvidence(output) {
  const files = {
    edition: ".artifacts/edition-http/receipt.json",
    teaching: ".artifacts/teaching-http/receipt.json",
    operations: ".artifacts/f0801-http/receipt.json",
    recovery: ".artifacts/f0801-recovery/restore-receipt.json",
    roleZip: ".artifacts/teaching-http/D16-selected-sixteen.zip",
    personalExport: ".artifacts/f0801-http/personal-data.json",
    www: "../www/.artifacts/f0301/vitest.json",
  };
  mkdirSync(path.join(output, "closure-evidence"), { recursive: true });
  const result = {};
  for (const [key, source] of Object.entries(files)) {
    const file =
      "closure-evidence/" + key + (key === "roleZip" ? ".zip" : ".json");
    const bytes = readFileSync(path.join(app, source));
    copyFileSync(path.join(app, source), path.join(output, file));
    result[key] = { file, sha256: hash(bytes) };
  }
  const atomic = atomicProofs(
    JSON.parse(readFileSync(path.join(output, "vitest.json"))),
    JSON.parse(readFileSync(path.join(output, "receipt.json"))),
  );
  const file = "closure-evidence/atomic.json";
  const bytes = JSON.stringify(atomic, null, 2) + "\n";
  writeFileSync(path.join(output, file), bytes, { flag: "wx" });
  result.atomic = { file, sha256: hash(bytes) };
  return result;
}
export function freeze(directory) {
  const read = (file) => readFileSync(path.join(directory, file)),
    json = (file) => JSON.parse(read(file));
  const receipt = json("receipt.json"),
    root = path.resolve(app, "../../..");
  const sha = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  const evidence = {};
  for (const [key, ref] of Object.entries(receipt.closureEvidence ?? {})) {
    if (
      !ref.file.startsWith("closure-evidence/") ||
      ref.file.includes("..") ||
      hash(read(ref.file)) !== ref.sha256
    )
      throw Error("EVIDENCE_DIGEST_MISMATCH");
    evidence[key] = ref.file.endsWith(".zip") ? read(ref.file) : json(ref.file);
  }
  const expected = {
    sha,
    sourceDigest: runtimeDigest(),
    testFiles: [
      ...walk(path.join(app, "src")),
      ...walk(path.join(app, "tests")),
    ]
      .filter(
        (f) =>
          /\.test\.tsx?$/.test(f) &&
          !/(?:integration|performance)(?:\/|\.test)/.test(f),
      )
      .map((f) => path.relative(app, f)),
    wwwFiles: walk(path.join(root, "zhiqiranxyz/apps/www/src"))
      .filter((f) => /\.test\.tsx?$/.test(f))
      .map((f) => path.relative(path.join(app, "../www"), f)),
  };
  const summary = validateRun(
    {
      receipt,
      tests: json("vitest.json"),
      www: evidence.www,
      http: read("http.log").toString(),
      ...evidence,
    },
    expected,
  );
  for (const [file, digest] of Object.entries(receipt.configDigests))
    if (hash(readFileSync(path.join(app, file))) !== digest)
      throw Error("CONFIG_CHANGED");
  if (
    hash(readFileSync(path.join(root, "pnpm-lock.yaml"))) !== receipt.lockDigest
  )
    throw Error("LOCK_CHANGED");
  if (
    hash(evidence.roleZip) !== evidence.teaching.package?.sha256 ||
    hash(read(receipt.closureEvidence.personalExport.file)) !==
      evidence.operations.exportSha256
  )
    throw Error("DELIVERY_BYTES_CHANGED");
  const inputPaths = [
    "zhiqiranxyz/apps/learn/src",
    "zhiqiranxyz/apps/learn/tests",
    "zhiqiranxyz/apps/learn/scripts",
    "zhiqiranxyz/apps/learn/db",
    "zhiqiranxyz/apps/learn/deploy",
    "zhiqiranxyz/apps/learn/acceptance",
    "zhiqiranxyz/apps/learn/content",
    "zhiqiranxyz/apps/learn/package.json",
    "zhiqiranxyz/apps/learn/vite.config.ts",
    "zhiqiranxyz/apps/learn/vitest.config.ts",
    "zhiqiranxyz/apps/learn/vitest.real.config.ts",
    "zhiqiranxyz/apps/learn/tsconfig.json",
    "zhiqiranxyz/apps/www/src",
    "zhiqiranxyz/apps/www/scripts",
    "zhiqiranxyz/apps/www/package.json",
    "zhiqiranxyz/apps/www/vite.config.ts",
    "zhiqiranxyz/apps/www/vitest.config.ts",
    "zhiqiranxyz/apps/www/tsconfig.json",
    "zhiqiranxyz/packages",
    "zhiqiranxyz/package.json",
    "zhiqiranxyz/tsconfig.base.json",
    "zhiqiranxyz/turbo.json",
    "tsconfig.json",
    "zhiqiran-shared",
    "tooling",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "package.json",
    "turbo.json",
    ".github",
  ];
  const inputs = committedInputs(root, sha, inputPaths);
  const definitions = JSON.parse(
      readFileSync(
        path.join(app, "content/private/fde-publication/p-acceptance.json"),
      ),
    ),
    pending = pendingList(definitions);
  const originalEvidence = [
    "L1-F08-01/attempt-02/runner/vitest.json",
    "L1-F01-01/attempt-01/assertions.md",
    "L1-F01-01/attempt-01/baseline.md",
    "L1-F01-01/attempt-01/source-criteria.md",
    "L1-F01-01/attempt-01/review.md",
    "L1-F01-02/attempt-01/review.md",
    "L1-F01-02/attempt-01/handoffs.md",
    "L1-F01-03/attempt-01/review.md",
  ].map((file) => ({
    file: "zhiqiranxyz/docs/execution/learn/" + file,
    sha256: hash(
      readFileSync(path.join(root, "zhiqiranxyz/docs/execution/learn", file)),
    ),
    scope: "ORIGINAL_SCOPE_ONLY",
    currentRuntimePass: false,
  }));
  const bundleFiles = [
    "receipt.json",
    "vitest.json",
    "http.log",
    "check.log",
    "test.log",
    "build.log",
    "www.log",
    ...Object.values(receipt.closureEvidence).map((r) => r.file),
  ].map((file) => ({ file, sha256: hash(read(file)) }));
  const result = {
    version: 1,
    result: "FROZEN_F_CANDIDATE_ONLY",
    sourceSha: sha,
    sourceDigest: receipt.sourceDigest,
    verificationId: receipt.verificationId,
    runnerDirty: receipt.dirty,
    sourceMatchesCommittedTree: true,
    releaseScope: contract.releaseScope,
    summary,
    pending,
    originalEvidence,
    inputPaths,
    inputs,
    inputDigest: hash(JSON.stringify(inputs)),
    bundleFiles,
    gate: { id: "L1-G-F", result: "NOT_RUN", admission: "NOT_ASSESSED" },
    externalActions: false,
    images: "NOT_BUILT",
    nextExecutableTask: "L1-G-F-review",
  };
  const body = JSON.stringify(result, null, 2) + "\n";
  writeFileSync(path.join(directory, "l1-candidate.json"), body, {
    flag: "wx",
  });
  return {
    result: result.result,
    file: "l1-candidate.json",
    sha256: hash(body),
    sourceSha: sha,
    sourceDigest: result.sourceDigest,
  };
}

export function verifyFrozen(directory) {
  const candidate = JSON.parse(
    readFileSync(path.join(directory, "l1-candidate.json")),
  );
  if (
    candidate.result !== "FROZEN_F_CANDIDATE_ONLY" ||
    !same(candidate.releaseScope, contract.releaseScope) ||
    candidate.gate.result !== "NOT_RUN" ||
    candidate.externalActions !== false
  )
    throw Error("FROZEN_SCOPE_CHANGED");
  const root = path.resolve(app, "../../.."),
    git = (args) =>
      execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
  git(["merge-base", "--is-ancestor", candidate.sourceSha, "HEAD"]);
  const changes = git([
    "diff",
    "--name-only",
    "-z",
    candidate.sourceSha,
    "HEAD",
    "--",
    ...candidate.inputPaths,
  ])
    .toString()
    .split("\0")
    .filter((f) => f && !f.endsWith(".md"));
  if (changes.length) throw Error("FROZEN_CANDIDATE_SUPERSEDED");
  if (
    runtimeDigest() !== candidate.sourceDigest ||
    hash(
      JSON.stringify(
        committedInputs(root, candidate.sourceSha, candidate.inputPaths),
      ),
    ) !== candidate.inputDigest
  )
    throw Error("FROZEN_SOURCE_CHANGED");
  for (const f of [
    ...candidate.bundleFiles,
    ...candidate.originalEvidence.map((f) => ({ ...f, original: true })),
  ]) {
    const file = f.original
      ? path.join(root, f.file)
      : path.join(directory, f.file);
    if (hash(readFileSync(file)) !== f.sha256)
      throw Error("FROZEN_EVIDENCE_CHANGED:" + f.file);
  }
  const readJson = (file) =>
    JSON.parse(readFileSync(path.join(directory, file)));
  const receipt = readJson("receipt.json"),
    proof = {};
  for (const [key, ref] of Object.entries(receipt.closureEvidence ?? {})) {
    if (
      !ref.file.startsWith("closure-evidence/") ||
      ref.file.includes("..") ||
      hash(readFileSync(path.join(directory, ref.file))) !== ref.sha256
    )
      throw Error("FROZEN_EVIDENCE_CHANGED");
    proof[key] =
      key === "roleZip"
        ? readFileSync(path.join(directory, ref.file))
        : readJson(ref.file);
  }
  const recomputed = validateRun(
    {
      receipt,
      tests: readJson("vitest.json"),
      www: proof.www,
      http: readFileSync(path.join(directory, "http.log"), "utf8"),
      ...proof,
    },
    {
      sha: candidate.sourceSha,
      sourceDigest: runtimeDigest(),
      testFiles: [
        ...walk(path.join(app, "src")),
        ...walk(path.join(app, "tests")),
      ]
        .filter(
          (f) =>
            /\.test\.tsx?$/.test(f) &&
            !/(?:integration|performance)(?:\/|\.test)/.test(f),
        )
        .map((f) => path.relative(app, f)),
      wwwFiles: walk(path.join(app, "../www/src"))
        .filter((f) => /\.test\.tsx?$/.test(f))
        .map((f) => path.relative(path.join(app, "../www"), f)),
    },
  );
  if (
    !same(candidate.summary, recomputed) ||
    candidate.verificationId !== receipt.verificationId ||
    candidate.sourceDigest !== receipt.sourceDigest
  )
    throw Error("FROZEN_SUMMARY_CHANGED");
  const original = JSON.parse(
    readFileSync(
      path.join(app, "content/private/fde-publication/p-acceptance.json"),
    ),
  );
  if (!same(candidate.pending, pendingList(original)))
    throw Error("FROZEN_PENDING_CHANGED");
  return {
    result: "PASS_FROZEN_SOURCE_AND_EVIDENCE_ONLY",
    sourceSha: candidate.sourceSha,
    sourceDigest: candidate.sourceDigest,
    rvSlices: candidate.summary.rv.length,
    pending: candidate.pending.length,
    gate: "NOT_RUN",
    externalActions: false,
  };
}
