import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import {
  seedCourseSales,
  seedOnlineReader,
} from "../scripts/online-course-fixture";
import { type CourseOrder, checkPaymentPath } from "../src/course-sales";
import {
  type PaymentOperations,
  type TestPaymentChannel,
  paymentOperationsPath,
} from "../src/payment-operations";
import { createAlipayMockApi } from "../src/server/alipay-mock.server";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { type PaymentReceipt } from "../src/server/course-payment-channel.server";
import { runPaymentChecks } from "../src/server/course-payment-operations.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { createRuntime } from "../src/server/runtime.server";
import { commandSelf } from "../src/server/self-entitlements.server";
import { fixture, person, reset } from "./platform-fixture";

const origin = "http://127.0.0.1:3020";
const course = "/courses/prompt-basics";
const lessonId = "prompt-basics.model-demo";
const lesson = course + "/lessons/" + lessonId;
const checkout = "/api" + course + "/checkout";
const operator = "fixture-reviewer";
let directory: string;
let baseline: string;
let path: string;
const evidence = new Map<string, unknown>();
let store: Awaited<ReturnType<typeof fixture>>;
const authority = createFixtureAuthority();
const buyers = [
  "fixture-other",
  "fixture-wechat",
  "fixture-mismatch",
  "fixture-legacy",
];
const sessions = new Map(
  [...buyers, operator].map((user) => [
    user,
    "zr_xyz_session=" + authority.login(user),
  ]),
);
const database = (
  role: "learn_web_runtime" | "learn_worker_runtime",
  mode: "fixture" | "real" = "fixture",
) =>
  createDatabase(
    {
      transaction: (work) =>
        store.pg.transaction(async (tx) => {
          await tx.exec("SET LOCAL ROLE " + role);
          return work(tx as SqlConnection);
        }),
    },
    mode,
  );
const db = database("learn_web_runtime");
const worker = database("learn_worker_runtime");
const simulate = createAlipayMockApi(async () => db);
const runtime = createRuntime(
  readConfig({ LEARN_TEST_CHECKOUT: "1" }),
  authority,
  fetch,
  async () => db,
);

async function migration(name: string) {
  await store.pg.exec(
    await readFile(
      new URL("../db/initialization/" + name, import.meta.url),
      "utf8",
    ),
  );
}

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "learn-payment-check-"));
  baseline = join(directory, "baseline");
  store = await fixture(baseline);
  await reset(store.pg);
  for (const name of [
    "048-retire-offline-teaching.sql",
    "049-online-retirement-fence.sql",
    "050-online-course-reader.sql",
    "051-course-test-orders.sql",
    "052-course-test-payments.sql",
  ])
    await migration(name);
  await store.pg.exec(
    "CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime",
  );
  await migration("permissions.sql");
  await seedOnlineReader(store.pg, false);
  await seedCourseSales(store.pg);
  await store.pg.exec(`
    INSERT INTO learn_operations_grants VALUES('fixture-reviewer','2099-01-01',false);
    INSERT INTO learn_people_admins VALUES('fixture-reviewer','prompt-basics','2099-01-01',false);
    INSERT INTO learn_accounts(user_id) VALUES('fixture-wechat'),('fixture-mismatch'),('fixture-legacy');
  `);
  // Seed a paid 052 order through the old public flow before upgrading.
  const previous = await order("fixture-legacy");
  expect(
    await request(
      "/api/orders/" + previous.orderNo + "/confirm-payment",
      "fixture-legacy",
      {},
    ),
  ).toMatchObject({ status: 200, data: { status: "paid" } });
  await migration("053-course-payment-reconciliation.sql");
  await migration("permissions.sql");
  await runPaymentChecks(worker);
  await store.pg.close();
}, 30000);

beforeEach(async () => {
  path = join(directory, randomUUID());
  await cp(baseline, path, { recursive: true });
  store = await fixture(path, false);
});
afterEach(async () => {
  if (store?.pg && !store.pg.closed) await store.pg.close();
});
afterAll(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
  if (evidence.size === 7) {
    const artifacts = resolve(".artifacts");
    await mkdir(artifacts, { recursive: true });
    const receipt = await mkdtemp(join(artifacts, "payment-reconciliation-"));
    const filename = join(receipt, "simulated-evidence.json");
    const bytes =
      JSON.stringify(
        {
          scope: "F16-03 fixture only",
          verificationId: process.env.LEARN_VERIFICATION_ID,
          formalMerchantEvidence: "NOT_RUN",
          results: Object.fromEntries(evidence),
        },
        null,
        2,
      ) + "\n";
    await writeFile(filename, bytes);
    const output = process.env.LEARN_FIRST_BATCH_EVIDENCE;
    if (output)
      await writeFile(
        join(output, "course-reconciliation-fixture.json"),
        bytes,
      );
    console.log("AC-PAY-01/02 fixture evidence " + filename);
  }
});

