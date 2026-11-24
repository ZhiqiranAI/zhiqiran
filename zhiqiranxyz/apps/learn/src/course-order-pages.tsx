import { useState } from "react";
import {
  confirmPaymentPath,
  formatCoursePrice,
  orderPath,
  ordersPath,
  type CourseOrder,
} from "./course-sales";

export function CourseOrderList({ orders }: { orders: CourseOrder[] }) {
  return (
    <main>
      <h1>本人课程订单</h1>
      {orders.length === 0 ? (
        <p>暂无测试订单。</p>
      ) : (
        <ul>
          {orders.map((order) => (
            <li key={order.orderNo}>
              <a href={orderPath(order.orderNo)}>
                {order.title} · {order.orderNo}
              </a>
              {" · "}
              {formatCoursePrice(order.amountMinor, order.currency)} ·{" "}
              {order.status === "paid" ? "已支付" : "待支付"}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export function CourseOrderReceipt({ order }: { order: CourseOrder }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const paid = order.status === "paid";
  async function confirmPayment() {
    if (busy || paid) return;
    setBusy(true);
    setNotice("");
    try {
      const session = await fetch("/api/auth/session", { cache: "no-store" });
      const { data } = await session.json();
      if (!session.ok || typeof data?.csrfToken !== "string") {
        setNotice("请重新登录后查看订单。");
        return;
      }
      const result = await fetch(confirmPaymentPath(order.orderNo), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": data.csrfToken,
        },
        body: "{}",
      });
      const body = await result.json();
      if (result.ok && body.data?.status === "paid") {
        location.assign(body.data.returnPath);
      } else if (result.ok && body.data?.status === "pending_payment") {
        setNotice("模拟渠道尚未确认到账，订单仍待支付。");
      } else if (body.error?.code === "PAYMENT_MISMATCH") {
        setNotice("模拟渠道返回的支付信息与订单不符，权益未开通。");
      } else {
        setNotice("暂无法确认支付，请刷新查看订单状态。");
      }
    } catch {
      setNotice("暂无法确认支付，请刷新查看订单状态。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <h1>模拟支付宝（测试）</h1>
      <p role="status">{paid ? "已支付" : "待支付"}</p>
      <dl>
        <dt>课程</dt>
        <dd>{order.title}</dd>
        <dt>应付金额</dt>
        <dd>
          {formatCoursePrice(order.amountMinor, order.currency)}{" "}
          {order.currency}
        </dd>
        <dt>订单号</dt>
        <dd>{order.orderNo}</dd>
      </dl>
      <h2>订单解锁范围</h2>
      <ul>
        {order.protectedLessons.map((lesson) => (
          <li key={lesson.id}>{lesson.title}</li>
        ))}
      </ul>
      <p>
        {paid
          ? "测试课程权益已开通。"
          : "确认模拟付款后将开通本地测试权益，测试权益无固定到期日。"}
      </p>
      {!paid && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void confirmPayment()}
        >
          确认模拟支付
        </button>
      )}
      {notice && <p role="alert">{notice}</p>}
      <nav aria-label="订单导航">
        <p>
          <a href={order.returnPath}>返回学习</a>
        </p>
        <p>
          <a href={ordersPath}>本人课程订单</a>
        </p>
      </nav>
    </main>
  );
}
