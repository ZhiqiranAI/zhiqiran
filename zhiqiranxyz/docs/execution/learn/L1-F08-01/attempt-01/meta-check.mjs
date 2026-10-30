import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  app = path.join(root, "zhiqiranxyz/apps/learn"),
  sha = (b) => createHash("sha256").update(b).digest("hex"),
  read = (f) => readFileSync(path.join(here, f)),
  json = (f) => JSON.parse(read(f)),
  git = (args) =>
    execFileSync("git", args, { cwd: root, maxBuffer: 64 * 1024 * 1024 }),
  walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
const r = json("runner/receipt.json");
assert.equal(r.task, "L1-F08-01");
assert.equal(r.result, "PASS_F_CONTROLLED");
assert.equal(r.sha, "d81b95e924d9d62080f7a18ee10c5bd56e909b50");
assert.equal(r.dirty, true);
assert.equal(r.commands.length, 5);
assert.ok(r.commands.every((c) => c.exit === 0));
assert.equal(r.realCloudCalls, 0);
assert.equal(r.gateResult, "NOT_RUN");
const roots = [
    "src",
    "tests",
    "scripts",
    "db",
    "deploy",
    "content",
    "../../packages/core/src/courses",
    "../www/src",
    "../www/scripts",
  ],
  source = roots
    .flatMap((p) => walk(path.join(app, p)))
    .filter((f) => !f.endsWith("routeTree.gen.ts") && !f.endsWith(".md"))
    .sort()
    .map((f) => [path.relative(app, f), sha(readFileSync(f))]);
assert.equal(
  sha(source.map(([f, d]) => f + ":" + d).join("\n")),
  r.sourceDigest,
);
for (const [f, d] of Object.entries(r.configDigests))
  assert.equal(sha(readFileSync(path.join(app, f))), d, f);
assert.equal(
  sha(
    walk(path.join(app, "content"))
      .sort()
      .map((f) => sha(readFileSync(f)))
      .join("\n"),
  ),
  r.fixtureDigest,
);
assert.equal(
  sha(readFileSync(path.join(root, "pnpm-lock.yaml"))),
  r.lockDigest,
);
assert.deepEqual(
  readFileSync(path.join(root, "pnpm-lock.yaml")),
  git(["show", r.sha + ":pnpm-lock.yaml"]),
);
const t = json("runner/vitest.json"),
  w = json("runner/www-vitest.json");
assert.equal(t.numTotalTests, 313);
assert.equal(t.numPassedTests, 313);
assert.equal(t.numFailedTests, 0);
assert.equal(t.numPendingTests, 0);
assert.equal(t.numTodoTests, 0);
assert.equal(t.testResults.length, 42);
assert.equal(w.numPassedTests, 21);
assert.equal(w.numFailedTests, 0);
for (const id of r.assertions.filter((i) => !["F0801-BROWSER"].includes(i)))
  assert.ok(
    t.testResults
      .flatMap((f) => f.assertionResults)
      .some((a) => a.status === "passed" && a.fullName.includes(id)),
    id,
  );
const http = json("http-browser/receipt.json");
assert.equal(http.checks.length, 6);
assert.equal(http.result, "PASS_LOCAL_OPERATIONS_HTTP_BROWSER");
assert.equal(http.externalRequests, 0);
assert.equal(http.realCloudCalls, 0);
assert.equal(http.realIdentityProvider, "NOT_RUN");
assert.equal(http.exportSha256, sha(read("http-browser/personal-data.json")));
const exported = json("http-browser/personal-data.json");
assert.equal(exported.data.goals.length, 1);
assert.equal(exported.data.assets.length, 1);
assert.ok(!JSON.stringify(exported).includes("不可返回其他账号"));
const stdout = read("runner/http.log").toString(),
  legacy = JSON.parse(
    stdout
      .split("\n")
      .find((l) => l.startsWith('{"result":"PASS_FIXTURE_HTTP_ONLY"')),
  );
