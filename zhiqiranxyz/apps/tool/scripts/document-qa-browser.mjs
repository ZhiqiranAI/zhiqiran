import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";

if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("DOCUMENT_QA_BROWSER_FIXTURE_ONLY");
const verificationId = process.env.TOOL_VERIFICATION_ID ?? randomUUID();
const out = path.resolve(".artifacts/document-qa-browser", verificationId);
const tool = "http://127.0.0.1:3040";
const learn = "http://127.0.0.1:3020";
const learnDir = path.resolve("../learn");
const toolDb = path.join(out, "tool-db");
await mkdir(out, { recursive: true });
const receipt = {
  result: "FAIL",
  verificationId,
  checks: [],
  externalRequests: 0,
  modelCalls: 0,
  realCloudCalls: 0,
  pageErrors: [],
};
const processes = [];
const logs = { learn: "", tool: "" };
let browser;
async function server(name, cwd, origin, env) {
  const child = spawn(process.execPath, [".output/server/index.mjs"], {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  processes.push(child);
  child.stdout.on("data", (b) => {
    logs[name] += b;
  });
  child.stderr.on("data", (b) => {
    logs[name] += b;
  });
  for (let i = 0; i < 180; i++) {
    if (child.exitCode !== null) throw Error(logs[name]);
    try {
      if ((await fetch(origin + "/api/health")).ok) return child;
    } catch {}
    await pause(100);
  }
  throw Error(name + " local startup timeout: " + logs[name]);
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const closed = new Promise((resolve) => child.once("close", resolve));
  child.kill("SIGTERM");
  await Promise.race([closed, pause(3000)]);
  if (child.exitCode === null && child.signalCode === null)
    child.kill("SIGKILL");
  await closed;
}
const toolEnv = {
  ...process.env,
  TOOL_FIXTURE_DIRECTORY: toolDb,
  HOST: "127.0.0.1",
  PORT: "3040",
};
const learnEnv = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  LEARN_ADAPTER_MODE: "fixture",
  LEARN_LOCAL_FIXTURE: "1",
  LEARN_STUDY_REHEARSAL: "1",
  LEARN_ORIGIN: learn,
  LEARN_FIXTURE_DIRECTORY: path.join(out, "learn-db"),
  LEARN_STUDY_FOLDER: out,
  HOST: "127.0.0.1",
  PORT: "3020",
  NODE_OPTIONS: [
    "fixture-guard.mjs",
    "fixture-bootstrap.mjs",
    "study-media-fixture.mjs",
  ]
    .map((f) => "--import=" + path.join(learnDir, "scripts", f))
    .join(" "),
};
try {
  await server("learn", learnDir, learn, learnEnv);
  let toolProcess = await server("tool", process.cwd(), tool, toolEnv);
  const require = createRequire(
    path.join(
      homedir(),
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
    ),
  );
  const { chromium, expect } = require("playwright/test");
  browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  async function newPage() {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 980 },
    });
    await ctx.route("**/*", (r) => {
      if (![tool, learn].includes(new URL(r.request().url()).origin)) {
        receipt.externalRequests++;
        return r.abort();
      }
      return r.continue();
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => receipt.pageErrors.push(e.message));
    page.on("dialog", (dialog) => dialog.accept());
    return page;
  }
  const owner = await newPage();
  await owner.goto(tool + "/document-qa");
  await owner.getByRole("button", { name: "使用测试账号一" }).click();
  await owner.waitForURL(tool + "/document-qa");
  const text = "保留 UTF-8 原始资料\r\n<script>inert</script>";
  await owner.getByLabel("TXT 或 Markdown 文件").setInputFiles({
    name: "私有资料.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(text),
  });
  await owner.getByRole("button", { name: "上传私有资料" }).click();
  await expect(owner.getByText("私有资料已保存。")).toBeVisible();
  const asset = await owner
    .getByRole("link", { name: "私有资料.md" })
    .getAttribute("href");
  const downloaded = await owner.evaluate(async (url) => {
    const r = await fetch(url);
    return {
      body: await r.text(),
      disposition: r.headers.get("content-disposition"),
    };
  }, asset);
  assert.equal(downloaded.body, text);
  assert.match(downloaded.disposition, /^attachment/);
  receipt.checks.push(
    "independent real UI uploads and downloads exact private UTF-8 bytes",
  );

  await owner.getByLabel("问题", { exact: true }).fill("资料的内容是什么？");
  await owner.getByLabel("私有资料.md", { exact: true }).check();
  await owner.getByRole("button", { name: "确认资料并提交" }).click();
  await owner.waitForURL(/\/document-qa\/runs\/[a-f0-9-]+$/);
  const run = new URL(owner.url()).pathname;
  const runId = run.split("/").at(-1);
  await expect(owner.getByText(/状态：排队中/)).toBeVisible();
  await owner.goto(tool + "/document-qa/runs");
  await expect(owner.locator('a[href="' + run + '"]')).toBeVisible();
  const foreign = await owner.request.get(
    tool + "/api/tools/prompt-optimizer/runs/" + runId,
  );
  assert.equal(foreign.status(), 404);
  const other = await newPage();
  await other.goto(tool + "/document-qa/runs");
  await other.getByRole("button", { name: "使用测试账号二" }).click();
  await other.waitForURL(tool + "/document-qa/runs");
  assert.equal((await other.request.get(tool + asset)).status(), 404);
  assert.equal(
    (
      await other.request.get(tool + "/api/tools/document-qa/runs/" + runId)
    ).status(),
    404,
  );
  receipt.checks.push(
    "shared run creation and nested history/detail reject foreign account and tool IDs",
  );

  const student = await newPage();
  const context = encodeURIComponent(
    JSON.stringify({ kind: "self_paced", enrollmentId: "study-u1" }),
  );
  await student.goto(learn + "/learn/courses/study?context=" + context);
  await student.getByRole("button", { name: "使用本地学习账号登录" }).click();
  const practice = student.getByRole("link", { name: /进入资料问答实践/ });
  await expect(practice).toBeVisible();
  const practiceLink = await practice.getAttribute("href");
  assert(practiceLink.startsWith(tool + "/document-qa?course="));
  await practice.click();
  await student.getByRole("button", { name: "使用本地课程账号" }).click();
  await student.waitForURL(practiceLink);
  await expect(student.getByLabel("引用当前获准课程资料")).toBeChecked();
  await student
    .getByLabel("问题", { exact: true })
    .fill("课程资料要求核对什么？");
  await student.getByRole("button", { name: "确认资料并提交" }).click();
  await student.waitForURL(/\/document-qa\/runs\/[a-f0-9-]+$/);
  await expect(student.getByText(/状态：排队中/)).toBeVisible();
  const courseId = new URL(student.url()).pathname.split("/").at(-1);
  receipt.checks.push(
    "actual learn course link survives tool login and real signed loopback source revalidation",
  );

  await owner.goto(tool + "/document-qa/assets");
  await owner.getByRole("button", { name: "删除 私有资料.md" }).click();
  await expect(owner.getByText("私有资料已删除并回收。")).toBeVisible();
  assert.equal((await owner.request.get(tool + asset)).status(), 404);
  assert.equal(
    (
      await owner.request.get(tool + "/api/tools/document-qa/runs/" + runId)
    ).status(),
    404,
  );
  await owner.goto(tool + "/document-qa");
  await owner.setViewportSize({ width: 390, height: 844 });
  await owner.screenshot({
    path: path.join(out, "qa-390.png"),
    fullPage: true,
  });
  assert(
    await owner.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await owner.setViewportSize({ width: 1366, height: 980 });
  await owner.screenshot({
    path: path.join(out, "qa-1366.png"),
    fullPage: true,
  });
  await browser.close();
  browser = undefined;
  await stop(toolProcess);

  process.env.TOOL_FIXTURE_DIRECTORY = toolDb;
  const db = await globalThis.__toolFixtureDriver();
  const ledger = await db.transaction(async (c) => ({
    sources: (
      await c.query(
        "SELECT run_id,kind,size_bytes,sha256 FROM tool_qa_run_sources ORDER BY kind",
      )
    ).rows,
    runs: (
      await c.query(
        "SELECT id,state,owner_id,error_code FROM xyz_ai_requests WHERE operation='qa' ORDER BY owner_id",
      )
    ).rows,
    objects: (await c.query("SELECT id FROM tool_storage_objects")).rows,
    dispatches: (await c.query("SELECT id FROM xyz_ai_dispatches")).rows,
  }));
  assert(
    ledger.sources.some((s) => s.run_id === courseId && s.kind === "course"),
  );
  assert(ledger.runs.some((r) => r.id === courseId && r.state === "queued"));
  assert(
    ledger.runs.some(
      (r) => r.id === runId && r.error_code === "AUTHORIZATION_REVOKED",
    ),
  );
  assert.deepEqual(ledger.objects, []);
  assert.deepEqual(ledger.dispatches, []);
  assert.deepEqual(receipt.pageErrors, []);
  assert.equal(receipt.externalRequests, 0);
  await db.close();
  await writeFile(
    path.join(out, "ledger.json"),
    JSON.stringify(ledger, null, 2) + "\n",
  );
  receipt.checks.push(
    "deletion revokes dependent run, reclaims private bytes, and survives disk reopen with zero provider dispatch",
  );
  receipt.result = "PASS_F0401_DOCUMENT_QA_BROWSER";
} finally {
  await browser?.close();
  await Promise.all(processes.map(stop));
  await writeFile(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  await writeFile(path.join(out, "tool.log"), logs.tool);
  await writeFile(path.join(out, "learn.log"), logs.learn);
  await writeFile(
    ".artifacts/document-qa-browser-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({
    result: receipt.result,
    receipt: path.join(out, "receipt.json"),
  }),
);
