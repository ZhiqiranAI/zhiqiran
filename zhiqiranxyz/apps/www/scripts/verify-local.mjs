import { spawnSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";
const app = fileURLToPath(new URL("../", import.meta.url));
process.chdir(app);
if (
  process.env.NODE_ENV === "production" ||
  (process.env.XYZ_ADAPTER_MODE && process.env.XYZ_ADAPTER_MODE !== "fixture")
)
  throw new Error("WWW_F_REQUIRES_FIXTURE");
const require = createRequire(import.meta.url);
const guard = fileURLToPath(
  new URL("../../learn/scripts/fixture-guard.mjs", import.meta.url),
);
const env = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "LANG", "CI"]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);
Object.assign(env, {
  XYZ_ADAPTER_MODE: "fixture",
  VITE_TOOL_ORIGIN: "http://127.0.0.1:3040",
  HOST: "127.0.0.1",
  PORT: "3010",
  NODE_OPTIONS: `--import=${guard}`,
});
mkdirSync(".artifacts/f0301", { recursive: true });
const reportFile = process.argv[2] ?? ".artifacts/f0301/vitest.json";
const commands = [
  ["@tanstack/router-cli/package.json", "bin/tsr.cjs", "generate"],
  ["typescript/package.json", "bin/tsc", "--noEmit", "-p", "tsconfig.json"],
  [
    "vitest/package.json",
    "vitest.mjs",
    "run",
    "--config",
    "vitest.config.ts",
    "--reporter=json",
    "--outputFile=" + reportFile,
  ],
  ["vite/package.json", "bin/vite.js", "build"],
];
for (const [pkg, rel, ...args] of commands) {
  const file = path.join(path.dirname(require.resolve(pkg)), rel);
  const result = spawnSync(process.execPath, [file, ...args], {
    env,
    stdio: "inherit",
  });
  if (result.error || result.status !== 0)
    throw new Error("WWW_COMMAND_FAILED:" + rel);
}
const report = JSON.parse(readFileSync(reportFile, "utf8"));
if (
  !report.success ||
  !report.numTotalTests ||
  report.numTotalTests !== report.numPassedTests ||
  report.numPendingTests ||
  report.numTodoTests
)
  throw new Error("WWW_EMPTY_OR_FAILED_TESTS");
const server = spawn(process.execPath, [".output/server/index.mjs"], {
  env,
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
server.stdout.on("data", (x) => (logs += x));
server.stderr.on("data", (x) => (logs += x));
try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null)
      throw new Error(
        "WWW_SERVER_EXIT:" +
          server.exitCode +
          ":" +
          server.signalCode +
          ":" +
          logs,
      );
    try {
      if ((await fetch("http://127.0.0.1:3010/courses")).status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, logs);
  for (const route of [
    "/courses",
    "/previews/sample-inquiry-welcome",
    "/previews/sample-planning-welcome",
  ]) {
    const response = await fetch("http://127.0.0.1:3010" + route);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /合成|独立公开/);
    for (const marker of [
      "TEACHER_ONLY_SENTINEL",
      "INTERNAL_ANSWER_SENTINEL",
      "STAGED_ANSWER_SENTINEL",
      "private/sample",
      "teacher_manuscript",
      "learn_subject_drafts",
    ])
      assert.ok(!html.includes(marker), marker);
  }
  assert.equal(
    (
      await fetch(
        "http://127.0.0.1:3010/previews/sample-inquiry.lesson-1.teacher",
      )
    ).status,
    404,
  );
  const skills = await fetch("http://127.0.0.1:3010/skills");
  assert.equal(skills.status, 200);
  const skillsHtml = await skills.text();
  assert.ok(skillsHtml.includes("http://127.0.0.1:3040/prompt-optimizer"));
  assert.ok(!skillsHtml.includes("启动 Skill"));
  for (const method of ["GET", "POST"]) {
    const gone = await fetch("http://127.0.0.1:3010/api/skills/launch", {
      method,
    });
    assert.equal(gone.status, 410);
    assert.ok((await gone.text()).includes("SKILL_EXECUTION_RETIRED"));
  }
  function scan(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) scan(file);
      else if (/\.(js|html|map|json)$/.test(item.name)) {
        const body = readFileSync(file, "utf8");
        for (const marker of [
          "TEACHER_ONLY_SENTINEL",
          "INTERNAL_ANSWER_SENTINEL",
          "STAGED_ANSWER_SENTINEL",
          "teacher_manuscript",
          "learn_subject_drafts",
        ])
          assert.ok(!body.includes(marker), file + ":" + marker);
      }
    }
  }
  scan(".output/public");
  console.log(
    JSON.stringify({
      result: "PASS_WWW_F_CONTROLLED",
      testCount: report.numTotalTests,
      http: "3 public SSR, private ID 404, hydration/bundle sentinel scan; tool links and retired launch GET/POST 410",
      realCloudCalls: 0,
    }),
  );
} finally {
  server.kill("SIGTERM");
  await new Promise((resolve) =>
    server.exitCode !== null ? resolve() : server.once("exit", resolve),
  );
}