assert.equal(legacy.checks.length, 44);
assert.ok(stdout.includes("F0702-HTTP PASS_LOCAL_EDITION_HTTP_BROWSER"));
assert.ok(stdout.includes("F0703-HTTP PASS_LOCAL_TEACHING_HTTP_BROWSER"));
assert.ok(stdout.includes("F0801-HTTP PASS_LOCAL_OPERATIONS_HTTP_BROWSER"));
for (const f of [
  "previous-edition-receipt.json",
  "previous-teaching-receipt.json",
]) {
  assert.equal(json("http-browser/" + f).checks.length, 4);
  assert.equal(json("http-browser/" + f).externalRequests, 0);
}
const recoverySource = sha(
  readFileSync(path.join(app, "src/server/recovery.server.ts")),
);
for (const [receipt, folder] of [
  ["restore-receipt.json", "restore-backup"],
  ["daily-receipt.json", "daily-backup"],
]) {
  const a = json("recovery/" + receipt),
    m = json("recovery/" + folder + "/manifest.json");
  assert.equal(a.backupId, m.id);
  assert.equal(m.sourceDigest, recoverySource);
  assert.equal(a.databaseSha256, m.databaseSha256);
  assert.equal(
    sha(read("recovery/" + folder + "/database.bin")),
    m.databaseSha256,
  );
  assert.equal(
    Date.parse(m.expiresAt) - Date.parse(m.createdAt),
    30 * 86400000,
  );
  for (const o of m.objects) {
    assert.equal(sha(read("recovery/" + folder + "/" + o.file)), o.sha256);
    assert.equal(read("recovery/" + folder + "/" + o.file).length, o.size);
  }
}
const restore = json("recovery/restore-receipt.json"),
  authority = json("recovery/restore-authority.json");
assert.equal(restore.authorityHead, authority.head);
assert.equal(sha(JSON.stringify(authority.checkpoint)), authority.head);
for (const key of [
  "deletedAccountAbsent",
  "goalBodyErased",
  "oldRightsSuspended",
  "oldApprovalsSuspended",
  "actualObjectDeletion",
])
  assert.equal(restore[key], true);
assert.equal(restore.performance, "NOT_RUN");
assert.equal(restore.gate, "NOT_RUN");
const journal = json("security-archive/committed/current.json");
assert.equal(sha(JSON.stringify(journal.checkpoint)), journal.head);
assert.equal(json("security-archive/receipt.json").head, journal.head);
assert.ok(
  existsSync(path.join(here, "security-archive/uncertain/pending.json")),
);
assert.ok(
  !JSON.stringify(journal).match(
    /private goal|teacher secret|"user_id"|private.txt/,
  ),
);
const current = json("current-course/receipt.json"),
  cm = json("current-course/backup/manifest.json");
assert.equal(current.result, "PASS_LOCAL_PUBLISHED_CURRENT_RESTORE");
assert.equal(current.publishedCourses, 1);
assert.equal(current.objects, 3);
assert.equal(current.checks.length, 7);
assert.equal(current.sourceDigest, recoverySource);
assert.equal(
  current.databaseSha256,
  sha(read("current-course/backup/database.bin")),
);
assert.equal(
  current.restoredNativeSha256,
  sha(read("current-course/restored-native.bin")),
);
assert.notEqual(current.originalCurrentDigest, current.newCurrentDigest);
assert.equal(
  json("current-course/source-authority.json").checkpoint.current[
    "sample-inquiry"
  ],
  current.originalCurrentDigest,
);
assert.equal(
  json("current-course/new-current-authority.json").checkpoint.current[
    "sample-inquiry"
  ],
  current.newCurrentDigest,
);
for (const o of cm.objects)
  assert.equal(sha(read("current-course/backup/" + o.file)), o.sha256);
for (const f of json("visual-review.json").files)
  assert.equal(sha(read(f.file)), f.sha256);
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
assert.equal(
  git(["diff", r.sha, "--", "zhiqiranxyz/apps/learn/content/private"]).length,
  0,
);
assert.ok(
  git(["diff", "--name-only", r.sha, "--", "zhiqiranxyz/docs/execution/learn"])
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean)
    .every((f) => f.includes("/L1-F08-01/")),
);
const manifest = JSON.parse(
  readFileSync(path.join(app, "content/private/fde-samples/manifest.json")),
);
assert.equal(manifest.files.length, 67);
for (const f of manifest.files)
  assert.equal(
    sha(
      readFileSync(
        path.join(app, "content/private/fde-samples/originals", f.path),
      ),
    ),
    f.sha256,
  );
