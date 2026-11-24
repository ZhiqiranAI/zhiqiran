import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import {
  seedCourseSales,
  seedOnlineReader,
} from "../scripts/online-course-fixture";
import { createFixtureAuthority, readConfig } from "../src/server/auth.server";
import { createRuntime } from "../src/server/runtime.server";
import {
  checkedPaymentReceipt,
  type CoursePaymentChannel,
} from "../src/server/course-payment-channel.server";
import {
  createDatabase,
  type SqlConnection,
} from "../src/server/platform/database.server";
import { fixture, reset } from "./platform-fixture";

const origin = "http://127.0.0.1:3020";
const courseId = "prompt-basics";
const lessonId = courseId + ".model-demo";
const course = "/courses/" + courseId;
const lesson = course + "/lessons/" + lessonId;
const checkout = "/api" + course + "/checkout";
const sale = "/api/manage/courses/" + courseId + "/sale";
const orders = "/api/orders";
let store: Awaited<ReturnType<typeof fixture>>;
let runtime: ReturnType<typeof createRuntime>;
let authority: ReturnType<typeof createFixtureAuthority>;
let db: ReturnType<typeof createDatabase>;
let buyer: string, entitled: string, editor: string;

beforeAll(async () => {
  store = await fixture();
  await reset(store.pg);
  for (const name of [
    "048-retire-offline-teaching.sql",
    "049-online-retirement-fence.sql",
    "050-online-course-reader.sql",
    "051-course-test-orders.sql",
    "052-course-test-payments.sql",
  ])
    await store.pg.exec(
      await readFile(
        new URL("../db/initialization/" + name, import.meta.url),
        "utf8",
      ),
    );
  await store.pg.exec(
    "CREATE ROLE learn_web_runtime; CREATE ROLE learn_worker_runtime",
  );
  await store.pg.exec(
    await readFile(
      new URL("../db/initialization/permissions.sql", import.meta.url),
      "utf8",
    ),
  );
  await seedOnlineReader(store.pg);
  await seedCourseSales(store.pg);
  db = createDatabase({
    transaction: (work) =>
      store.pg.transaction(async (tx) => {
        await tx.exec("SET LOCAL ROLE learn_web_runtime");
        return work(tx as SqlConnection);
      }),
  });
  authority = createFixtureAuthority();
  runtime = createRuntime(
    readConfig({ LEARN_TEST_CHECKOUT: "1" }),
    authority,
    fetch,
    async () => db,
  );
  buyer = "zr_xyz_session=" + authority.login("fixture-other");
  entitled = "zr_xyz_session=" + authority.login("fixture-learner");
  editor = "zr_xyz_session=" + authority.login("fixture-reviewer");
}, 30000);

afterAll(async () => {
  await store?.pg.close();
});
beforeEach(async () => {
  await store.pg.exec(`DELETE FROM learn_course_payments;
    DELETE FROM learn_alipay_mock_results;
    DELETE FROM learn_course_orders;
    DELETE FROM learn_enrollments WHERE user_id='fixture-other' AND offering_id='prompt-basics.online';
    UPDATE learn_course_sales SET amount_minor=1990,listed=true,revision=1 WHERE subject_id='prompt-basics'`);
});

function call(path: string, cookie = "", init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (cookie) headers.set("cookie", cookie);
  return runtime.api(new Request(origin + path, { ...init, headers }));
}
async function response(path: string, cookie: string, init?: RequestInit) {
  const r = await call(path, cookie, init);
  expect(r.headers.get("Cache-Control")).toBe("private, no-store");
  return { status: r.status, ...(await r.json()) };
}
async function csrf(cookie: string) {
  return (await response("/api/auth/session", cookie)).data.csrfToken;
}
function post(
  cookie: string,
  token: string,
  value: Record<string, unknown>,
  path = checkout,
) {
  return response(path, cookie, {
    method: "POST",
    headers: {
      origin,
      "Content-Type": "application/json",
      "X-CSRF-Token": token,
    },
    body: JSON.stringify(value),
  });
}

