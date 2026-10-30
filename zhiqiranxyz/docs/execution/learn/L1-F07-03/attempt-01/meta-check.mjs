import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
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
const receipt = json("runner/receipt.json"),
  whole = json("package-runner/receipt.json");
for (const [r, task] of [
  [receipt, "L1-F07-03"],
  [whole, "L1-F07"],
]) {
  assert.equal(r.task, task);
  assert.equal(r.result, "PASS_F_CONTROLLED");
  assert.equal(r.gateResult, "NOT_RUN");
  assert.equal(r.realCloudCalls, 0);
  assert.equal(r.commands.length, 5);
  assert.ok(r.commands.every((c) => c.exit === 0));
}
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
];
const source = roots
  .flatMap((p) => walk(path.join(app, p)))
  .filter((f) => !f.endsWith("routeTree.gen.ts") && !f.endsWith(".md"))
  .sort()
  .map((f) => [path.relative(app, f), sha(readFileSync(f))]);
for (const r of [receipt, whole]) {
  assert.equal(
    sha(source.map(([f, d]) => f + ":" + d).join("\n")),
    r.sourceDigest,
  );
  for (const [file, digest] of Object.entries(r.configDigests))
    assert.equal(sha(readFileSync(path.join(app, file))), digest, file);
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
}
assert.deepEqual(
  readFileSync(path.join(root, "pnpm-lock.yaml")),
  git(["show", receipt.sha + ":pnpm-lock.yaml"]),
);
for (const dir of ["runner", "package-runner"]) {
  const t = json(dir + "/vitest.json"),
    w = json(dir + "/www-vitest.json");
  assert.equal(t.numTotalTests, 288);
  assert.equal(t.numPassedTests, 288);
  assert.equal(t.numFailedTests, 0);
  assert.equal(t.numPendingTests, 0);
  assert.equal(t.numTodoTests, 0);
  assert.equal(t.testResults.length, 38);
  assert.equal(w.numPassedTests, 21);
  assert.equal(w.numFailedTests, 0);
  const lines = read(dir + "/http.log")
      .toString()
      .split("\n"),
    http = JSON.parse(
      lines.find((l) => l.startsWith('{"result":"PASS_FIXTURE_HTTP_ONLY"')),
    );
  assert.equal(http.checks.length, 44);
  assert.ok(
    lines.some((l) => l.includes("F0702-HTTP PASS_LOCAL_EDITION_HTTP_BROWSER")),
  );
  assert.ok(
    lines.some((l) =>
      l.includes("F0703-HTTP PASS_LOCAL_TEACHING_HTTP_BROWSER"),
    ),
  );
}
const tests = json("runner/vitest.json");
for (const id of receipt.assertions.filter(
  (i) => !["F0703-HTTP", "F0703-BROWSER"].includes(i),
))
  assert.ok(
    tests.testResults
      .flatMap((r) => r.assertionResults)
      .some((a) => a.status === "passed" && a.fullName.includes(id)),
    id,
  );
const base = path.join(app, "content/private/fde-samples"),
  raw = readFileSync(path.join(base, "manifest.json")),
  manifest = JSON.parse(raw);
assert.equal(manifest.scope, "SOURCE_IMPORT_ONLY");
assert.equal(manifest.files.length, 67);
for (const f of manifest.files) {
  const b = readFileSync(path.join(base, "originals", f.path));
  assert.equal(sha(b), f.sha256);
  assert.equal(b.length, f.size);
  assert.equal(f.rights.publication, "NOT_AUTHORIZED");
  assert.equal(f.rights.download, "NOT_APPROVED");
}
for (const dir of [
  "zhiqiranxyz/apps/learn/content/private/fde-samples",
  "zhiqiranxyz/apps/learn/content/private/fde-edition",
])
  assert.equal(
    git(["diff", receipt.sha, "--", dir]).length,
    0,
    dir + " historical bytes unchanged",
  );
assert.ok(
  git([
    "diff",
    "--name-only",
    receipt.sha,
    "--",
    "zhiqiranxyz/docs/execution/learn",
  ])
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean)
    .every((f) => f.includes("/L1-F07-03/")),
);
const parent = path.join(app, "content/private/fde-edition"),
  parentRaw = readFileSync(path.join(parent, "edition.json")),
  parentGen = readFileSync(path.join(parent, "generated.json"));