assert.equal(
  JSON.parse(
    readFileSync(
      path.join(app, "content/private/fde-publication/p-acceptance.json"),
    ),
  ).execution,
  "NOT_RUN",
);
const documentInputs = json("document-inputs.json");
assert.equal(documentInputs.baseSha, r.sha);
assert.equal(documentInputs.documents.length, 8);
const ownDocuments = new Map(documentInputs.documents.map((d) => [d.file, d]));
for (const d of ownDocuments.values()) {
  assert.equal(sha(d.text), d.sha256, d.file);
  assert.equal(
    sha(git(["show", ":" + d.file])),
    d.sha256,
    d.file + " staged input",
  );
}
const plan = ownDocuments.get(
    "zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md",
  ).text,
  tasks = [
    ...plan.matchAll(
      /^- \[([ x])\] <a id="task-l[123]-(?:[fip]\d{2}|release)-0[123]"/gm,
    ),
  ];
assert.equal(tasks.length, 114);
assert.equal(tasks.filter((t) => t[1] === "x").length, 22);
const cards = [
  ...plan.matchAll(
    /^- task_id \/ phase \/ stage：`(L[123]-(?:[FIP]\d{2}|RELEASE)) \/[^\n]+\n[\s\S]*?^- task_status：`(\w+)`/gm,
  ),
];
assert.equal(cards.length, 38);
assert.equal(cards.filter((c) => c[2] === "DONE").length, 7);
assert.equal(cards.filter((c) => c[2] === "IN_PROGRESS").length, 1);
assert.equal(cards.find((c) => c[1] === "L1-F08")[2], "IN_PROGRESS");
const gates = plan.split("\n").filter((l) => /^\| L[123]-G-[FIP] \|/.test(l));
assert.equal(gates.length, 9);
assert.ok(gates.every((l) => l.includes("NOT_RUN / NOT_ASSESSED")));
const changed = git(["diff", "--cached", "--name-only", "-z"])
  .toString()
  .split("\0")
  .filter(Boolean);
const inputManifest = json("change-files.json");
const committedFiles = changed.length
  ? changed
  : git(["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", "HEAD"])
      .toString()
      .split("\0")
      .filter(Boolean);
assert.deepEqual(
  [...committedFiles].sort(),
  inputManifest.files.map((f) => f.file).sort(),
);
for (const f of inputManifest.files) {
  if (f.sha256 !== null)
    assert.equal(sha(git(["show", ":" + f.file])), f.sha256, f.file);
}
assert.ok(changed.every((f) => f.startsWith("zhiqiranxyz/")));
assert.ok(
  changed.every(
    (f) => !f.includes("docs/execution/learn/") || f.includes("/L1-F08-01/"),
  ),
);
for (const file of [
  ...new Set([
    ...changed.filter((f) => f.endsWith(".md")),
    ...walk(here)
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.relative(root, f)),
  ]),
])
  for (const m of (
    ownDocuments.get(file)?.text ?? readFileSync(path.join(root, file), "utf8")
  ).matchAll(/\]\((<[^>]+>|[^)]+)\)/g)) {
    const link = m[1].replace(/^<|>$/g, "");
    if (link.startsWith("#") || /^[a-z]+:/i.test(link) || path.isAbsolute(link))
      continue;
    assert.ok(
      existsSync(path.resolve(root, path.dirname(file), link.split("#")[0])),
      file + ": " + link,
    );
  }
git(["diff", "--check"]);
git(["diff", "--cached", "--check"]);
writeFileSync(
  path.join(here, "raw-source-digests.json"),
  JSON.stringify(Object.fromEntries(source), null, 2) + "\n",
);
const result = {
  result: "PASS_LOCAL_META",
  sourceDigest: r.sourceDigest,
  sourceMatchesFinalRunner: true,
  learnTests: 313,
  learnTestFiles: 42,
  wwwTests: 21,
  httpChecks: 58,
  publishedCurrentRestoreChecks: 7,
  actualPublishedCourses: 1,
  registeredSnapshotObjects: 3,
  originalSourceFilesUnchanged: 67,
  privateEditionsUnchanged: true,
  historicalEvidenceUnchanged: true,
  documentScope:
    "Execution-time 114-task baseline plus this task update; parallel certification expansion excluded",
  documentInputsMatchStaged: true,
  taskCount: 114,
  doneTasks: 22,
  notStartedTasks: 92,
  packageCount: 38,
  donePackages: 7,
  inProgressPackages: 1,
  notStartedPackages: 30,
  gate: "NOT_RUN",
  realCloudCalls: 0,
  realIdentityAndCloud: "NOT_RUN",
  rpoRto: "NOT_RUN",
  nextExecutableTask: "L1-F08-02",
  relativeLinks: "PASS",
  gitDiffCheck: "PASS",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