it("AC-PAY-01-ORDER creates one owner-bound pending order for the original lesson, and access remains locked", async () => {
  const quote = await response(checkout + "?lessonId=" + lessonId, buyer);
  expect(quote.data.checkout).toMatchObject({
    state: "available",
    title: "提示词基础",
    amountMinor: 1990,
    currency: "CNY",
    returnPath: lesson,
    protectedLessons: [{ id: lessonId, title: "用同一组输入比较输出" }],
  });
  expect(JSON.stringify(quote)).not.toContain("PRIVATE_PAID_LESSON_FIXTURE");
  const input = { lessonId, quote: quote.data.checkout.quote };
  const token = quote.data.csrfToken;

  const results = await Promise.all([
    post(buyer, token, input),
    post(buyer, token, input),
  ]);
  expect(results.map((r) => r.status)).toEqual([201, 201]);
  const order = results[0].data.order;
  expect(order).toMatchObject({
    courseId,
    offeringId: "prompt-basics.online",
    amountMinor: 1990,
    currency: "CNY",
    status: "pending_payment",
    environment: "test",
    channel: "alipay_mock",
    returnPath: lesson,
  });
  expect(results[1].data.order.orderNo).toBe(order.orderNo);
  expect((await response(orders + "/" + order.orderNo, buyer)).data).toEqual(
    order,
  );
  expect((await response(orders, buyer)).data).toEqual([order]);
  expect((await response(orders + "/" + order.orderNo, entitled)).status).toBe(
    404,
  );
  expect((await response(orders, entitled)).data).toEqual([]);
  expect((await call(orders + "/" + order.orderNo)).status).toBe(401);
  const snapshot = await store.pg.query(
    "SELECT user_id,amount_minor,return_path FROM learn_course_orders",
  );
  expect(snapshot.rows).toEqual([
    { user_id: "fixture-other", amount_minor: 1990, return_path: lesson },
  ]);
  const current = await response("/api" + lesson, buyer);
  expect(current.data).toMatchObject({
    state: "purchase_required",
    entitled: false,
  });
  expect(current.data).not.toHaveProperty("lesson");
  expect(
    (
      await store.pg.query(
        "SELECT id FROM learn_enrollments WHERE user_id='fixture-other'",
      )
    ).rows,
  ).toEqual([]);
});

it("AC-PAY-01-QUOTE checks origin, session and input while using the DB quote for an outline order", async () => {
  const token = await csrf(buyer);
  expect((await call(checkout)).status).toBe(401);
  const {
    data: { checkout: offer },
  } = await response(checkout, buyer);
  expect((await post(buyer, "", { quote: offer.quote })).status).toBe(403);
  const forged = {
    quote: offer.quote,
    amountMinor: 1,
    currency: "USD",
    userId: "fixture-learner",
    returnPath: "https://other.invalid",
  };
  expect((await post(buyer, token, forged)).status).toBe(400);
  expect(
    (
      await post(buyer, token, {
        quote: offer.quote,
        lessonId: "prompt-basics-paid.model-demo",
      })
    ).status,
  ).toBe(404);
  const offSite = await call(checkout, buyer, {
    method: "POST",
    headers: {
      origin: "https://other.invalid",
      "Content-Type": "application/json",
      "X-CSRF-Token": token,
    },
    body: JSON.stringify({ quote: offer.quote }),
  });
  expect(offSite.status).toBe(403);
  const valid = await post(
    buyer,
    token,
    { quote: offer.quote },
    checkout + "?amountMinor=1",
  );
  expect(valid.data.order).toMatchObject({
    amountMinor: 1990,
    currency: "CNY",
    returnPath: course,
  });
  expect((await response(checkout, entitled)).data.checkout).toEqual({
    state: "entitled",
    returnPath: course,
  });
  expect(
    (
      await post(entitled, await csrf(entitled), {
        quote: offer.quote,
        lessonId,
      })
    ).data,
  ).toEqual({ state: "entitled", returnPath: lesson });
});

