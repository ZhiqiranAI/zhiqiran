import { orderNumberPattern, type CourseOrder } from "../course-sales";
import type { PaymentOperations } from "../payment-operations";
import { AuthError, type Principal } from "./auth.server";
import { retryOrderWrite } from "./course-sales.server";
import type { LearnDatabase } from "./platform/database.server";

export function runPaymentChecks(db: LearnDatabase) {
  return db.transaction(
    async (connection) =>
      (
        await connection.query<{ checked: number }>(
          "SELECT public.learn_run_test_payment_checks(20) checked",
        )
      ).rows[0].checked,
  );
}

export function startPaymentChecks(db: LearnDatabase) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runPaymentChecks(db);
    } catch {
      // SQL rollback leaves the original due row available on the next tick.
      console.error("LEARN_TEST_PAYMENT_CHECK_RETRY");
    } finally {
      running = false;
    }
  };
  void tick();
  setInterval(() => void tick(), 2000).unref();
}

function validated(input: unknown) {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const p = input as Record<string, unknown>;
    const exact = (...keys: string[]) =>
      Object.keys(p).length === keys.length &&
      keys.every((key) => Object.hasOwn(p, key));
    if (
      p.action === "reconcile" &&
      exact("action", "orderNo") &&
      typeof p.orderNo === "string" &&
      orderNumberPattern.test(p.orderNo)
    )
      return p;
    if (
      p.action === "acknowledge" &&
      exact("action", "id", "note") &&
      typeof p.id === "string" &&
      orderNumberPattern.test(p.id) &&
      typeof p.note === "string" &&
      p.note.trim().length >= 1 &&
      p.note.trim().length <= 500
    )
      return p;
    if (
      p.action === "record_refund" &&
      exact(
        "action",
        "channel",
        "transactionNo",
        "refundNo",
        "amountMinor",
        "currency",
      ) &&
      (p.channel === "alipay_mock" || p.channel === "wechat_mock") &&
      typeof p.transactionNo === "string" &&
      /^sim_[a-f0-9-]{36}$/.test(p.transactionNo) &&
      typeof p.refundNo === "string" &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(p.refundNo) &&
      typeof p.currency === "string" &&
      /^[A-Z]{3}$/.test(p.currency) &&
      typeof p.amountMinor === "number" &&
      Number.isInteger(p.amountMinor) &&
      p.amountMinor > 0 &&
      p.amountMinor <= 2147483647
    )
      return p;
  }
  throw new AuthError("INVALID_PAYMENT_OPERATION", 400);
}

export function paymentOperations(
  db: LearnDatabase,
  principal: Principal,
  input?: unknown,
) {
  const command = input === undefined ? { action: "report" } : validated(input);
  const run = () =>
    db.withIdentity(
      principal,
      "operator",
      async (connection) =>
        (
          await connection.query<{
            data: PaymentOperations | CourseOrder | null;
          }>("SELECT public.learn_payment_operations($1::jsonb) data", [
            JSON.stringify(command),
          ])
        ).rows[0].data,
    );
  return input === undefined ? run() : retryOrderWrite(run);
}
