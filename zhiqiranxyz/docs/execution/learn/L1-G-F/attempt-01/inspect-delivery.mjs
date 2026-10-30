import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, "../../../../../.."),
  app = path.join(root, "zhiqiranxyz/apps/learn"),
  require = createRequire(path.join(app, "package.json")),
  ts = require("typescript"),
  hash = (b) => createHash("sha256").update(b).digest("hex");
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
  );
const symbols = [
    "createRealDatabase",
    "createFileSecurityArchive",
    "createOperationsMaintenance",
    "createRecoveryService",
    "applyIdentityEvent",
  ],
  calls = [];
for (const file of [
  ...walk(path.join(app, "src")),
  ...walk(path.join(app, "scripts")),
  ...walk(path.join(app, "tests")),
].filter((f) => /\.(?:tsx?|mjs)$/.test(f))) {
  const text = readFileSync(file, "utf8"),
    tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  function visit(n) {
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      symbols.includes(n.expression.text)
    )
      calls.push({
        symbol: n.expression.text,
        file: path.relative(root, file),
        line: tree.getLineAndCharacterOfPosition(n.getStart(tree)).line + 1,
        args: n.arguments.map((a) => a.getText(tree)),
        testOrFixture: /\/tests\/|\.test\.|fixture-|smoke\.mjs$/.test(file),
      });
    ts.forEachChild(n, visit);
  }
  visit(tree);
}
const runtime = calls.filter(
  (c) =>
    c.symbol === "createRealDatabase" &&
    c.file.endsWith("/workspace.server.ts"),
);
assert.equal(runtime.length, 1);
assert.deepEqual(runtime[0].args, ["mode"]);
const prodMaintenance = calls.filter(
    (c) => c.symbol === "createOperationsMaintenance" && !c.testOrFixture,
  ),
  prodRecovery = calls.filter(
    (c) => c.symbol === "createRecoveryService" && !c.testOrFixture,
  ),
  archives = calls.filter(
    (c) => c.symbol === "createFileSecurityArchive" && !c.testOrFixture,
  );
assert.equal(prodMaintenance.length, 0);
assert.equal(prodRecovery.length, 0);
assert.equal(archives.length, 0);
const candidate = JSON.parse(
    readFileSync(
      path.join(
        root,
        "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/runner/l1-candidate.json",
      ),
    ),
  ),
  report = JSON.parse(
    readFileSync(
      path.join(
        root,
        "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/runner/vitest.json",
      ),
    ),
  );
assert.equal(candidate.sourceSha, "52e4ab1ad5275acf1b76a6d084c40ee48952c8e9");
const atomicFile =
    "zhiqiranxyz/docs/execution/learn/L1-F01-01/attempt-01/assertions.md",
  lines = readFileSync(path.join(root, atomicFile), "utf8").split("\n"),
  rows = [];