it("AC-PAY-01-LISTING updates sale settings with course editor scope, rejects stale prices and blocks an old quote after delisting", async () => {
  const token = await csrf(buyer);
  const editorToken = await csrf(editor);
  const config = await response(sale, editor);
  const change = {
    amountMinor: 2590,
    listed: true,
    expectedRevision: config.data.revision,
  };
  expect(config.data).toMatchObject({ amountMinor: 1990, listed: true });
  expect((await response(sale, buyer)).status).toBe(403);
  expect((await post(buyer, token, change, sale)).status).toBe(403);
  const before = (await response(checkout, buyer)).data.checkout;
  expect((await post(buyer, token, { quote: before.quote })).status).toBe(201);
  const updated = await post(editor, editorToken, change, sale);
  expect(updated.data).toEqual({
    amountMinor: 2590,
    listed: true,
    currency: "CNY",
    revision: config.data.revision + 1,
  });
  expect((await post(editor, editorToken, change, sale)).status).toBe(409);
  expect((await post(buyer, token, { quote: before.quote })).data.state).toBe(
    "quote_changed",
  );
  const after = (await response(checkout, buyer)).data.checkout;
  expect(after.amountMinor).toBe(2590);
  expect(
    (await response(orders, buyer)).data.every(
      (o: { amountMinor: number }) => o.amountMinor === 1990,
    ),
  ).toBe(true);
  const delisted = await post(
    editor,
    editorToken,
    {
      amountMinor: 2590,
      listed: false,
      expectedRevision: updated.data.revision,
    },
    sale,
  );
  expect(delisted.data.listed).toBe(false);
  expect((await response(checkout, buyer)).data.checkout.state).toBe(
    "off_sale",
  );
  const denied = await post(buyer, token, { quote: after.quote });
  expect(denied).toMatchObject({ status: 409, data: { state: "off_sale" } });
  expect((await response(orders, buyer)).data).toHaveLength(1);
});

it("AC-PAY-01-FIXTURE keeps the checkout disabled without the local flag and rejects it at the real DB boundary", async () => {
  const disabled = createRuntime(
    readConfig({}),
    authority,
    fetch,
    async () => db,
  );
  const r = await disabled.api(
    new Request(origin + checkout, { headers: { cookie: buyer } }),
  );
  expect(r.status).toBe(404);
  expect(() =>
    readConfig({ LEARN_ADAPTER_MODE: "real", LEARN_TEST_CHECKOUT: "1" }),
  ).toThrow("Test checkout requires local fixture mode");
  await store.pg
    .transaction(async (tx) => {
      await tx.exec(`SET LOCAL ROLE learn_web_runtime;
      SELECT set_config('learn.runtime_mode','real',true),set_config('learn.actor_id','fixture-other',true),
      set_config('learn.surface','learner',true);`);
      await expect(
        tx.query("SELECT public.learn_course_checkout('prompt-basics',NULL)"),
      ).rejects.toMatchObject({ code: "42501" });
    })
    .catch((error: unknown) => {
      // PGlite may reject COMMIT after the intentionally denied statement.
      expect(error).toMatchObject({ code: "25P02" });
    });
  const role = await store.pg.query(
    "SELECT has_table_privilege('learn_web_runtime','public.learn_course_orders','SELECT') AS direct",
  );
  expect(role.rows).toEqual([{ direct: false }]);
});

async function placeOrder(lesson?: string) {
  const { data } = await response(checkout, buyer);
  const placed = await post(buyer, data.csrfToken, {
    quote: data.checkout.quote,
    lessonId: lesson,
  });
  expect(placed.status).toBe(201);
  return placed.data.order;
}
const payment = (id: string) => orders + "/" + id + "/confirm-payment";
async function confirm(orderNo: string, cookie = buyer) {
  return post(cookie, await csrf(cookie), {}, payment(orderNo));
}
async function assertNoGrant(orderNo: string) {
  expect((await response(orders + "/" + orderNo, buyer)).data.status).toBe(
    "pending_payment",
  );
  expect((await response("/api" + lesson, buyer)).data.state).toBe(
    "purchase_required",
  );
  expect(
    (await store.pg.query("SELECT order_no FROM learn_course_payments")).rows,
  ).toEqual([]);
  expect(
    (
      await store.pg.query(
        "SELECT id FROM learn_enrollments WHERE user_id='fixture-other'",
      )
    ).rows,
  ).toEqual([]);
}

