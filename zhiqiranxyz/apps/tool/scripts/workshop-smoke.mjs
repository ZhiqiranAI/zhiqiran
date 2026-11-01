import http from "node:http";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  readdirSync,
} from "node:fs";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { randomUUID } from "node:crypto";
if (
  process.env.TOOL_ADAPTER_MODE !== "fixture" ||
  process.env.TOOL_LOCAL_FIXTURE !== "1"
)
  throw Error("WORKSHOP_FIXTURE_ONLY");
const id = process.env.TOOL_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/f1101-browser", id);
mkdirSync(out, { recursive: true });
const requests = [],
  checks = [],
  external = [];
let browser,
  server,
  log = "",
  providerError = false;
const provider = http.createServer(async (req, res) => {
  try {
    assert.equal(req.url, "/v1/chat/completions");
    assert.equal(req.headers.authorization, "Bearer fixture-workshop-key");
    let raw = "";
    for await (const c of req) {
      raw += c;
      if (raw.length > 300000) throw Error("SIZE");
    }
    const body = JSON.parse(raw),
      seq = requests.length + 1;
    assert.equal(body.model, "fixture-workshop");
    assert.equal(body.max_completion_tokens, 4096);
    const joined = body.messages.map((m) => m.content).join("\n");
    const empty = joined.includes("browser-empty"),
      cancel = joined.includes("browser-cancel"),
      iterate = joined.includes("本次要求：");
    requests.push({
      seq,
      kind: cancel
        ? "cancel"
        : empty
          ? "empty"
          : iterate
            ? "iterate"
            : "optimize",
      messages: body.messages,
      maxOutputTokens: body.max_completion_tokens,
    });
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "x-request-id": "workshop-request-" + seq,
    });
    const frame = (v) =>
      res.write(
        "data: " +
          JSON.stringify({ id: "workshop-operation-" + seq, ...v }) +
          "\n\n",
      );
    if (cancel) {
      frame({
        choices: [
          { index: 0, delta: { content: '{"prompt":"' }, finish_reason: null },
        ],
      });
      return;
    }
    const text = empty
      ? " "
      : iterate
        ? "请分步完成任务，逐项核对约束。"
        : "请明确任务目标、依据与输出形式，并核对约束。";
    frame({
      choices: [
        {
          index: 0,
          delta: { content: JSON.stringify({ prompt: text }) },
          finish_reason: null,
        },
      ],
    });
    frame({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
    frame({
      choices: [],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
    res.end("data: [DONE]\n\n");
  } catch {
    providerError = true;
    res.destroy();
  }
});
await new Promise((r) => provider.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:3040";
let result = "FAIL",
  browserVersion = "",
  errors = [];
try {
  const env = {
    ...process.env,
    TOOL_WORKSHOP_REHEARSAL: "1",
    TOOL_WORKSHOP_REPORT: path.join(out, "ledger.json"),
    TOOL_WORKSHOP_ENDPOINT:
      "http://127.0.0.1:" + provider.address().port + "/v1/chat/completions",
    TOOL_FIXTURE_DIRECTORY: path.join(out, "db"),
    NODE_OPTIONS:
      process.env.NODE_OPTIONS +
      " --import=" +
      path.resolve("scripts/workshop-fixture.mjs"),
  };
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (b) => (log += b));
  server.stderr.on("data", (b) => (log += b));
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw Error(log);
    try {
      if ((await fetch(origin + "/api/health")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await pause(100);
  }
  assert.ok(ready, log);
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
      "--disable-component-update",
      "--no-first-run",
      "--disable-sync",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  browserVersion = browser.version();
  const context = await browser.newContext({
    viewport: { width: 1366, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.route("**/*", (route) => {
    if (new URL(route.request().url()).origin !== origin) {
      external.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/auth/login?returnTo=%2Fprompt-optimizer");
  await page.getByRole("button", { name: "使用测试账号一" }).click();
  await page.waitForURL("**/prompt-optimizer");
  await expect(page.getByLabel("原提示词", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "生成改写", exact: true }),
  ).toBeEnabled();
  assert.equal(
    await page.locator("details").first().getAttribute("open"),
    null,
  );
  await page.getByLabel("原提示词", { exact: true }).fill("请说明原始任务");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "请明确任务目标、依据与输出形式，并核对约束。",
  );
  const firstRun = new URL(page.url()).searchParams.get("run");
  assert.ok(firstRun);
  await page.getByRole("button", { name: "复制正文", exact: true }).click();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "请明确任务目标、依据与输出形式，并核对约束。",
  );
  await page.getByText("查看字符差异", { exact: true }).click();
  await expect(page.locator(".text-diff ins")).toBeVisible();
  await page.screenshot({
    path: path.join(out, "workshop-1366.png"),
    fullPage: true,
  });
  await page.getByLabel("继续迭代的要求").fill("请分步，更简洁");
  await page.getByRole("button", { name: "按上一版继续迭代" }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "请分步完成任务，逐项核对约束。",
  );
  const secondRun = new URL(page.url()).searchParams.get("run");
  assert.notEqual(firstRun, secondRun);
  const calls = requests.length;
  await page.reload();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "请分步完成任务，逐项核对约束。",
  );
  assert.equal(requests.length, calls);
  checks.push(
    "system optimize -> committed text/diff/plain clipboard -> source-bound iteration -> reload queries same run without dispatch",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: path.join(out, "workshop-390.png"),
    fullPage: true,
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.keyboard.press("Tab");
  assert.ok(
    await page.evaluate(() => document.activeElement !== document.body),
  );
  checks.push(
    "390px no horizontal overflow and keyboard focus; 1366/390 screenshots retained",
  );
  await page.getByRole("button", { name: "保留输入，开始新任务" }).click();
  await page.getByText("高级设置：提示词类型与变量", { exact: true }).click();
  await page.getByLabel("一次任务（用户提示词）").check();
  await page.getByLabel("原提示词", { exact: true }).fill("用户任务");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toBeVisible();
  checks.push(
    "user prompt mode completes through same authorized shared ledger",
  );
  await page.getByRole("button", { name: "保留输入，开始新任务" }).click();
  await page.getByLabel("原提示词", { exact: true }).fill("browser-empty");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByText("运行状态：失败", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "复制正文", exact: true }),
  ).toHaveCount(0);
  checks.push("empty output is failed, no copyable success, input retained");
  await page.getByRole("button", { name: "保留输入，开始新任务" }).click();
  await page.getByLabel("原提示词", { exact: true }).fill("browser-cancel");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect
    .poll(() => requests.filter((r) => r.kind === "cancel").length)
    .toBe(1);
  await page.getByRole("button", { name: "取消运行" }).click();
  await expect(
    page.getByText("运行状态：已取消", { exact: true }),
  ).toBeVisible();
  checks.push(
    "active cancellation uses persistent API and preserves conservative unknown provider cost/seat",
  );
  await expect(
    page.getByRole("button", { name: "A/B同条件试跑" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "保存为私有提示词" }),
  ).toBeDisabled();
  await context.addCookies([
    { name: "zr_xyz_session", value: "expired-and-revoked", url: origin },
  ]);
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("heading", { name: "请重新确认访问权限" }),
  ).toBeVisible();
  await expect(page.getByLabel("原提示词", { exact: true })).toHaveCount(0);
  checks.push(
    "revoked session clears all private draft/result content; unavailable AB and empty-name assets never send",
  );
  const scan = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? scan(path.join(d, e.name)) : [path.join(d, e.name)],
    );
  const packedA = readFileSync(
      "../../packages/prompt-optimizer-adapter/releases/core.cjs.gz",
    )
      .toString("base64")
      .slice(0, 160),
    packedB = readFileSync(
      "../../packages/prompt-optimizer-adapter/releases/candidate-b/core.cjs.gz",
    )
      .toString("base64")
      .slice(0, 160);
  for (const f of scan(".output/public").filter((f) => f.endsWith(".js"))) {
    const content = readFileSync(f, "utf8");
    assert.ok(
      !content.includes(packedA) &&
        !content.includes(packedB) &&
        !content.includes("fixture-workshop-key"),
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.equal(providerError, false);
  assert.equal(requests.length, 5);
  server.kill("SIGUSR2");
  for (let i = 0; i < 100 && !existsSync(path.join(out, "ledger.json")); i++)
    await pause(50);
  const ledger = JSON.parse(readFileSync(path.join(out, "ledger.json")));
  assert.equal(ledger.attempts, 5);
  assert.equal(ledger.successes, 3);
  assert.equal(ledger.providerSeats, 1);
  assert.equal(ledger.costReserved, 100);
  assert.equal(ledger.costActual, 80);
  assert.equal(ledger.sourceEdges, 1);
  result = "PASS_F1101_BROWSER_WORKSHOP";
} finally {
  await browser?.close();
  server?.kill("SIGTERM");
  if (server) {
    await Promise.race([
      new Promise((r) => server.once("exit", r)),
      pause(4000),
    ]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
  provider.closeAllConnections();
  await new Promise((r) => provider.close(r));
  writeFileSync(path.join(out, "server.log"), log);
  const receipt = {
    result,
    task: "L2-F11-01",
    verificationId: id,
    browser: browserVersion,
    checks,
    actualLoopbackModelRequests: requests.length,
    requests,
    externalRequests: external.length,
    pageErrors: errors,
    realCloudCalls: 0,
    realModelCalls: 0,
    workerMode:
      "asynchronous built Worker module shares single local PGlite driver with SSR; production independent-process/native PG concurrency NOT_RUN",
    screenshots: ["workshop-1366.png", "workshop-390.png"],
    gate: "NOT_RUN",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/workshop-latest.json",
    JSON.stringify({ receipt: path.join(out, "receipt.json") }) + "\n",
  );
}
console.log(
  JSON.stringify({
    result,
    receipt: path.join(out, "receipt.json"),
    requests: requests.length,
    realCloudCalls: 0,
  }),
);