const renderer = sha(
    readFileSync(path.join(app, "scripts/render-course-document.py")),
  ),
  parentRecipe = sha(
    Buffer.concat([
      parentRaw,
      Buffer.from(renderer),
      Buffer.from(
        sha(
          readFileSync(path.join(app, "src/server/sample-edition.server.ts")),
        ),
      ),
    ]),
  );
assert.equal(JSON.parse(parentGen).recipeDigest, parentRecipe);
const parentDigest = sha(Buffer.concat([Buffer.from(parentRecipe), parentGen])),
  privateRoot = path.join(app, "content/private/fde-publication"),
  cfgRaw = readFileSync(path.join(privateRoot, "publication.json")),
  cfg = JSON.parse(cfgRaw),
  generated = JSON.parse(
    readFileSync(path.join(privateRoot, "generated.json")),
  );
assert.equal(cfg.sourceManifestDigest, sha(raw));
assert.equal(cfg.rights, "UNKNOWN_RELEASE_RIGHTS");
assert.equal(cfg.scope, "LOCAL_CONTROLLED_ONLY");
assert.equal(cfg.pages.length, 95);
assert.equal(new Set(cfg.pages.map((p) => p.day + p.page)).size, 95);
for (const [day, count] of [
  ["D02", 33],
  ["D06", 32],
  ["D16", 30],
]) {
  const pages = cfg.pages.filter((p) => p.day === day);
  assert.equal(pages.length, count);
  assert.equal(
    pages.reduce((n, p) => n + p.minutes, 0),
    420,
  );
}
for (const p of cfg.pages) {
  assert.equal(
    manifest.files.find((f) => f.id === p.sourceFileId).sha256,
    p.sourceSha256,
  );
  for (const [f, d] of [
    [p.screenFile, p.screenSha256],
    [p.notesFile, p.notesSha256],
  ])
    assert.equal(sha(readFileSync(path.join(privateRoot, f))), d);
}
const recipe = sha(
  Buffer.concat([
    cfgRaw,
    Buffer.from(parentDigest),
    Buffer.from(renderer),
    Buffer.from(
      sha(
        readFileSync(path.join(app, "src/server/sample-publication.server.ts")),
      ),
    ),
  ]),
);
assert.equal(generated.recipeDigest, recipe);
assert.equal(generated.files.length, 27);
for (const f of generated.files) {
  const b = readFileSync(path.join(privateRoot, f.file));
  assert.equal(sha(b), f.sha256);
  assert.equal(b.length, f.size);
  assert.equal(b.subarray(0, 5).toString(), "%PDF-");
  assert.ok(f.sourceBlocks.length > 0);
}
const native = json("orchestration/native/edition-receipt.json");
assert.equal(native.editionDigest, recipe);
assert.equal(native.resources.length, 62);
assert.equal(native.reviews.length, 41);
assert.equal(Object.keys(native.sessions).length, 6);
assert.equal(native.externalServiceCalls, 0);
let nativePages = 0;
for (const r of native.reviews) {
  assert.ok(r.pageCount > 0 && r.pageCount <= 12);
  for (let n = 1; n <= r.pageCount; n++) {
    assert.equal(
      read(`orchestration/native/${r.assetId}-${r.bindingId}-page-${n}.png`)
        .subarray(0, 8)
        .toString("hex"),
      "89504e470d0a1a0a",
    );
    nativePages++;
  }
}
assert.equal(nativePages, 143);
const lists = native.resources.filter((r) => r.assetId.endsWith("file-list"));
assert.equal(lists.length, 9);
for (const r of lists) {
  assert.equal(sha(read("file-lists/" + r.fileName)), r.sha256);
  if (r.classification === "learner")
    assert.ok(
      !/教师讲义|教师备注|R01|d02-m04/.test(
        read("file-lists/" + r.fileName).toString(),
      ),
    );
}
const visual = json("pdf-visual/receipt.json");
assert.equal(visual.sourceRecipeDigest, recipe);
assert.equal(visual.pdfFiles, 27);
assert.equal(visual.slidePages, 96);
assert.equal(visual.readingPages, 25);
assert.equal(visual.totalPages, 121);
assert.equal(visual.contacts.length, 37);
for (const c of visual.contacts) {
  assert.equal(sha(read("pdf-visual/" + c.file)), c.sha256);
  for (const p of c.pages)
    assert.equal(
      sha(read("orchestration/native/" + path.basename(p.file))),
      p.sha256,
    );
}
const reviewed = json("visual-review.json");
assert.equal(reviewed.pages, 121);
assert.equal(reviewed.realTeacherTrial, "NOT_RUN");
for (const f of reviewed.images) assert.equal(sha(read(f.file)), f.sha256);
const rehearse = json("orchestration/rehearsal/receipt.json");
assert.equal(rehearse.result, "PASS_LOCAL_TEACHING_REHEARSAL");
assert.equal(rehearse.files.length, 93);
assert.equal(rehearse.packages.length, 10);
assert.equal(rehearse.publicationRecipeDigest, recipe);
assert.equal(rehearse.actualTeachingMinutes, null);
assert.equal(rehearse.realToolCalls, 0);
assert.equal(rehearse.gates, "NOT_RUN");
for (const z of rehearse.packages) {
  const file = path.join(here, "orchestration/rehearsal", z.file);
  assert.equal(sha(readFileSync(file)), z.sha256);
  const m = JSON.parse(
    execFileSync("/usr/bin/unzip", ["-p", file, "manifest.json"]),
  );
  assert.equal(m.files.length, z.inputs.length);
  assert.ok(m.files.length > 0 && m.files.length <= 16);
  for (const f of m.files) {
    assert.equal(
      sha(execFileSync("/usr/bin/unzip", ["-p", file, f.name])),
      f.sha256,
    );
    assert.equal(f.distribution.scope, "LOCAL_CONTROLLED_ONLY");
    assert.equal(f.distribution.rights, "UNKNOWN_RELEASE_RIGHTS");
    assert.equal(f.distribution.editionDigest, recipe);
    if (z.role === "learner")
      assert.equal(f.distribution.classification, "learner");
  }
}
const browser = json("http-browser/receipt.json");
assert.equal(browser.checks.length, 4);
assert.equal(browser.externalRequests, 0);
assert.equal(browser.teacherTrial, "NOT_RUN");
assert.equal(
  sha(read("http-browser/D16-selected-sixteen.zip")),
  browser.package.sha256,
);
assert.equal(browser.package.files.length, 16);
const freeze = json("p-freeze.json");
assert.equal(freeze.result, "FROZEN_DEFINITION_ONLY");
assert.equal(freeze.publicationRecipeDigest, recipe);
assert.equal(
  freeze.planDigest,
  sha(readFileSync(path.join(privateRoot, "p-acceptance.json"))),
);
assert.equal(freeze.files.length, 62);
assert.equal(freeze.plan.cases.length, 14);
assert.ok(
  freeze.plan.cases.every(
    (c) =>
      c.execution === "NOT_RUN" &&
      c.operator === null &&
      c.reviewer === null &&
      c.scheduledAt === null &&
      !c.evidence.length,
  ),
);
assert.ok(Object.values(freeze.courseGates).every((v) => v === "NOT_RUN"));
for (const k of [
  "candidateSha",
  "imageDigest",
  "environmentDigest",
  "realBudgetApproval",
  "rightsConfirmation",
  "namedContentOwner",
])
  assert.equal(freeze.admission[k], null);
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
const plan = readFileSync(
    path.join(root, "zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md"),
    "utf8",
  ),
  tasks = [
    ...plan.matchAll(
      /^- \[([ x])\] <a id="task-l[123]-(?:[fip]\d{2}|release)-0[123]"/gm,
    ),
  ];