async function request(path: string, user?: string, body?: object) {
  const headers = new Headers();
  if (user) headers.set("cookie", sessions.get(user)!);
  if (body) {
    const session = await runtime.api(
      new Request(origin + "/api/auth/session", { headers }),
    );
    headers.set("origin", origin);
    headers.set("Content-Type", "application/json");
    headers.set("X-CSRF-Token", (await session.json()).data.csrfToken);
  }
  const result = await runtime.api(
    new Request(origin + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body && JSON.stringify(body),
    }),
  );
  expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  return { status: result.status, ...(await result.json()) };
}

async function order(user: string): Promise<CourseOrder> {
  const quote = await request(checkout + "?lessonId=" + lessonId, user);
  expect(quote).toMatchObject({
    status: 200,
    data: { checkout: { state: "available", returnPath: lesson } },
  });
  const response = await request(checkout, user, {
    lessonId,
    quote: quote.data.checkout.quote,
  });
  expect(response.status).toBe(201);
  return response.data.order;
}

async function fact(orderNo: string) {
  const report = await request(paymentOperationsPath, operator);
  expect(report.status).toBe(200);
  const data: PaymentOperations = report.data;
  const local = data.orders.find((item) => item.orderNo === orderNo);
  expect(local).toBeDefined();
  return {
    local,
    differences: data.differences.filter((item) => item.orderNo === orderNo),
    channels: data.channels,
  };
}

async function provider(orderNo: string) {
  return (
    await store.pg.query(
      "SELECT channel,transaction_no,amount_minor,currency,status FROM learn_test_channel_receipts WHERE order_no=$1 ORDER BY channel",
      [orderNo],
    )
  ).rows;
}

async function refund(
  channel: string,
  transactionNo: string,
  refundNo: string,
  amountMinor: number,
  currency = "CNY",
) {
  return request(paymentOperationsPath, operator, {
    action: "record_refund",
    channel,
    transactionNo,
    refundNo,
    amountMinor,
    currency,
  });
}

const statementTable: Record<TestPaymentChannel, string> = {
  alipay_mock: "learn_alipay_mock_results",
  wechat_mock: "learn_wechat_mock_results",
};

async function statement(
  orderNo: string,
  amountMinor: number,
  status = "succeeded",
  channel: TestPaymentChannel = "wechat_mock",
) {
  const tx = "sim_" + randomUUID();
  await store.pg.query(
    "INSERT INTO " +
      statementTable[channel] +
      "(order_no,transaction_no,amount_minor,currency,status) VALUES($1,$2,$3,'CNY',$4)",
    [orderNo, tx, amountMinor, status],
  );
  return tx;
}

async function reader(user: string, unlocked: boolean) {
  const current = await request("/api" + lesson, user);
  expect(current.status).toBe(200);
  if (!unlocked) {
    expect(current.data).toMatchObject({
      state: "purchase_required",
      entitled: false,
    });
    expect(current.data).not.toHaveProperty("lesson");
    return;
  }
  expect(current.data).toMatchObject({
    state: "ready",
    lesson: { id: lessonId, format: "video" },
  });
  const video = current.data.lesson.study.video.segments[0];
  const media = await runtime.api(
    new Request(origin + video.url, {
      headers: { cookie: sessions.get(user)! },
    }),
  );
  expect(media.ok).toBe(true);
  expect(media.headers.get("Content-Type")).toContain("video/");
  await media.arrayBuffer();
}

async function restart() {
  await store.pg.close();
  store = await fixture(path, false);
}

