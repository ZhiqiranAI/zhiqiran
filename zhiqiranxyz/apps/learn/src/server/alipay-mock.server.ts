import { orderNumberPattern } from "../course-sales";
import type { Principal } from "./auth.server";
import type {
  CoursePaymentChannel,
  PaymentReceipt,
} from "./course-payment-channel.server";
import type { LearnDatabase } from "./platform/database.server";

const endpoint = "http://127.0.0.1/internal/test-payments/alipay";

// Private Fetch-shaped API registered only by the fixture runtime. The call
// stays in-process and receives the already authenticated server principal.
export function createAlipayMockApi(database: () => Promise<LearnDatabase>) {
  async function dispatch(request: Request, principal: Principal) {
    if (request.method !== "POST" || request.url !== endpoint)
      return new Response(null, { status: 404 });
    const { merchantOrderNo } = await request.json();
    if (
      typeof merchantOrderNo !== "string" ||
      !orderNumberPattern.test(merchantOrderNo)
    )
      return new Response(null, { status: 400 });
    const result = await (
      await database()
    ).withIdentity(
      principal,
      "learner",
      async (db) =>
        (
          await db.query<{ data: PaymentReceipt | null }>(
            "SELECT public.learn_simulate_alipay_payment($1::uuid) data",
            [merchantOrderNo],
          )
        ).rows[0].data,
    );
    return result ? Response.json(result) : new Response(null, { status: 404 });
  }

  return (principal: Principal): CoursePaymentChannel => ({
    channel: "alipay_mock",
    environment: "test",
    merchantId: "learn-fixture-alipay",
    async confirm(order) {
      const response = await dispatch(
        new Request(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ merchantOrderNo: order.orderNo }),
        }),
        principal,
      );
      return response.ok ? response.json() : null;
    },
  });
}