for (const [i, line] of lines.entries()) {
  const c = line.startsWith("| ")
    ? line
        .split("|")
        .slice(1, -1)
        .map((s) => s.trim())
    : [];
  if (c.length === 7 && c[2] === "F" && c[3] === "L1")
    rows.push({
      assertionId: c[0],
      source: c[1],
      stage: c[2],
      releaseScope: c[3],
      targetTask: c[4],
      predicate: c[5],
      originalStatus: c[6],
      sourceLine: i + 1,
      reviewStatus: "ATOMIC_APPLICABILITY_AND_EVIDENCE_NOT_SEALED",
      note: "This index is not a failed business test count or a claim that no matching behavior exists. Frozen suite-file/RV proofs do not individually bind every original predicate and branch.",
    });
}
assert.equal(rows.length, 94);
const ids = new Set(candidate.summary.rv.map((r) => r.id));
assert.equal(ids.size, 9);
assert.equal(candidate.summary.testCount, 335);
assert.equal(candidate.pending.length, 41);
const findings = [
  {
    id: "GF-001",
    priority: "P1",
    kind: "F_IMPLEMENTATION_GAP",
    task: "L1-F08-01",
    title: "正式数据库入口未注入独立安全归档，安全变更恒被回滚",
    facts: [
      runtime[0],
      {
        file: "zhiqiranxyz/apps/learn/src/server/platform/database.server.ts",
        marker:
          "after !== before && !driver.securityArchive -> SECURITY_ARCHIVE_REQUIRED",
      },
    ],
    reproduction: "archive-gap-reproduction.json",
    remedy:
      "在正式数据库工厂/应用入口接入独立持久归档配置与受控可注入传输；覆盖本人删除/注销、撤权和未知提交；不得删除保护或改用fixture。",
    reasonNotIOnly:
      "没有配置读取/端口注入路径，补凭据或部署现有入口不会传入第二参数。",
  },
  {
    id: "GF-002",
    priority: "P1",
    kind: "F_IMPLEMENTATION_GAP",
    task: "L1-F08-01",
    title: "日常维护/备份恢复缺少正式组装入口与实际协议驱动",
    facts: [
      {
        productionMaintenanceCalls: prodMaintenance.length,
        productionRecoveryCalls: prodRecovery.length,
      },
      {
        file: "zhiqiranxyz/apps/learn/src/server/recovery.server.ts",
        marker: "RecoveryPort.capture/install/readObject/removeObject",
      },
      {
        file: "zhiqiranxyz/apps/learn/src/server/collector-entry.ts",
        marker: "only createObjectCollector; no operations maintenance",
      },
    ],
    remedy:
      "补齐独立管理身份的维护/备份/隔离恢复驱动与入口，保持与Web/ZIP隔离；用本地可注入传输验证一致性、停止/重启、保留期、撤权重放和失败拒绝，真实云执行/调度时限仍留I/P。",
    reasonNotIOnly:
      "目前只有通用编排及PGlite测试端口；真实API协议、配置组装与启动入口需要新增代码，而不是仅填环境参数。",
  },
  {
    id: "GF-003",
    priority: "P2",
    kind: "F_ACCEPTANCE_EVIDENCE_GAP",
    task: "L1-F08-03",
    title: "原94条L1 F原子定义缺少逐条适用性及当轮证据封存",
    facts: [
      {
        originalL1FDefinitions: rows.length,
        frozenRuntimeTests: 335,
        frozenRvGroups: 9,
        frozenOriginalAtomicRowReceipts: 0,
      },
      {
        file: "zhiqiranxyz/apps/learn/scripts/l1-closure.mjs",
        marker:
          "validateTestReport by suite.files and rvProofs by prefix; F01 assertions.md not loaded",
      },
    ],
    scopeDecisions: [
      "AC-OPS-02的个人周期/修正延期哪些为L2后期开启，必须逐条写明，不默认删去L1定义。",
      "AC-COURSE-05媒体/字幕的后期部分与L1文件端口范围分开。",
      "AC-OPS-04的F测量点/负载脚本准备与P实际负载运行分开。",
    ],
    remedy:
      "原ID保持不变，补逐条范围判定、正式实现引用、具体断言/输入分支/当前候选证据或未通过原因；适用F全部执行并通过后，重新F08整包并冻结新候选。",
    reasonNotIOnly:
      "G-F要求本期适用F断言100%有证据，不能用文件存在或少量RV关键词替代。",
  },
];
writeFileSync(
  path.join(here, "source-inspection.json"),
  JSON.stringify(
    {
      result: "CONFIRMED_F_GAPS",
      candidateSourceSha: candidate.sourceSha,
      calls,
      productionMaintenanceCalls: prodMaintenance.length,
      productionRecoveryCalls: prodRecovery.length,
      productionArchiveConstructionCalls: archives.length,
      reviewedSourceFiles: [...new Set(calls.map((c) => c.file))].map(
        (file) => ({ file, sha256: hash(readFileSync(path.join(root, file))) }),
      ),
      cloudCalls: 0,
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  path.join(here, "atomic-f-index.json"),
  JSON.stringify(
    {
      source: atomicFile,
      sourceSha256: hash(readFileSync(path.join(root, atomicFile))),
      rows: rows.length,
      perAtomicPassCount: null,
      reason:
        "Existing 335 tests remain historical controlled PASS; no automatic 94/94 promotion.",
      definitions: rows,
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  path.join(here, "findings.json"),
  JSON.stringify(
    { candidateSourceSha: candidate.sourceSha, findings },
    null,
    2,
  ) + "\n",
);
const groups = [
  {
    id: "L1-F01",
    state: "PASS_DOCUMENT_SCOPE_ONLY",
    paths: [
      "docs/execution/learn/L1-F01-01/attempt-01/review.md",
      "docs/execution/learn/L1-F01-02/attempt-01/review.md",
      "docs/execution/learn/L1-F01-03/attempt-01/review.md",
    ],
    code: [],
  },
  ...["02", "03", "04", "05", "06", "07", "08"].map((n) => ({
    id: "L1-F" + n,
    state: n === "08" ? "FIX_REQUIRED" : "SUPPORTED_CONTROLLED_SCOPE_ONLY",
    paths: [
      `docs/execution/learn/L1-F${n}-${n === "08" ? "03" : "03"}/attempt-01/review.md`,
    ],
    code:
      n === "02"
        ? [
            "src/server/auth.server.ts",
            "src/server/platform/database.server.ts",
          ]
        : n === "03"
          ? [
              "src/server/courses.server.ts",
              "src/server/publishing.server.ts",
              "src/server/arrangement.server.ts",
            ]
          : n === "04"
            ? ["src/server/people.server.ts", "src/server/classroom.server.ts"]
            : n === "05"
              ? [
                  "src/server/file-review.server.ts",
                  "src/server/downloads.server.ts",
                  "src/server/package-worker.server.ts",
                ]
              : n === "06"
                ? [
                    "src/server/presentation.server.ts",
                    "src/server/course-documents.server.ts",
                  ]
                : n === "07"
                  ? [
                      "src/server/source-import.server.ts",
                      "src/server/sample-edition.server.ts",
                      "src/server/sample-publication.server.ts",
                    ]
                  : [
                      "src/server/operations.server.ts",
                      "src/server/recovery.server.ts",
                      "scripts/delivery-policy.mjs",
                      "scripts/l1-closure.mjs",
                    ],
  })),
];
for (const g of groups) {
  for (const p of g.paths) readFileSync(path.join(root, "zhiqiranxyz", p));
  for (const p of g.code) readFileSync(path.join(app, p));
}
const subtaskMatrix = groups.flatMap((g) =>
  ["01", "02", "03"].map((n) => ({
    id: g.id + "-" + n,
    reviewScope: g.state,
    originalDeliveryState: "DONE",
    currentDisposition:
      g.id === "L1-F08" && n !== "02"
        ? "FIX_REQUIRED"
        : "PRESERVE_ORIGINAL_SCOPE",
    evidence: [
      ...new Set([
        ...g.paths,
        `docs/execution/learn/${g.id}-${n}/attempt-01/review.md`,
      ]),
    ].map((p) => ({
      file: "zhiqiranxyz/" + p,
      sha256: hash(readFileSync(path.join(root, "zhiqiranxyz", p))),
    })),
    implementation: g.code.map((p) => ({
      file: "zhiqiranxyz/apps/learn/" + p,
      sha256: hash(readFileSync(path.join(app, p))),
    })),
    historicalResultNotRebound: true,
  })),
);
assert.equal(subtaskMatrix.length, 24);
writeFileSync(
  path.join(here, "delivery-matrix.json"),
  JSON.stringify(
    {
      candidateSourceSha: candidate.sourceSha,
      packages: groups,
      subtaskMatrix,
      runtimeReport: {
        sha256: hash(
          readFileSync(
            path.join(
              root,
              "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-01/runner/vitest.json",
            ),
          ),
        ),
        passed: report.numPassedTests,
        files: report.testResults.length,
        scope: "ORIGINAL_CONTROLLED_EXECUTION_ONLY",
      },
      gate: "FAIL",
      notAllFAssertionsProven: true,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    result: "REVIEW_INPUTS_CHECKED",
    packages: groups.length,
    subtasks: subtaskMatrix.length,
    atomicDefinitions: rows.length,
    findings: findings.length,
    gate: "FAIL",
    realCloudCalls: 0,
  }),
);
