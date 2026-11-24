import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";

if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("DOCUMENT_QA_BROWSER_FIXTURE_ONLY");
const verificationId = process.env.TOOL_VERIFICATION_ID ?? randomUUID();
const execute = process.argv[2] === "--execute";
const artifact = execute ? "document-qa-execution" : "document-qa-browser";
const out = path.resolve(".artifacts", artifact, verificationId);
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
let browser, provider;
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
async function worker(...args) {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["scripts/document-qa-worker-fixture.mjs", ...args],
    { env: toolEnv, timeout: 30000 },
  );
  return stdout.trim();
}
try {
  if (execute) await worker("configure");
  const learnProcess = await server("learn", learnDir, learn, learnEnv);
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

  if (execute) {
    let fixtureCalls = 0;
    provider = createServer(async (req, res) => {
      try {
        assert.equal(req.url, "/v1/chat/completions");
        assert.equal(req.headers.authorization, "Bearer synthetic-local-only");
        let input = "";
        for await (const chunk of req) input += chunk;
        const payload = JSON.parse(input);
        assert.equal(payload.model, "deterministic-qa");
        const { documents } = JSON.parse(payload.messages[1].content);
        const quote = documents[0].text.slice(0, 20);
        assert(quote.trim());
        const call = ++fixtureCalls;
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "x-request-id": "qa-request-" + call,
        });
        res.end(
          "data: " +
            JSON.stringify({
              id: "qa-operation-" + call,
              choices: [
                {
                  index: 0,
                  delta: {
                    content: JSON.stringify({
                      status: "answered",
                      citations: [{ source: 1, quote }],
                    }),
                  },
                  finish_reason: "stop",
                },
              ],
            }) +
            "\n\ndata: " +
            JSON.stringify({
              id: "qa-operation-" + call,
              choices: [],
              usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 },
            }) +
            "\n\ndata: [DONE]\n\n",
        );
      } catch {
        res.writeHead(500).end();
      }
    });
    await new Promise((resolve, reject) =>
      provider.listen(0, "127.0.0.1", resolve).once("error", reject),
    );
    await stop(toolProcess);
    const providerOrigin = "http://127.0.0.1:" + provider.address().port;
    const firstWorker = JSON.parse(await worker("execute", providerOrigin));
    const restarted = JSON.parse(await worker("execute", providerOrigin));
    assert.deepEqual(firstWorker.states, ["succeeded", "succeeded", "IDLE"]);
    assert.notEqual(restarted.pid, firstWorker.pid);
    assert.deepEqual(restarted.states, ["IDLE", "IDLE", "IDLE"]);
    assert.deepEqual(restarted.settled, firstWorker.settled);
    assert.deepEqual(
      firstWorker.settled.map((run) => run.id).sort(),
      [runId, courseId].sort(),
    );
    for (const row of restarted.settled) {
      assert.equal(row.state, "succeeded");
      assert.equal(row.success_charged, true);
      assert.equal(row.attempts, 1);
      assert.equal(row.cost, 7);
      assert.equal(row.reserved, 0);
      assert.equal(row.seats, 0);
      assert.deepEqual(
        row.usage.filter((entry) => entry.kind === "provider_receipt"),
        [{ kind: "provider_receipt", amount: 7 }],
      );
      assert.deepEqual(
        row.usage.filter((entry) => entry.kind === "success_commit"),
        [{ kind: "success_commit", amount: 1 }],
      );
      assert.match(row.output_digest, /^[a-f0-9]{64}$/);
      assert.equal(row.output.status, "answered");
    }
    receipt.workerRestart = {
      firstPid: firstWorker.pid,
      restartedPid: restarted.pid,
      restartedTicks: restarted.states,
      settled: restarted.settled,
    };
    assert.equal(fixtureCalls, 2);
    receipt.fixtureCalls = fixtureCalls;
    toolProcess = await server("tool", process.cwd(), tool, toolEnv);
    for (const [page, landing, account] of [
      [owner, tool + "/document-qa", "使用测试账号一"],
      [student, practiceLink, "使用本地课程账号"],
      [other, tool + "/document-qa/runs", "使用测试账号二"],
    ]) {
      await page.goto(landing);
      await page.getByRole("button", { name: account }).click();
      await page.waitForURL(landing);
    }
    for (const [page, id] of [
      [owner, runId],
      [student, courseId],
    ]) {
      await page.goto(tool + "/document-qa/runs/" + id);
      await expect(page.getByText("找到相关资料")).toBeVisible();
      await page.getByRole("button", { name: "核对引用" }).click();
      await expect(page.locator("blockquote")).toContainText("来源 1");
    }
    await owner.getByRole("button", { name: "读取工具原输出引用" }).click();
    const ref = JSON.parse(
      await owner.getByLabel("复制固定引用到学习应用").inputValue(),
    );
    assert.equal(ref.runId, runId);
    assert.equal(ref.version, "original");
    assert.match(ref.digest, /^[a-f0-9]{64}$/);
    await owner.getByLabel("人工修订").fill("本机人工修订样本");
    await owner.getByRole("button", { name: "保存独立修订版本" }).click();
    await expect(owner.getByLabel("复制固定引用到学习应用")).toHaveValue(
      /"version":"[a-f0-9-]{36}"/,
    );
    const unsigned = await student.request.post(
      learn + "/api/internal/evidence",
      { data: {} },
    );
    assert.equal(unsigned.status(), 403);
    receipt.artifactRouteChecks = 3;
    const deniedExport = await fetch(
      learn + "/api/account/export?attemptId=" + runId,
    );
    assert.equal(deniedExport.status, 401);
    assert.equal(deniedExport.headers.get("content-disposition"), null);
    receipt.ownerExportRoute = "AUTH_REQUIRED";

    const citations =
      tool + "/api/tools/document-qa/runs/" + runId + "/citations";
    const foreignAssetCitation = (await other.request.get(citations)).status();
    assert.equal(foreignAssetCitation, 404);
    receipt.privateAssetRevocation = {
      otherAccountCitationStatus: foreignAssetCitation,
    };
    const courseCitations =
      tool + "/api/tools/document-qa/runs/" + courseId + "/citations";
    const foreignCourseCitation = (await other.request.get(courseCitations))
      .status();
    assert.equal(foreignCourseCitation, 404);
    await expect(student.locator("blockquote")).toContainText("独立阅读");
    const action = "revoke-qa-course";
    await writeFile(path.join(out, "command.json"), JSON.stringify({ action }));
    assert(learnProcess.kill("SIGUSR1"));
    await expect.poll(async () => {
      try {
        const done = await readFile(path.join(out, "command-done.json"), "utf8");
        return JSON.parse(done);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        return null;
      }
    }).toEqual({ action, done: true });
    const denied = await student.request.get(courseCitations);
    assert.equal(denied.status(), 403);
    assert(!(await denied.text()).includes("独立阅读"));
    await expect(student.locator("blockquote")).toHaveCount(0, { timeout: 12000 });
    await expect(student.getByText("引用无法核对，请确认资料仍可访问。")).toBeVisible();
    receipt.courseRevocation = {
      ownerCitationStatus: denied.status(),
      otherAccountCitationStatus: foreignCourseCitation,
      openExcerptCleared: true,
    };
    receipt.checks.push(
      "worker restart preserves both results and settled costs without dispatch; cross-account and live course revocation deny citations and clear open excerpts",
    );
  }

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
  if (execute) {
    const revoked = await owner.request.get(
      tool + "/api/tools/document-qa/runs/" + runId + "/citations",
    );
    assert.equal(revoked.status(), 404);
    receipt.privateAssetRevocation.ownerCitationStatus = revoked.status();
  }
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
  assert(
    ledger.runs.some(
      (r) =>
        r.id === courseId && r.state === (execute ? "succeeded" : "queued"),
    ),
  );
  assert(
    ledger.runs.some(
      (r) =>
        r.id === runId &&
        (execute
          ? r.state === "succeeded"
          : r.error_code === "AUTHORIZATION_REVOKED"),
    ),
  );
  assert.deepEqual(ledger.objects, []);
  assert.equal(ledger.dispatches.length, execute ? 2 : 0);
  assert.deepEqual(receipt.pageErrors, []);
  assert.equal(receipt.externalRequests, 0);
  await db.close();
  await writeFile(
    path.join(out, "ledger.json"),
    JSON.stringify(ledger, null, 2) + "\n",
  );
  receipt.checks.push(
    "deletion revokes dependent access and reclaims private bytes across disk reopen",
  );
  receipt.result = execute
    ? "PASS_F0402_DOCUMENT_QA_WORKER"
    : "PASS_F0401_DOCUMENT_QA_BROWSER";
} finally {
  provider?.close();
  await browser?.close();
  await Promise.all(processes.map(stop));
  await writeFile(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  await writeFile(path.join(out, "tool.log"), logs.tool);
  await writeFile(path.join(out, "learn.log"), logs.learn);
  await writeFile(
    ".artifacts/" + artifact + "-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({
    result: receipt.result,
    receipt: path.join(out, "receipt.json"),
  }),
);
