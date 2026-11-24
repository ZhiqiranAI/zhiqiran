import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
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
const confirmPayment = process.argv[2] === "confirm-payment";
const reconcilePayment = process.argv[2] === "reconcile-payment";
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
const { PGlite } = await import("@electric-sql/pglite");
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
      NODE_OPTIONS: "--import=tsx " + process.env.NODE_OPTIONS,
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
  if (reconcilePayment) {
    const channel = new PGlite(dbDirectory);
    try {
      await channel.transaction(async (tx) => {
        await tx.exec(`SET LOCAL learn.runtime_mode='fixture'; SET LOCAL learn.surface='learner';
          SET LOCAL learn.actor_id='fixture-other'`);
        const result = await tx.query(
          "SELECT public.learn_simulate_alipay_payment($1) receipt",
          [orderNo],
        );
        assert.equal(result.rows[0].receipt.status, "succeeded");
        const local = await tx.query(
          "SELECT status FROM learn_course_orders WHERE order_no=$1",
          [orderNo],
        );
        assert.equal(local.rows[0].status, "pending_payment");
      });
    } finally {
      await channel.close();
    }
  }
  await start();
  const restarted = await context();
  const recovery = await restarted.newPage();
  await recovery.goto(receipt);
  await login(recovery, orderBuyer);
  if (reconcilePayment) {
    await expect
      .poll(async () => {
        const response = await restarted.request.get(api);
        return (await response.json()).data?.status;
      })
      .toBe("paid");
    await recovery.reload();
    await expect(recovery.getByRole("status")).toHaveText("已支付");
  } else {
    await expect(recovery.getByRole("status")).toHaveText("待支付");
    assert.deepEqual(
      (await (await restarted.request.get(api)).json()).data,
      order,
    );
    await recovery.getByRole("button", { name: "查询支付结果" }).click();
    await expect(recovery.getByRole("alert")).toContainText("订单仍待支付");
  }

  let finalOrder = order;
  let settlement;
  let reconciliation;
  if (confirmPayment || reconcilePayment) {
    const button = recovery.getByRole("button", { name: "确认模拟支付" });
    if (reconcilePayment) {
      await recovery.getByRole("link", { name: "返回学习" }).click();
    } else {
      await button.click();
    }
    await expect(recovery).toHaveURL(origin + lesson);
    const video = recovery.locator("video");
    await expect(video).toBeVisible();
    await video.evaluate(async (element) => {
      element.muted = true;
      await element.play();
    });
    await expect
      .poll(() => video.evaluate((element) => element.currentTime))
      .toBeGreaterThan(0.1);
    await recovery.goto(receipt);
    await expect(recovery.getByRole("status")).toHaveText("已支付");
    await expect(button).toHaveCount(0);
    finalOrder = (await (await restarted.request.get(api)).json()).data;
    const {
      data: { csrfToken },
    } = await (await restarted.request.get("/api/auth/session")).json();
    const repeated = await restarted.request.post(api + "/confirm-payment", {
      headers: { Origin: origin, "X-CSRF-Token": csrfToken },
      data: {},
    });
    assert.equal(repeated.status(), 200);
    assert.deepEqual((await repeated.json()).data, finalOrder);
    await recovery.goto(
      "/courses/prompt-basics-paid/lessons/prompt-basics-paid.model-demo",
    );
    await expect(
      recovery.getByRole("heading", { name: "本课节需开通课程" }),
    ).toBeVisible();
    if (reconcilePayment) {
      await stop();
      const duplicate = "sim_" + randomUUID();
      const channel = new PGlite(dbDirectory);
      try {
        await channel.query(
          "INSERT INTO learn_wechat_mock_results(order_no,transaction_no,amount_minor,currency,status) VALUES($1,$2,1990,'CNY','succeeded')",
          [orderNo, duplicate],
        );
      } finally {
        await channel.close();
      }
      await start();
      const operatorContext = await context();
      const operator = await operatorContext.newPage();
      await operator.goto("/manage/operations");
      await login(operator, "fixture-reviewer");
      await operator.getByRole("button", { name: "读取支付对账" }).click();
      await expect(
        operator.getByRole("cell", { name: "支付宝测试" }),
      ).toBeVisible();
      await expect(operator.getByText("订单授权有效 · 可学")).toBeVisible();
      await operator.getByRole("button", { name: "查单并对账" }).click();
      await expect(operator.getByText(/重复扣款 · 待处理/)).toBeVisible();
      await operator.getByLabel("处理记录").fill("在原渠道核对多收款（测试）");
      await operator.getByRole("button", { name: "登记跟进" }).click();
      await expect(operator.getByText(/重复扣款 · 已登记跟进/)).toBeVisible();
      const refundNo = "browser-refund-" + randomUUID();
      await operator
        .getByLabel("渠道", { exact: true })
        .selectOption("wechat_mock");
      await operator.getByLabel("原渠道流水").fill(duplicate);
      await operator.getByLabel("退款回执号").fill(refundNo);
      await operator.getByLabel("已退款金额（最小货币单位）").fill("1990");
      await operator.getByRole("button", { name: "登记已退款" }).click();
      await expect(operator.getByText(/重复扣款 · 已解决/)).toBeVisible();
      await expect(operator.getByText("订单授权有效 · 可学")).toBeVisible();
      const report = await operatorContext.request.get(
        "/api/manage/operations/payments",
      );
      assert.equal(report.status(), 200);
      reconciliation = { refundNo, ...(await report.json()).data };
      assert.equal(
        reconciliation.channels.find((item) => item.channel === "wechat_mock")
          .differenceMinor,
        0,
      );
      console.log(
        "PASS background check after restart and operations UI for duplicate/refund",
      );
    }
    await stop();
    const evidenceDb = new PGlite(dbDirectory);
    try {
      const { rows } = await evidenceDb.query(
        `SELECT p.transaction_no AS "transactionNo", p.enrollment_id AS "enrollmentId",
          p.paid_at::text AS "paidAt", r.status AS "channelStatus"
          FROM learn_course_payments p JOIN learn_alipay_mock_results r USING(order_no,transaction_no)
          WHERE p.order_no=$1`,
        [orderNo],
      );
      assert.equal(rows.length, 1);
      assert.match(rows[0].transactionNo, /^sim_/);
      assert.equal(rows[0].channelStatus, "succeeded");
      settlement = rows[0];
    } finally {
      await evidenceDb.close();
    }
    console.log(
      "PASS mock payment, original lesson playback, repeated confirmation and course isolation",
    );
  }

  const handoff = path.join(
    directory,
    confirmPayment || reconcilePayment
      ? "payment-handoff.json"
      : "handoff.json",
  );
  await writeFile(
    handoff,
    JSON.stringify(
      {
        dbDirectory,
        accountId: orderBuyer,
        receipt,
        api,
        order: finalOrder,
        settlement,
        reconciliation,
      },
      null,
      2,
    ) + "\n",
  );
  const output = process.env.LEARN_FIRST_BATCH_EVIDENCE;
  if (output && (confirmPayment || reconcilePayment)) {
    const label = reconcilePayment
      ? "course-reconciliation-browser"
      : "course-payment-browser";
    await writeFile(
      path.join(output, label + ".json"),
      JSON.stringify(
        {
          verificationId: process.env.LEARN_VERIFICATION_ID,
          scope: "fixture",
          result: reconcilePayment
            ? "PASS_COURSE_RECONCILIATION_BROWSER_FIXTURE"
            : "PASS_COURSE_PAYMENT_BROWSER_FIXTURE",
          order: finalOrder,
          settlement,
          reconciliation,
        },
        null,
        2,
      ) + "\n",
    );
  }
  console.log(
    "PASS outline and lesson checkout, owner refresh and restart, blocked purchase and sale management",
  );
  console.log("Order handoff: " + handoff);
} catch (error) {
  // Keep minified source lines from obscuring the server error.
  console.error(
    logs
      .split("\n")
      .filter((line) => line.length < 2000)
      .slice(-40)
      .join("\n"),
  );
  throw error;
} finally {
  await browser?.close();
  await stop();
}
