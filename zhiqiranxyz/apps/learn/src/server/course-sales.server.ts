import type { Checkout, CourseOrder, SaleSettings } from "../course-sales";
import { orderNumberPattern } from "../course-sales";
import { onlineCourseIdPattern } from "../online-course";
import { AuthError, type Principal } from "./auth.server";
import {
  checkedPaymentReceipt,
  type CoursePaymentChannel,
} from "./course-payment-channel.server";
import {
  DataError,
  type LearnDatabase,
  type Surface,
} from "./platform/database.server";

function fields(input: unknown, allowed: string[]) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !allowed.includes(key))
  )
    throw new AuthError("INVALID_ORDER_INPUT", 400);
  return input as Record<string, unknown>;
}

export async function retryOrderWrite<T>(
  write: () => Promise<T>,
  conflict = false,
) {
  try {
    return await write();
  } catch (error) {
    // Retry only a definitely rolled-back write. The order/receipt keys stay stable.
    if (
      !(error instanceof DataError) ||
      (!["40001", "40P01"].includes(error.sqlState ?? "") &&
        !(conflict && error.sqlState === "23505"))
    )
      throw error;
    return write();
  }
}

export function createCourseSales(database: () => Promise<LearnDatabase>) {
  async function call<T>(
    principal: Principal,
    surface: Surface,
    query: string,
    parameters: unknown[],
  ) {
    return (await database()).withIdentity(
      principal,
      surface,
      async (db) =>
        (await db.query<{ data: T }>(query, parameters)).rows[0].data,
    );
  }
  async function mine(
    principal: Principal,
    orderNo: string,
  ): Promise<CourseOrder>;
  async function mine(
    principal: Principal,
    orderNo?: undefined,
  ): Promise<CourseOrder[]>;
  async function mine(
    principal: Principal,
    orderNo?: string,
  ): Promise<CourseOrder | CourseOrder[]> {
    if (orderNo !== undefined && !orderNumberPattern.test(orderNo))
      throw new AuthError("ORDER_NOT_FOUND", 404);
    const data = await call<CourseOrder | CourseOrder[] | null>(
      principal,
      "learner",
      "SELECT public.learn_my_course_orders($1::uuid) data",
      [orderNo ?? null],
    );
    if (!data) throw new AuthError("ORDER_NOT_FOUND", 404);
    return data;
  }

  return {
    checkout(principal: Principal, courseId: string, lessonId: string | null) {
      return call<Checkout>(
        principal,
        "learner",
        "SELECT public.learn_course_checkout($1,$2) data",
        [courseId, lessonId],
      );
    },
    async create(principal: Principal, courseId: string, input: unknown) {
      const { lessonId, quote } = fields(input, ["lessonId", "quote"]);
      if (
        typeof quote !== "string" ||
        !/^[a-f0-9]{64}$/.test(quote) ||
        (lessonId !== undefined &&
          (typeof lessonId !== "string" ||
            !onlineCourseIdPattern.test(lessonId)))
      )
        throw new AuthError("INVALID_ORDER_INPUT", 400);
      const submit = () =>
        call<
          | Checkout
          | { state: "ordered"; order: CourseOrder }
          | { state: "quote_changed" }
        >(
          principal,
          "learner",
          "SELECT public.learn_create_course_order($1,$2,$3) data",
          [courseId, lessonId ?? null, quote],
        );
      return retryOrderWrite(submit);
    },
    mine,
    async confirm(
      principal: Principal,
      orderNo: string,
      channel: CoursePaymentChannel,
    ) {
      const order = await mine(principal, orderNo);
      if (
        order.channel !== channel.channel ||
        order.environment !== channel.environment
      )
        throw new AuthError("ORDER_NOT_FOUND", 404);
      if (order.status !== "pending_payment") return order;
      const raw = await retryOrderWrite(() => channel.confirm(order));
      const receipt = checkedPaymentReceipt(raw, order, channel);
      if (!receipt) throw new AuthError("PAYMENT_MISMATCH", 409);
      if (receipt.status === "pending") return mine(principal, orderNo);
      const paid = await retryOrderWrite(
        () =>
          call<CourseOrder | null>(
            principal,
            "learner",
            "SELECT public.learn_settle_test_course_order($1::uuid,$2::jsonb) data",
            [orderNo, JSON.stringify(receipt)],
          ),
        true,
      );
      if (!paid) throw new AuthError("ORDER_NOT_FOUND", 404);
      return paid;
    },
    async checkPayment(principal: Principal, orderNo: string, input: unknown) {
      const { action } = fields(input, ["action"]);
      if (action !== "check" && action !== "cancel")
        throw new AuthError("INVALID_ORDER_INPUT", 400);
      const order = await retryOrderWrite(
        () =>
          call<CourseOrder | null>(
            principal,
            "learner",
            "SELECT public.learn_my_test_payment_check($1::uuid,$2) data",
            [orderNo, action === "cancel"],
          ),
        true,
      );
      if (!order) throw new AuthError("ORDER_NOT_FOUND", 404);
      return order;
    },
    sale(principal: Principal, courseId: string) {
      return call<SaleSettings>(
        principal,
        "management",
        "SELECT public.learn_manage_course_sale($1,NULL,NULL,NULL) data",
        [courseId],
      );
    },
    configure(principal: Principal, courseId: string, input: unknown) {
      const { expectedRevision, amountMinor, listed } = fields(input, [
        "expectedRevision",
        "amountMinor",
        "listed",
      ]);
      if (
        typeof expectedRevision !== "number" ||
        !Number.isInteger(expectedRevision) ||
        expectedRevision < 0 ||
        expectedRevision >= 2147483647 ||
        typeof amountMinor !== "number" ||
        !Number.isInteger(amountMinor) ||
        amountMinor <= 0 ||
        amountMinor > 2147483647 ||
        typeof listed !== "boolean"
      )
        throw new AuthError("INVALID_SALE", 400);
      return call<SaleSettings>(
        principal,
        "management",
        "SELECT public.learn_manage_course_sale($1,$2,$3,$4) data",
        [courseId, expectedRevision, amountMinor, listed],
      );
    },
  };
}