assert.equal(tasks.length, 114);
assert.equal(tasks.filter((t) => t[1] === "x").length, 21);
const cards = [
  ...plan.matchAll(
    /^- task_id \/ phase \/ stage：`(L[123]-(?:[FIP]\d{2}|RELEASE)) \/[^\n]+\n[\s\S]*?^- task_status：`(\w+)`/gm,
  ),
];
assert.equal(cards.length, 38);
assert.equal(cards.filter((c) => c[2] === "DONE").length, 7);
assert.equal(cards.filter((c) => c[2] === "IN_PROGRESS").length, 0);
assert.equal(cards.find((c) => c[1] === "L1-F07")[2], "DONE");
const gates = plan.split("\n").filter((l) => /^\| L[123]-G-[FIP] \|/.test(l));
assert.equal(gates.length, 9);
assert.ok(gates.every((l) => l.includes("NOT_RUN / NOT_ASSESSED")));
const changed = [
  ...new Set(
    [
      ...git(["ls-files", "-m", "-o", "--exclude-standard", "-z"])
        .toString()
        .split("\0"),
      ...git(["diff", "--cached", "--name-only", "-z"]).toString().split("\0"),
    ].filter(Boolean),
  ),
];
assert.ok(changed.every((f) => f.startsWith("zhiqiranxyz/")));
assert.ok(
  changed.every(
    (f) => !f.includes("docs/execution/learn/") || f.includes("/L1-F07-03/"),
  ),
);
const docs = [
  ...new Set([
    ...changed.filter(
      (f) => f.endsWith(".md") && !f.includes("/fde-samples/originals/"),
    ),
    ...walk(here)
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.relative(root, f)),
  ]),
];
for (const file of docs)
  for (const m of readFileSync(path.join(root, file), "utf8").matchAll(
    /\]\((<[^>]+>|[^)]+)\)/g,
  )) {
    const link = m[1].replace(/^<|>$/g, "");
    if (link.startsWith("#") || /^[a-z]+:/i.test(link) || path.isAbsolute(link))
      continue;
    const local = path.resolve(root, path.dirname(file), link.split("#")[0]);
    if (!existsSync(local)) {
      // Verbatim teacher notes retain source-relative bibliography, displayed as
      // inert text by SafeMarkdown. Resolve against the SHA-pinned source, never
      // silently accept a broken or unimported reference.
      const page = cfg.pages.find(
        (p) =>
          path.resolve(privateRoot, p.notesFile) === path.resolve(root, file),
      );
      assert.ok(page, file + ": " + link);
      const origin = manifest.files.find((f) => f.id === page.sourceFileId);
      const originFile = path.join(base, "originals", origin.path);
      assert.ok(readFileSync(originFile, "utf8").includes(m[0]));
      const target = path.resolve(path.dirname(originFile), link.split("#")[0]);
      assert.ok(existsSync(target), file + ": " + link);
      assert.ok(
        manifest.files.some(
          (f) => path.resolve(base, "originals", f.path) === target,
        ),
      );
    }
  }
git(["diff", "--check"]);
git(["diff", "--cached", "--check"]);
writeFileSync(
  path.join(here, "raw-source-digests.json"),
  JSON.stringify(Object.fromEntries(source), null, 2) + "\n",
);
const result = {
  result: "PASS_LOCAL_META",
  sourceDigest: receipt.sourceDigest,
  sourceMatchesBothFinalRunners: true,
  learnTests: 288,
  learnTestFiles: 38,
  wwwTests: 21,
  httpChecks: 52,
  independentNativeBindings: 41,
  nativePages: 143,
  pdfFiles: 27,
  pdfPages: 121,
  sourcePages: 95,
  extraR01Pages: 1,
  originalSourceFilesUnchanged: 67,
  parentEditionUnchanged: true,
  resources: 62,
  bindings: 93,
  roleFileLists: 9,
  actualRoleZips: 10,
  pDefinitionCases: 14,
  actualRealTeaching: "NOT_RUN",
  taskCount: 114,
  doneTasks: 21,
  notStartedTasks: 93,
  packageCount: 38,
  donePackages: 7,
  inProgressPackages: 0,
  notStartedPackages: 31,
  gate: "NOT_RUN",
  realCloudCalls: 0,
  nextExecutableTask: "L1-F08-01",
  historicalEvidenceUnchanged: true,
  relativeLinks: "PASS",
  gitDiffCheck: "PASS",
};
writeFileSync(
  path.join(here, "meta-checks.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(JSON.stringify(result));