function interruptBeforeCommit(orderNo: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
      import { PGlite } from "@electric-sql/pglite";
      const pg = new PGlite(process.argv[1]);
      await pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE learn_worker_runtime; SET LOCAL learn.runtime_mode='fixture'");
        const result = await tx.query("SELECT public.learn_run_test_payment_checks(20) checked");
        if (result.rows[0].checked !== 1) throw new Error("Expected one checked order");
        await tx.exec("RESET ROLE");
        const write = await tx.query(
          "SELECT o.status,e.active FROM learn_course_orders o " +
          "JOIN learn_course_payments p USING(order_no) JOIN learn_enrollments e ON e.id=p.enrollment_id WHERE o.order_no=$1",
          [process.argv[2]],
        );
        if (write.rows.length !== 1 || write.rows[0].status !== "paid" || !write.rows[0].active)
          throw new Error("Expected an applied grant before interruption");
        process.stdout.write("payment-processed-before-commit\\n");
        await new Promise((resolve) => setTimeout(resolve, 60000));
      });
    `,
        path,
        orderNo,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let output = "",
      errors = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("Interruption checkpoint timed out: " + errors));
    }, 15000);
    child.stdout.setEncoding("utf8").on("data", (value) => {
      output += value;
      if (output.includes("payment-processed-before-commit"))
        child.kill("SIGKILL");
    });
    child.stderr.setEncoding("utf8").on("data", (value) => {
      errors += value;
    });
    child.once("error", reject);
    child.once("close", (code, signal) => {
      clearTimeout(timer);
      if (
        signal === "SIGKILL" &&
        output.includes("payment-processed-before-commit")
      )
        resolve();
      else
        reject(
          new Error(
            "Did not reach interruption checkpoint: " + code + " " + errors,
          ),
        );
    });
  });
}

it("AC-PAY-02-REFUND-SOURCE upgrades a task-4 payment and a full provider refund revokes only its source", async () => {
  const buyer = "fixture-legacy";
  const [{ order_no: orderNo }] = (
    await store.pg.query<{ order_no: string }>(
      "SELECT order_no FROM learn_course_orders WHERE user_id=$1",
      [buyer],
    )
  ).rows;
  const state = await fact(orderNo);
  expect(state.local).toMatchObject({
    status: "paid",
    sourceActive: true,
    effectiveAccess: true,
  });
  await reader(buyer, true);
  const tx = state.local!.transactionNo!;
  const [{ enrollment_id: enrollmentId }] = (
    await store.pg.query<{ enrollment_id: string }>(
      "SELECT enrollment_id FROM learn_course_payments WHERE order_no=$1",
      [orderNo],
    )
  ).rows;
  await store.pg.query(
    "INSERT INTO learn_lesson_continuations(enrollment_id,lesson_id,revision,position_ms,draft,preparation) VALUES($1,$2,1,250,'legacy history','drafting')",
    [enrollmentId, lessonId],
  );
  const history = () =>
    store.pg.query(
      "SELECT * FROM learn_lesson_continuations WHERE enrollment_id=$1",
      [enrollmentId],
    );
  const before = (await history()).rows;
  expect(await refund("alipay_mock", tx, "legacy-full", 1990)).toMatchObject({
    status: 200,
    data: { status: "refunded" },
  });
  await restart();
  expect(await refund("alipay_mock", tx, "legacy-full", 1990)).toMatchObject({
    status: 200,
    data: { status: "refunded" },
  });
  const fullRefund = await fact(orderNo);
  expect(fullRefund).toMatchObject({
    local: { status: "refunded", sourceActive: false, effectiveAccess: false },
    channels: [
      {
        channel: "alipay_mock",
        grossMinor: 1990,
        refundedMinor: 1990,
        netMinor: 0,
        creditedMinor: 0,
        differenceMinor: 0,
      },
    ],
  });
  expect((await history()).rows).toEqual(before);
  await reader(buyer, false);
  evidence.set("task4UpgradeAndFullRefund", {
    ...fullRefund,
    historyPreserved: true,
  });
});

it("AC-PAY-02-RECOVERY-DUPLICATE recovers a lost Alipay notification and an interrupted settlement, then reconciles duplicate and primary refunds", async () => {
  const buyer = "fixture-other";
  expect(
    await request(
      "/api" + course + "/lessons/prompt-basics.what-is-a-prompt",
      buyer,
    ),
  ).toMatchObject({ status: 200, data: { state: "ready" } });
  await reader(buyer, false);
  const pending = await order(buyer);
  const { orderNo } = pending;
  const check = checkPaymentPath(orderNo);
  expect(await request(check, buyer, { action: "check" })).toMatchObject({
    status: 200,
    data: { status: "pending_payment" },
  });
  expect(await provider(orderNo)).toEqual([]);
  expect(
    await request(check, "fixture-wechat", { action: "check" }),
  ).toMatchObject({ status: 404 });

  const receipt = (await simulate(person(buyer)).confirm(
    pending,
  )) as PaymentReceipt;
  expect(receipt).toMatchObject({
    merchantOrderNo: orderNo,
    amountMinor: 1990,
    currency: "CNY",
    status: "succeeded",
    simulated: true,
  });
  expect((await fact(orderNo)).local).toMatchObject({
    status: "pending_payment",
    sourceActive: false,
    effectiveAccess: false,
  });
  await store.pg.close();
  await interruptBeforeCommit(orderNo);
  store = await fixture(path, false);
  expect(await provider(orderNo)).toMatchObject([
    { transaction_no: receipt.transactionNo, status: "succeeded" },
  ]);
  const interrupted = await fact(orderNo);
  expect(interrupted.local).toMatchObject({
    status: "pending_payment",
    sourceActive: false,
    effectiveAccess: false,
    receipts: [
      {
        channel: "alipay_mock",
        status: "succeeded",
        amountMinor: 1990,
        transactionNo: receipt.transactionNo,
      },
    ],
  });
  const parallel = await Promise.all([
    runPaymentChecks(worker),
    runPaymentChecks(worker),
  ]);
  expect(parallel.sort()).toEqual([0, 1]);
  expect(await request("/api/orders/" + orderNo, buyer)).toMatchObject({
    data: { status: "paid", returnPath: lesson },
  });
  await reader(buyer, true);
  await reader("fixture-wechat", false);

  const duplicate = await statement(orderNo, 1990);
  await runPaymentChecks(worker);
  const duplicateDetected = await fact(orderNo);
  expect(duplicateDetected).toMatchObject({
    local: {
      status: "paid",
      channel: "alipay_mock",
      transactionNo: receipt.transactionNo,
      sourceActive: true,
      effectiveAccess: true,
    },
    differences: [
      {
        kind: "duplicate_charge",
        state: "open",
        channel: "wechat_mock",
        transactionNo: duplicate,
      },
    ],
    channels: [
      {
        channel: "alipay_mock",
        netMinor: 3980,
        creditedMinor: 3980,
        differenceMinor: 0,
      },
      {
        channel: "wechat_mock",
        grossMinor: 1990,
        netMinor: 1990,
        creditedMinor: 0,
        differenceMinor: 1990,
      },
    ],
  });
  const acknowledgement = {
    action: "acknowledge",
    id: duplicateDetected.differences[0].id,
    note: "在原渠道核对多收款（测试）",
  };
  expect(await request(paymentOperationsPath, buyer)).toMatchObject({
    status: 403,
  });
  expect(
    await request(paymentOperationsPath, buyer, acknowledgement),
  ).toMatchObject({ status: 403 });
  expect(
    await request(paymentOperationsPath, operator, acknowledgement),
  ).toMatchObject({
    status: 200,
    data: { differences: [{ state: "acknowledged" }] },
  });
  expect(
    await refund("alipay_mock", duplicate, "wrong-channel", 1990),
  ).toMatchObject({ status: 409 });
  expect(
    await refund("wechat_mock", duplicate, "wrong-currency", 1990, "USD"),
  ).toMatchObject({ status: 409 });
  expect(
    await refund("wechat_mock", duplicate, "too-much", 1991),
  ).toMatchObject({ status: 409 });

  expect(
    await refund("wechat_mock", duplicate, "duplicate-full", 1990),
  ).toMatchObject({ status: 200, data: { status: "paid" } });
  await restart();
  expect(
    await refund("wechat_mock", duplicate, "duplicate-full", 1990),
  ).toMatchObject({ status: 200, data: { status: "paid" } });
  expect(
    await refund("wechat_mock", duplicate, "duplicate-full", 1000),
  ).toMatchObject({ status: 409 });
  const duplicateRefunded = await fact(orderNo);
  expect(duplicateRefunded).toMatchObject({
    local: { status: "paid", sourceActive: true, effectiveAccess: true },
    differences: [
      {
        kind: "duplicate_charge",
        state: "resolved",
        refundedMinor: 1990,
        note: acknowledgement.note,
      },
    ],
    channels: [
      {
        channel: "alipay_mock",
        netMinor: 3980,
        creditedMinor: 3980,
        differenceMinor: 0,
      },
      {
        channel: "wechat_mock",
        grossMinor: 1990,
        netMinor: 0,
        creditedMinor: 0,
        differenceMinor: 0,
      },
    ],
  });
  await reader(buyer, true);

  const grants = await store.pg.query<{ id: string; self_revision: number }>(
    "SELECT id,self_revision FROM learn_enrollments WHERE user_id=$1",
    [buyer],
  );
  expect(grants.rows).toHaveLength(1);
  const { id, self_revision } = grants.rows[0];
  await store.pg.query(
    "INSERT INTO learn_lesson_continuations(enrollment_id,lesson_id,revision,position_ms,draft,preparation) VALUES($1,$2,7,450,'gift history','drafting')",
    [id, lessonId],
  );
  const history = () =>
    store.pg.query(
      "SELECT * FROM learn_lesson_continuations WHERE enrollment_id=$1",
      [id],
    );
  const before = (await history()).rows;
  expect(
    await commandSelf(db, person(operator), {
      action: "grant",
      expectedRevision: self_revision,
      offeringId: "prompt-basics.online",
      userId: buyer,
      requestId: randomUUID(),
      validFrom: "2020-01-01T00:00:00Z",
      validUntil: "2098-01-01T00:00:00Z",
    }),
  ).toMatchObject({ enrollmentId: id });

  expect(
    await refund("alipay_mock", receipt.transactionNo, "purchase-part", 500),
  ).toMatchObject({ status: 200, data: { status: "paid" } });
  expect((await fact(orderNo)).local).toMatchObject({
    sourceActive: true,
    effectiveAccess: true,
  });
  expect(
    await refund("alipay_mock", receipt.transactionNo, "purchase-rest", 1490),
  ).toMatchObject({ status: 200, data: { status: "refunded" } });
  await restart();
  expect(
    await request(paymentOperationsPath, operator, {
      action: "reconcile",
      orderNo,
    }),
  ).toMatchObject({ status: 200, data: { status: "refunded" } });
  const originalRefunded = await fact(orderNo);
  expect(originalRefunded).toMatchObject({
    local: { status: "refunded", sourceActive: false, effectiveAccess: true },
    channels: [
      {
        channel: "alipay_mock",
        netMinor: 1990,
        creditedMinor: 1990,
        differenceMinor: 0,
      },
      {
        channel: "wechat_mock",
        netMinor: 0,
        creditedMinor: 0,
        differenceMinor: 0,
      },
    ],
  });
  expect((await history()).rows).toEqual(before);
  expect(
    (
      await store.pg.query(
        "SELECT id,active,valid_until::date::text expiry FROM learn_enrollments WHERE user_id=$1",
        [buyer],
      )
    ).rows,
  ).toEqual([{ id, active: true, expiry: "2098-01-01" }]);
  expect(
    (
      await store.pg.query(
        "SELECT order_no FROM learn_course_payments WHERE order_no=$1",
        [orderNo],
      )
    ).rows,
  ).toHaveLength(1);
  await reader(buyer, true);
  expect(
    await request(
      "/api/courses/prompt-basics-paid/lessons/prompt-basics-paid.model-demo",
      buyer,
    ),
  ).toMatchObject({ data: { state: "purchase_required" } });
  expect(
    await request("/api" + course + "/lessons/prompt-basics.rewrite-a-prompt"),
  ).toMatchObject({ data: { state: "ready" } });
  evidence.set("lostNotificationAndInterruptedSettlement", {
    providerReceipt: receipt,
    interruption: "SIGKILL before COMMIT",
    interrupted,
    recovered: duplicateDetected.local,
    appliedSources: 1,
  });
  evidence.set("crossChannelDuplicateAndRefunds", {
    duplicateDetected,
    duplicateRefunded,
    originalRefunded,
    historyPreserved: true,
  });
});

const testChannels = ["alipay_mock", "wechat_mock"] as const;

it.each(testChannels)(
  "AC-PAY-02-LATE-%s keeps a canceled order locked until late credit reaches the same owner",
  async (channel) => {
    const buyer = "fixture-wechat";
    expect(
      await request(
        "/api" + course + "/lessons/prompt-basics.what-is-a-prompt",
        buyer,
      ),
    ).toMatchObject({ status: 200, data: { state: "ready" } });
    await reader(buyer, false);
    const { orderNo } = await order(buyer);
    const tx = await statement(orderNo, 1990, "canceled", channel);
    const path = checkPaymentPath(orderNo);
    expect(await request(path, buyer, { action: "cancel" })).toMatchObject({
      status: 200,
      data: { status: "canceled" },
    });
    expect(await request(path, buyer, { action: "check" })).toMatchObject({
      status: 200,
      data: { status: "canceled" },
    });
    expect(
      await request("/api/orders/" + orderNo + "/confirm-payment", buyer, {}),
    ).toMatchObject({ status: 200, data: { status: "canceled" } });
    await reader(buyer, false);
    expect(await provider(orderNo)).toMatchObject([
      { transaction_no: tx, status: "canceled" },
    ]);
    expect(await request("/api/orders/" + orderNo, buyer)).toMatchObject({
      status: 200,
      data: { status: "canceled", returnPath: lesson },
    });
    const canceled = await fact(orderNo);
    await store.pg.query(
      "UPDATE " +
        statementTable[channel] +
        " SET status='succeeded' WHERE transaction_no=$1",
      [tx],
    );
    await restart();
    expect(await runPaymentChecks(worker)).toBe(1);
    expect(await request(path, buyer, { action: "check" })).toMatchObject({
      status: 200,
      data: { status: "paid", returnPath: lesson },
    });
    const lateSuccess = await fact(orderNo);
    expect(lateSuccess).toMatchObject({
      local: {
        status: "paid",
        channel,
        sourceActive: true,
        effectiveAccess: true,
      },
      differences: [
        { kind: "late_success", state: "resolved", transactionNo: tx },
      ],
    });
    expect(
      await request(path, "fixture-mismatch", { action: "check" }),
    ).toMatchObject({ status: 404 });
    await reader("fixture-mismatch", false);
    await reader(buyer, true);
    evidence.set(channel + "LateSuccess", {
      canceled,
      lateSuccess,
      providerReceipts: await provider(orderNo),
    });
  },
);

it.each(testChannels)(
  "AC-PAY-02-MISMATCH-%s leaves a amount mismatch uncredited until refund evidence",
  async (channel) => {
    const buyer = "fixture-mismatch";
    const pending = await order(buyer);
    const { orderNo } = pending;
    const tx = await statement(orderNo, 1800, "succeeded", channel);
    if (channel === "alipay_mock") {
      expect(
        await request("/api/orders/" + orderNo + "/confirm-payment", buyer, {}),
      ).toMatchObject({ status: 409, error: { code: "PAYMENT_MISMATCH" } });
    }
    expect(await request("/api/orders/" + orderNo, buyer)).toMatchObject({
      status: 200,
      data: { status: "pending_payment", returnPath: lesson },
    });
    expect(await runPaymentChecks(worker)).toBe(1);
    expect(
      await request(checkPaymentPath(orderNo), buyer, { action: "check" }),
    ).toMatchObject({ data: { status: "pending_payment" } });
    const mismatch = await fact(orderNo);
    expect(mismatch).toMatchObject({
      local: {
        status: "pending_payment",
        sourceActive: false,
        effectiveAccess: false,
      },
      differences: [
        {
          kind: "amount_mismatch",
          state: "open",
          transactionNo: tx,
          amountMinor: 1800,
        },
      ],
    });
    const baselineMinor = channel === "alipay_mock" ? 1990 : 0;
    expect(
      mismatch.channels.find((item) => item.channel === channel),
    ).toMatchObject({
      netMinor: baselineMinor + 1800,
      creditedMinor: baselineMinor,
      differenceMinor: 1800,
    });
    expect(
      await refund(channel, tx, "incorrect-amount-returned", 1800),
    ).toMatchObject({ status: 200, data: { status: "pending_payment" } });
    await restart();
    expect(
      await request(paymentOperationsPath, operator, {
        action: "reconcile",
        orderNo,
      }),
    ).toMatchObject({ status: 200, data: { status: "pending_payment" } });
    const after = await fact(orderNo);
    expect(after.differences).toMatchObject([
      { kind: "amount_mismatch", state: "resolved", refundedMinor: 1800 },
    ]);
    expect(
      after.channels.find((item) => item.channel === channel),
    ).toMatchObject({
      netMinor: baselineMinor,
      creditedMinor: baselineMinor,
      differenceMinor: 0,
    });
    await reader(buyer, false);
    evidence.set(channel + "AmountMismatch", { mismatch, after });
  },
);

it("AC-PAY-02-ROLE-FENCE keeps the durable scan and channel ledger behind fixture and role checks", async () => {
  await expect(runPaymentChecks(db)).rejects.toMatchObject({
    code: "ACCESS_DENIED",
  });
  await expect(
    runPaymentChecks(database("learn_worker_runtime", "real")),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  await expect(
    db.transaction((tx) =>
      tx.query("SELECT * FROM public.learn_test_channel_receipts"),
    ),
  ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  const realRuntime = createRuntime(
    { ...readConfig({}), mode: "real" },
    authority,
    fetch,
    async () => db,
  );
  const response = await realRuntime.api(
    new Request(origin + paymentOperationsPath),
  );
  expect(response.status).toBe(404);
});
