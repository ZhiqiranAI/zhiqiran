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
  out = path.resolve(".artifacts/f1103-browser", id);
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
  const api = async (url, method = "GET", data) =>
    page.evaluate(
      async ({ url, method, data }) => {
        const session = (await (await fetch("/api/auth/session")).json()).data;
        const response = await fetch(url, {
          method,
          headers: {
            "content-type": "application/json",
            "x-csrf-token": session.csrfToken,
          },
          ...(data ? { body: JSON.stringify(data) } : {}),
        });
        return { status: response.status, data: await response.json() };
      },
      { url, method, data },
    );
  const q = "?expectedToolId=prompt-optimizer";
  await page
    .getByLabel("原提示词", { exact: true })
    .fill("手动保存，无需先试跑");
  await page.getByLabel("提示词名称").fill("独立私有资产");
  await page.getByLabel("标签（逗号分隔）").fill("写作,入门");
  await page
    .getByRole("button", { name: "保存为私有提示词", exact: true })
    .click();
  await expect(page.getByText("打开已保存版本")).toBeVisible();
  assert.equal(requests.length, 0);
  const href = await page.getByText("打开已保存版本").getAttribute("href"),
    assetId = href.split("/").at(-1).split("?")[0],
    v1 = new URL(href, origin).searchParams.get("version");
  await page.getByText("打开已保存版本").click();
  await expect(page.getByLabel("版本草稿")).toHaveValue("手动保存，无需先试跑");
  await page.reload();
  await expect(page.getByLabel("版本草稿")).toHaveValue("手动保存，无需先试跑");
  const first = (await api("/api/prompts/" + assetId + q)).data.data;
  assert.equal(first.selected.id, v1);
  assert.equal(first.tags.length, 2);
  await page.getByLabel("版本草稿").fill("手动修订版本二");
  await page.getByRole("button", { name: "从所选版本创建新版本" }).click();
  await expect(page.getByText(/当前查看 v2/)).toBeVisible();
  const v2 = (await api("/api/prompts/" + assetId + q)).data.data.selected.id;
  assert.equal(new URL(page.url()).searchParams.get("version"), v2);
  await page.reload();
  await expect(page.getByLabel("版本草稿")).toHaveValue("手动修订版本二");
  assert.equal(requests.length, 0);
  const downloadPromise = page.waitForEvent("download");
  await page.getByText("导出所选版本JSON", { exact: true }).click();
  const download = await downloadPromise;
  await download.saveAs(path.join(out, "asset-v2.json"));
  assert.equal(
    JSON.parse(readFileSync(path.join(out, "asset-v2.json"))).selected.text,
    "手动修订版本二",
  );
  checks.push(
    "manual save before optimize/AB makes zero model requests; revision updates the fixed link, reloads v2 and exports its JSON",
  );
  await page.getByLabel("版本草稿").fill("冲突草稿必须保留");
  const other = await api("/api/prompts/" + assetId + "/versions" + q, "POST", {
    idempotencyKey: "remote-branch",
    name: first.name,
    tags: first.tags,
    mode: "system",
    text: "另一窗口修订",
    variables: {},
    baseRevision: 2,
    baseVersionId: v1,
  });
  assert.equal(other.status, 201);
  await page.getByRole("button", { name: "从所选版本创建新版本" }).click();
  await expect(page.getByText(/版本冲突/)).toBeVisible();
  assert.equal(new URL(page.url()).searchParams.get("version"), v2);
  await expect(page.getByLabel("版本草稿")).toHaveValue("冲突草稿必须保留");
  await page.getByText("刷新版本，保留草稿").click();
  await expect(page.getByText(/内容修订 3/)).toBeVisible();
  await expect(page.getByLabel("版本草稿")).toHaveValue("冲突草稿必须保留");
  await page.getByRole("button", { name: "从所选版本创建新版本" }).click();
  await expect(page.getByText(/当前查看 v4/)).toBeVisible();
  const branch = (await api("/api/prompts/" + assetId + q)).data.data.selected;
  assert.equal(branch.parentId, v2);
  const branchUrl = new URL(page.url());
  assert.equal(branchUrl.searchParams.get("version"), branch.id);
  await page.reload();
  await expect(page.getByLabel("版本草稿")).toHaveValue("冲突草稿必须保留");
  checks.push(
    "CAS conflict retains draft; explicit refresh and old-version branch preserve immutable lineage and reload the saved version",
  );
  await page.goto(
    origin + "/prompt-optimizer/prompts/" + assetId + "?version=" + v1,
  );
  await expect(page.getByLabel("版本草稿")).toHaveValue("手动保存，无需先试跑");
  await page.getByText("以此固定版本开始任务").click();
  await expect(page.getByLabel("原提示词", { exact: true })).toHaveValue(
    "手动保存，无需先试跑",
  );
  await page.reload();
  await expect(page.getByLabel("原提示词", { exact: true })).toHaveValue(
    "手动保存，无需先试跑",
  );
  await page.getByRole("button", { name: "生成改写", exact: true }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "请明确任务目标、依据与输出形式，并核对约束。",
  );
  const run1 = new URL(page.url()).searchParams.get("run");
  await page.getByLabel("继续迭代的要求").fill("请分步核对");
  await page.getByRole("button", { name: "按上一版继续迭代" }).click();
  await expect(page.getByLabel("改写正文", { exact: true })).toHaveValue(
    "请分步完成任务，逐项核对约束。",
  );
  const run2 = new URL(page.url()).searchParams.get("run");
  await page.getByLabel("提示词名称").fill("运行来源资产");
  await page
    .getByRole("button", { name: "保存为私有提示词", exact: true })
    .click();
  await expect(page.getByText("打开已保存版本")).toBeVisible();
  const derivedHref = await page
      .getByText("打开已保存版本")
      .getAttribute("href"),
    derivedId = derivedHref.split("/").at(-1).split("?")[0];
  assert.equal(requests.length, 2);
  const derived = (await api("/api/prompts/" + derivedId + q)).data.data;
  assert.equal(derived.selected.origin.id, run2);
  checks.push(
    "fixed old asset reopens in workshop, source-bound optimize/iterate and private save need no AB",
  );
  await page.goto(origin + "/prompt-optimizer/runs/" + run2);
  await expect(
    page.getByRole("heading", { name: "运行详情", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/成功计数 1/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/成功计数 1/)).toBeVisible();
  const history = (await api("/api/prompt-history/runs/" + run2 + q)).data.data;
  assert.equal(history.input.assetRef.versionId, v1);
  assert.equal(history.accounting.attempts, 1);
  assert.equal(history.accounting.costActualKnown, 20);
  const runDownload = page.waitForEvent("download");
  await page.getByText("导出运行JSON").click();
  await (await runDownload).saveAs(path.join(out, "run.json"));
  assert.equal(
    JSON.parse(readFileSync(path.join(out, "run.json"))).run.id,
    run2,
  );
  await page.screenshot({
    path: path.join(out, "assets-1366.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: path.join(out, "assets-390.png"),
    fullPage: true,
  });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1366, height: 1000 });
  checks.push(
    "actual history refresh/export includes frozen reference, input, result, condition and accounting; no replay; responsive screenshots",
  );
  assert.equal((await api("/api/prompts/" + run1 + q)).status, 404);
  assert.equal(
    (await api("/api/prompts/" + assetId + "?expectedToolId=document-qa"))
      .status,
    404,
  );
  assert.equal(
    (await api("/api/prompt-history/runs/" + assetId + q)).status,
    404,
  );
  const otherContext = await browser.newContext();
  await otherContext.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
  const otherPage = await otherContext.newPage();
  await otherPage.goto(
    origin +
      "/auth/login?returnTo=" +
      encodeURIComponent(
        branchUrl.pathname + branchUrl.search,
      ),
  );
  await otherPage.getByRole("button", { name: "使用测试账号二" }).click();
  await otherPage.waitForURL(branchUrl.href);
  const otherAccess = await otherPage.request.get(
    origin + "/api/prompts/" + assetId + q + "&versionId=" + branch.id,
  );
  assert.equal(otherAccess.status(), 404);
  await otherContext.close();
  checks.push(
    "SSO return preserves only fixed IDs; cross-user and mixed tool/resource IDs fail closed",
  );
  await page.getByRole("button", { name: "删除运行（30天内可恢复）" }).click();
  await page.waitForURL("**/prompt-optimizer/runs");
  await page.getByRole("button", { name: "查看回收站" }).click();
  await page
    .getByRole("button", { name: "恢复运行 " + run2, exact: true })
    .click();
  assert.equal((await api("/api/prompt-history/runs/" + run2 + q)).status, 200);
  assert.equal((await api("/api/prompts/" + derivedId + q)).status, 404);
  await page.goto(branchUrl.href);
  await expect(page.getByLabel("版本草稿")).toHaveValue("冲突草稿必须保留");
  await page.getByRole("button", { name: "删除资产（30天内可恢复）" }).click();
  await page.waitForURL("**/prompt-optimizer/prompts");
  await page.getByRole("button", { name: "查看回收站" }).click();
  await page
    .getByRole("button", { name: "恢复 " + first.name, exact: true })
    .click();
  const restored = (await api("/api/prompts/" + assetId + q)).data.data;
  assert.equal(restored.versions.length, 4);
  assert.equal((await api("/api/prompt-history/runs/" + run1 + q)).status, 404);
  await page.goto(branchUrl.href);
  await expect(page.getByLabel("版本草稿")).toHaveValue("冲突草稿必须保留");
  checks.push(
    "30 day history/asset trash restore reopens the fixed branch without resurrecting stale downstream grants",
  );
  await context.addCookies([
    { name: "zr_xyz_session", value: "expired-and-revoked", url: origin },
  ]);
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("heading", { name: "请重新确认访问权限" }),
  ).toBeVisible();
  await expect(page.getByLabel("版本草稿")).toHaveCount(0);
  assert.equal(requests.length, 2);
  checks.push(
    "revoked session clears private content; all reads/saves/exports/restores never dispatch models",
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
  assert.equal(requests.length, 2);
  server.kill("SIGUSR2");
  for (let i = 0; i < 100 && !existsSync(path.join(out, "ledger.json")); i++)
    await pause(50);
  const ledger = JSON.parse(readFileSync(path.join(out, "ledger.json")));
  assert.equal(ledger.attempts, 2);
  assert.equal(ledger.successes, 2);
  assert.equal(ledger.providerSeats, 0);
  assert.equal(ledger.costReserved, 0);
  assert.equal(ledger.costActual, 40);
  assert.ok(ledger.sourceEdges > 5);
  result = "PASS_F1103_ASSET_HISTORY_BROWSER";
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
    task: "L2-F11-03",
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
    screenshots: ["assets-1366.png", "assets-390.png"],
    gate: "NOT_RUN",
  };
  writeFileSync(
    path.join(out, "receipt.json"),
    JSON.stringify(receipt, null, 2) + "\n",
  );
  writeFileSync(
    ".artifacts/assets-browser-latest.json",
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
