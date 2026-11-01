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
  throw Error("COMPARISON_BROWSER_FIXTURE_ONLY");
const id = process.env.TOOL_VERIFICATION_ID ?? randomUUID(),
  out = path.resolve(".artifacts/f1102-browser", id);
mkdirSync(out, { recursive: true });
const requests = [],
  checks = [],
  external = [];
let browser,
  server,
  log = "",
  providerError = false,
  result = "FAIL",
  browserVersion = "",
  errors = [];
const separator = "\n\n--- 同条件测试输入（JSON字符串） ---\n";
const provider = http.createServer(async (req, res) => {
  try {
    assert.equal(req.headers.authorization, "Bearer fixture-workshop-key");
    let raw = "";
    for await (const c of req) {
      raw += c;
      if (raw.length > 300000) throw Error("SIZE");
    }
    const body = JSON.parse(raw);
    assert.equal(body.model, "fixture-workshop");
    assert.equal(body.max_completion_tokens, 4096);
    const joined = body.messages.map((m) => m.content).join("\n"),
      optimize = body.messages[0].content.startsWith(
        "Return exactly one JSON object",
      ),
      kind = joined.includes("BROWSER-PARTIAL")
        ? "partial"
        : joined.includes("BROWSER-USER")
          ? "user"
          : "system",
      side = optimize ? "source" : joined.includes("revised") ? "B" : "A";
    const seq = requests.length + 1;
    requests.push({
      seq,
      kind,
      side,
      messages: body.messages,
      model: body.model,
      temperature: body.temperature,
      maxOutputTokens: body.max_completion_tokens,
    });
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "x-request-id": "cmp-browser-" + seq,
    });
    const frame = (v) =>
      res.write(
        "data: " +
          JSON.stringify({ id: "cmp-browser-operation-" + seq, ...v }) +
          "\n\n",
      );
    const marker =
      kind === "partial"
        ? "BROWSER-PARTIAL"
        : kind === "user"
          ? "BROWSER-USER"
          : "BROWSER-SYSTEM";
    const content = optimize
      ? JSON.stringify({
          prompt: marker + " revised" + (kind === "system" ? " {{name}}" : ""),
        })
      : kind.toUpperCase() + " answer " + side;
    frame({ choices: [{ index: 0, delta: { content }, finish_reason: null }] });
    frame({
      choices: [
        {
          index: 0,
          delta: {},
          finish_reason: kind === "partial" && side === "B" ? "length" : "stop",
        },
      ],
    });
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
try {
  const env = {
    ...process.env,
    TOOL_WORKSHOP_REHEARSAL: "1",
    TOOL_WORKSHOP_ENDPOINT:
      "http://127.0.0.1:" + provider.address().port + "/v1/chat/completions",
    TOOL_WORKSHOP_REPORT: path.join(out, "ledger.json"),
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
  await page
    .getByLabel("原提示词", { exact: true })
    .fill("BROWSER-SYSTEM {{name}}");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "BROWSER-SYSTEM revised {{name}}",
  );
  const panel = page.getByRole("region", { name: "同条件A/B试跑" });
  await panel
    .getByLabel("试跑变量值 name", { exact: true })
    .fill("literal {{opaque}} $&");
  const commonCase = '相同案例 {{name}} "\n';
  await panel.getByLabel("同条件测试输入", { exact: true }).fill(commonCase);
  await panel
    .getByRole("button", { name: "A/B同条件试跑", exact: true })
    .click();
  await expect(panel.getByLabel("A原版回答", { exact: true })).toHaveValue(
    "SYSTEM answer A",
  );
  await expect(panel.getByLabel("B改写版回答", { exact: true })).toHaveValue(
    "SYSTEM answer B",
  );
  await expect(
    panel.getByText(
      "比较记录已持久保存；本次比较合计记一次成功次数。回答优劣仍需人工核对。",
      { exact: true },
    ),
  ).toBeVisible();
  const systemWire = requests.filter(
    (r) => r.kind === "system" && r.side !== "source",
  );
  assert.equal(systemWire.length, 2);
  assert.equal(
    systemWire[0].messages[0].content,
    "BROWSER-SYSTEM literal {{opaque}} $&",
  );
  assert.equal(
    systemWire[1].messages[0].content,
    "BROWSER-SYSTEM revised literal {{opaque}} $&",
  );
  assert.equal(systemWire[0].messages[1].content, commonCase);
  assert.equal(systemWire[1].messages[1].content, commonCase);
  await panel.getByText("核对冻结试跑条件", { exact: true }).click();
  await page.screenshot({
    path: path.join(out, "comparison-1366.png"),
    fullPage: true,
  });
  await panel.screenshot({ path: path.join(out, "comparison-panel-1366.png") });
  checks.push(
    "actual system A/B changes only system prompt; variable value stays literal and case is identical; comparison record saved",
  );
  const calls = requests.length,
    url = page.url();
  assert.ok(new URL(url).searchParams.get("run"));
  assert.ok(new URL(url).searchParams.get("compare"));
  await page.reload();
  await expect(panel.getByLabel("B改写版回答", { exact: true })).toHaveValue(
    "SYSTEM answer B",
  );
  assert.equal(requests.length, calls);
  checks.push(
    "source and comparison identifiers survive reload; original records are queried without model replay",
  );
  await expect(
    page.getByRole("button", { name: "保留输入，开始新任务" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "保留输入，开始新任务" }).click();
  const advanced = page.getByText("高级设置：提示词类型与变量", {
    exact: true,
  });
  if ((await advanced.locator("..").getAttribute("open")) === null)
    await advanced.click();
  await page.getByLabel("一次任务（用户提示词）").check();
  await page.getByLabel("原提示词", { exact: true }).fill("BROWSER-USER");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "BROWSER-USER revised",
  );
  await panel.getByLabel("同条件测试输入", { exact: true }).fill("");
  await panel
    .getByRole("button", { name: "A/B同条件试跑", exact: true })
    .click();
  await expect(panel.getByLabel("B改写版回答", { exact: true })).toHaveValue(
    "USER answer B",
  );
  const userWire = requests.filter(
    (r) => r.kind === "user" && r.side !== "source",
  );
  assert.equal(userWire.length, 2);
  assert.equal(
    userWire[0].messages[0].content,
    userWire[1].messages[0].content,
  );
  assert.equal(
    userWire[0].messages[1].content,
    "BROWSER-USER" + separator + '""',
  );
  assert.equal(
    userWire[1].messages[1].content,
    "BROWSER-USER revised" + separator + '""',
  );
  checks.push(
    "actual user A/B keeps fixed system and identical JSON empty case suffix; no case auto-generation",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: path.join(out, "comparison-390.png"),
    fullPage: true,
  });
  await panel.screenshot({ path: path.join(out, "comparison-panel-390.png") });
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
    "1366/390 screenshots retained, no horizontal overflow and keyboard focus reaches controls",
  );
  await expect(
    page.getByRole("button", { name: "保留输入，开始新任务" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "保留输入，开始新任务" }).click();
  if ((await advanced.locator("..").getAttribute("open")) === null)
    await advanced.click();
  await page.getByLabel("助手指令（系统提示词）").check();
  await page.getByLabel("原提示词", { exact: true }).fill("BROWSER-PARTIAL");
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "BROWSER-PARTIAL revised",
  );
  await panel
    .getByLabel("同条件测试输入", { exact: true })
    .fill("same partial case");
  await panel
    .getByRole("button", { name: "A/B同条件试跑", exact: true })
    .click();
  await expect(
    panel.getByText("比较状态：失败，完整比较未完成", { exact: true }),
  ).toBeVisible();
  await expect(panel.getByLabel("A原版回答", { exact: true })).toHaveValue(
    "PARTIAL answer A",
  );
  await expect(panel.getByLabel("B改写版回答", { exact: true })).toHaveCount(0);
  await expect(panel.getByText(/部分成果：已成功步骤保留/)).toBeVisible();
  const partialCalls = requests.length;
  await panel.getByRole("button", { name: "查询原试跑" }).click();
  await expect(panel.getByLabel("A原版回答", { exact: true })).toBeVisible();
  assert.equal(requests.length, partialCalls);
  checks.push(
    "known B truncation keeps A as partial, does not charge full success, query never reruns A",
  );
  await context.addCookies([
    { name: "zr_xyz_session", value: "expired-and-revoked", url: origin },
  ]);
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("heading", { name: "请重新确认访问权限" }),
  ).toBeVisible();
  await expect(page.getByLabel("A原版回答", { exact: true })).toHaveCount(0);
  checks.push(
    "revoked session clears both original draft and all comparison results",
  );
  assert.equal(requests.length, 9);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.equal(providerError, false);
  server.kill("SIGUSR2");
  for (let i = 0; i < 100 && !existsSync(path.join(out, "ledger.json")); i++)
    await pause(50);
  const ledger = JSON.parse(readFileSync(path.join(out, "ledger.json")));
  assert.equal(ledger.attempts, 9);
  assert.equal(ledger.successes, 5);
  assert.equal(ledger.providerSeats, 0);
  assert.equal(ledger.costReserved, 0);
  assert.equal(ledger.costActual, 180);
  assert.equal(ledger.sourceEdges, 3);
  assert.equal(ledger.comparisons.length, 3);
  assert.equal(
    ledger.comparisons.filter((c) => c.comparison !== null).length,
    2,
  );
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
    );
  const markers = ["core.cjs.gz", "candidate-b/core.cjs.gz"].map((f) =>
    readFileSync("../../packages/prompt-optimizer-adapter/releases/" + f)
      .toString("base64")
      .slice(0, 160),
  );
  for (const f of walk(".output/public").filter((f) => f.endsWith(".js"))) {
    const content = readFileSync(f, "utf8");
    assert.ok(
      !markers.some((m) => content.includes(m)) &&
        !content.includes("fixture-workshop-key"),
    );
  }
  result = "PASS_F1102_COMPARISON_BROWSER";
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
    task: "L2-F11-02",
    verificationId: id,
    browser: browserVersion,
    checks,
    actualLoopbackModelRequests: requests.length,
    requests,
    externalRequests: external.length,
    pageErrors: errors,
    realCloudCalls: 0,
    realModelCalls: 0,
    coreInClient: false,
    workerMode:
      "asynchronous built Worker module shares single local PGlite driver; independent business restart tested separately",
    screenshots: [
      "comparison-1366.png",
      "comparison-390.png",
      "comparison-panel-1366.png",
      "comparison-panel-390.png",
    ],
    gate: "NOT_RUN",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/comparison-browser-latest.json",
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