it("AC-PAY-01-SETTLED accepts one durable simulated receipt, opens only the buyer's course and replays an already paid order", async () => {
  const order = await placeOrder(lessonId);
  expect((await confirm(order.orderNo, entitled)).status).toBe(404);
  expect(
    (await call(payment(order.orderNo), "", { method: "POST" })).status,
  ).toBe(401);
  expect(
    (
      await post(
        buyer,
        await csrf(buyer),
        { status: "paid" },
        payment(order.orderNo),
      )
    ).status,
  ).toBe(400);
  expect(
    (await call("/internal/test-payments/alipay", buyer, { method: "POST" }))
      .status,
  ).toBe(404);
  await assertNoGrant(order.orderNo);
  const results = await Promise.all([
    confirm(order.orderNo),
    confirm(order.orderNo),
  ]);
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  expect(results[0].data).toEqual({ ...order, status: "paid" });
  expect(results[1].data).toEqual(results[0].data);
  expect((await confirm(order.orderNo)).data).toEqual(results[0].data);
  expect((await response(orders + "/" + order.orderNo, buyer)).data).toEqual(
    results[0].data,
  );
  expect((await response(orders + "/" + order.orderNo, entitled)).status).toBe(
    404,
  );
  const rows = (
    await store.pg
      .query(`SELECT p.order_no,p.transaction_no,p.amount_minor,p.currency,p.environment,p.merchant_id,
    r.status AS channel_status,e.user_id,e.offering_id,e.active
    FROM learn_course_payments p JOIN learn_alipay_mock_results r USING(order_no,transaction_no)
    JOIN learn_enrollments e ON e.id=p.enrollment_id`)
  ).rows;
  expect(rows).toEqual([
    {
      order_no: order.orderNo,
      transaction_no: expect.stringMatching(/^sim_/),
      amount_minor: 1990,
      currency: "CNY",
      environment: "test",
      merchant_id: "learn-fixture-alipay",
      channel_status: "succeeded",
      user_id: "fixture-other",
      offering_id: "prompt-basics.online",
      active: true,
    },
  ]);
  expect((await response("/api" + course, buyer)).data.entitled).toBe(true);
  expect(
    (
      await response(
        "/api/courses/prompt-basics-paid/lessons/prompt-basics-paid.model-demo",
        buyer,
      )
    ).data.state,
  ).toBe("purchase_required");
  expect(
    (
      await store.pg.query(
        "SELECT id FROM learn_enrollments WHERE user_id='fixture-other'",
      )
    ).rows,
  ).toHaveLength(1);
});

it("AC-PAY-02-UNCONFIRMED keeps an unconfirmed or mismatched durable channel result pending without granting access", async () => {
  const pending = await placeOrder(lessonId);
  const mismatched = await placeOrder();
  await store.pg.query(
    `INSERT INTO learn_alipay_mock_results(order_no,amount_minor,currency,status)
    VALUES ($1,1990,'CNY','pending'),($2,1,'CNY','succeeded')`,
    [pending.orderNo, mismatched.orderNo],
  );
  expect(await confirm(pending.orderNo)).toMatchObject({
    status: 202,
    data: { status: "pending_payment" },
  });
  await assertNoGrant(pending.orderNo);
  expect(await confirm(mismatched.orderNo)).toMatchObject({
    status: 409,
    error: { code: "PAYMENT_MISMATCH" },
  });
  await assertNoGrant(mismatched.orderNo);
  expect(
    (await store.pg.query("SELECT order_no FROM learn_alipay_mock_results"))
      .rows,
  ).toHaveLength(2);
});

