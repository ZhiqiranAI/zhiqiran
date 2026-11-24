import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";

if (
  process.env.LEARN_ADAPTER_MODE !== "fixture" ||
  process.env.LEARN_LOCAL_FIXTURE !== "1"
)
  throw new Error("COURSE_ORDERS_BROWSER_FIXTURE_ONLY");

const origin = "http://127.0.0.1:3020";
const course = "/courses/prompt-basics";
const lesson = course + "/lessons/prompt-basics.model-demo";
const orderBuyer = "fixture-other";
await mkdir(".artifacts", { recursive: true });
const directory = await mkdtemp(path.resolve(".artifacts/course-orders-"));
const dbDirectory = path.join(directory, "db");
const require = createRequire(
  path.join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json",
  ),
);
const { chromium, expect } = require("playwright/test");
let logs = "",
  browser,
  server;
async function start() {
  server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      LEARN_TEST_CHECKOUT: "1",
      LEARN_MARKDOWN_READER: "1",
      LEARN_FIXTURE_DIRECTORY: dbDirectory,
      NODE_OPTIONS: process.env.NODE_OPTIONS + " --import=tsx",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => {
      logs += chunk;
    });
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null || attempt === 100)
      throw new Error("Learn server unavailable");
    try {
      if ((await fetch(origin + "/api/health")).ok) break;
    } catch {}
    await pause(100);
  }
}
async function stop() {
  const child = server;
  server = undefined;
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const closed = new Promise((done) => child.once("close", done));
  child.kill("SIGTERM");
  await Promise.race([closed, pause(3000)]);
  if (child.exitCode === null && child.signalCode === null)
    child.kill("SIGKILL");
  await closed;
}

try {
  await start();
  browser = await chromium.launch({
    args: [
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
    ],
  });

  async function context() {
    const result = await browser.newContext({
      baseURL: origin,
      serviceWorkers: "block",
    });
    await result.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    return result;
  }
  async function login(page, account) {
    await page.getByLabel("合成账号").selectOption(account);
    await page.getByRole("button", { name: "使用本地学习账号登录" }).click();
  }
  const buyer = await context();
  const page = await buyer.newPage();
  await page.goto(course);
  await page.getByRole("link", { name: "查看购课方案" }).click();
  await login(page, orderBuyer);
  await expect(page).toHaveURL(origin + course + "/buy");
  await expect(
    page.getByRole("heading", { name: "开通提示词基础" }),
  ).toBeVisible();
  await expect(page.getByText(/19\.90 CNY/)).toBeVisible();
  await expect(page.getByText("用同一组输入比较输出")).toBeVisible();
  await expect(page.getByRole("link", { name: "返回学习" })).toHaveAttribute(
    "href",
    course,
  );

  await buyer.clearCookies();
  await page.goto(lesson);
  await expect(
    page.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "查看购课方案" }).click();
  await login(page, orderBuyer);
  await expect(page).toHaveURL(
    origin + course + "/buy?lessonId=prompt-basics.model-demo",
  );
  await page.getByRole("button", { name: "模拟支付宝（测试）" }).click();
  await expect(page).toHaveURL(/\/workspace\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("status")).toHaveText("待支付");
  const receipt = new URL(page.url()).pathname;
  const orderNo = receipt.split("/").at(-1);
  await page.reload();
  await expect(page.getByText(orderNo, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "返回学习" })).toHaveAttribute(
    "href",
    lesson,
  );
  await page.getByRole("link", { name: "返回学习" }).click();
  await expect(
    page.getByRole("heading", { name: "本课节需开通课程" }),
  ).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
  await page.getByRole("link", { name: "本人课程订单" }).click();
  await page.getByRole("link", { name: new RegExp(orderNo) }).click();
  await expect(page).toHaveURL(origin + receipt);
  const api = "/api/orders/" + orderNo;
  const response = await buyer.request.get(api);
  assert.equal(response.status(), 200);
  const { data: order } = await response.json();
  assert.equal(order.status, "pending_payment");
  assert.equal(order.returnPath, lesson);
  assert.equal(order.amountMinor, 1990);
  assert.equal(order.environment, "test");

  await page.goto("/courses/prompt-basics-paid/buy");
  await expect(page.getByText("该课程当前未上架销售。")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "模拟支付宝（测试）" }),
  ).toHaveCount(0);

  const other = await context();
  const learner = await other.newPage();
  await learner.goto(course + "/buy");
  await login(learner, "fixture-learner");
  await expect(learner).toHaveURL(origin + course);
  await expect(learner.getByRole("link", { name: "查看购课方案" })).toHaveCount(
    0,
  );
  const denied = await learner.goto(receipt);
  assert.equal(denied.status(), 404);
  assert.ok(!(await denied.text()).includes("19.90"));
  assert.equal((await other.request.get(api)).status(), 404);
  assert.deepEqual(
    (await (await other.request.get("/api/orders")).json()).data,
    [],
  );

  const adminContext = await context();
  const admin = await adminContext.newPage();
  await admin.goto("/manage/courses");
  await login(admin, "fixture-reviewer");
  await admin.getByRole("button", { name: "提示词基础 · 读取工作稿" }).click();
  await admin.getByRole("button", { name: "读取销售配置" }).click();
  await expect(admin.getByLabel("售价（人民币分）")).toHaveValue("1990");
  await expect(admin.getByLabel("上架测试销售")).toBeChecked();
  await admin.getByLabel("售价（人民币分）").fill("2090");
  await admin.getByLabel("上架测试销售").uncheck();
  await admin.getByRole("button", { name: "保存销售配置" }).click();
  await expect(admin.getByText("已下架测试销售。")).toBeVisible();
  await page.goto(course + "/buy");
  await expect(page.getByText("该课程当前未上架销售。")).toBeVisible();
  await admin.getByLabel("售价（人民币分）").fill("1990");
  await admin.getByLabel("上架测试销售").check();
  await admin.getByRole("button", { name: "保存销售配置" }).click();
  await expect(admin.getByText("已上架测试销售。")).toBeVisible();

  await stop();
  await start();
  const restarted = await context();
  const recovery = await restarted.newPage();
  await recovery.goto(receipt);
  await login(recovery, orderBuyer);
  await expect(recovery.getByRole("status")).toHaveText("待支付");
  assert.deepEqual(
    (await (await restarted.request.get(api)).json()).data,
    order,
  );

  const handoff = path.join(directory, "handoff.json");
  await writeFile(
    handoff,
    JSON.stringify(
      { dbDirectory, accountId: orderBuyer, receipt, api, order },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "PASS outline and lesson checkout, owner refresh and restart, blocked purchase and sale management",
  );
  console.log("Pending order handoff: " + handoff);
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  await browser?.close();
  await stop();
}