it("AC-PAY-02-ATOMIC rolls back the payment and grant together and reuses the previously saved simulated transaction", async () => {
  const order = await placeOrder(lessonId);
  await store.pg.exec(`
    CREATE FUNCTION public.test_reject_course_payment() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'rollback fixture' USING ERRCODE='23514'; END $$;
    CREATE TRIGGER test_reject_course_payment BEFORE INSERT ON public.learn_course_payments
    FOR EACH ROW EXECUTE FUNCTION public.test_reject_course_payment();
  `);
  try {
    expect((await confirm(order.orderNo)).status).toBe(409);
    await assertNoGrant(order.orderNo);
  } finally {
    await store.pg.exec(
      "DROP TRIGGER test_reject_course_payment ON learn_course_payments; DROP FUNCTION public.test_reject_course_payment()",
    );
  }
  const {
    rows: [initial],
  } = await store.pg.query(
    "SELECT transaction_no FROM learn_alipay_mock_results",
  );
  expect(initial).toBeDefined();
  expect((await confirm(order.orderNo)).data.status).toBe("paid");
  expect(
    (await store.pg.query("SELECT transaction_no FROM learn_course_payments"))
      .rows,
  ).toEqual([initial]);
});

it("AC-PAY-01-RENEWAL preserves the original enrollment ID and previous grant attributes when buying after expiry", async () => {
  const order = await placeOrder();
  await store.pg
    .exec(`INSERT INTO learn_enrollments(id,user_id,subject_id,offering_id,mode,valid_from,valid_until)
    VALUES('earlier-enrollment','fixture-other','prompt-basics','prompt-basics.online','self_paced_online','2020-01-01','2020-02-01')`);
  expect((await confirm(order.orderNo)).data.status).toBe("paid");
  const { rows } = await store.pg.query(
    `SELECT enrollment_id,prior_enrollment FROM learn_course_payments`,
  );
  expect(rows[0]).toMatchObject({
    enrollment_id: "earlier-enrollment",
    prior_enrollment: { active: true, validUntil: "2020-02-01T00:00:00+00:00" },
  });
  expect(
    (
      await store.pg.query(
        "SELECT id FROM learn_enrollments WHERE user_id='fixture-other' AND active",
      )
    ).rows,
  ).toEqual([{ id: "earlier-enrollment" }]);
});

it("AC-PAY-02-PRODUCTION-FENCE rejects simulated receipts in both formal adapter contracts and in the real database runtime", async () => {
  const order = await placeOrder();
  const mockReceipt = {
    merchantOrderNo: order.orderNo,
    transactionNo: "sim_fixture_tx",
    merchantId: "fixture",
    amountMinor: 1990,
    currency: "CNY",
    status: "succeeded",
    simulated: true,
  };
  for (const channel of ["alipay", "wechat_pay"] as const) {
    const adapter: CoursePaymentChannel = {
      channel,
      environment: "production",
      merchantId: "fixture",
      confirm: async () => mockReceipt,
    };
    expect(checkedPaymentReceipt(mockReceipt, order, adapter)).toBeUndefined();
    expect(
      checkedPaymentReceipt(
        { ...mockReceipt, simulated: false },
        order,
        adapter,
      ),
    ).toBeUndefined();
  }
  const disabled = createRuntime(
    readConfig({}),
    authority,
    fetch,
    async () => db,
  );
  const unavailable = await disabled.api(
    new Request(origin + payment(order.orderNo), {
      method: "POST",
      headers: { cookie: buyer },
    }),
  );
  expect(unavailable.status).toBe(404);
  for (const [sql, params] of [
    ["SELECT public.learn_simulate_alipay_payment($1)", [order.orderNo]],
    [
      "SELECT public.learn_settle_test_course_order($1,$2)",
      [order.orderNo, JSON.stringify(mockReceipt)],
    ],
  ] as const) {
    await expect(
      store.pg.transaction(async (tx) => {
        await tx.exec(`SET LOCAL ROLE learn_web_runtime;
        SELECT set_config('learn.runtime_mode','real',true),set_config('learn.actor_id','fixture-other',true),
          set_config('learn.surface','learner',true);`);
        return tx.query(sql, [...params]);
      }),
    ).rejects.toMatchObject({ code: "42501" });
  }
  await assertNoGrant(order.orderNo);
});
