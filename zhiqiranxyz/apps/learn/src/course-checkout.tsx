import { useState } from "react";
import {
  formatCoursePrice,
  orderPath,
  ordersPath,
  type Checkout,
} from "./course-sales";

export function CourseCheckout({
  courseId,
  lessonId,
  checkout,
  csrfToken,
}: {
  courseId: string;
  lessonId?: string;
  checkout: Extract<Checkout, { state: "available" | "off_sale" }>;
  csrfToken: string;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function submit() {
    if (busy || checkout.state !== "available") return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/checkout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({ lessonId, quote: checkout.quote }),
        },
      );
      const data = (await response.json()).data;
      if (data?.state === "ordered") {
        location.assign(orderPath(data.order.orderNo));
      } else if (data?.state === "entitled") {
        location.assign(data.returnPath);
      } else {
        setNotice(
          data?.state === "off_sale"
            ? "课程已下架。"
            : data?.state === "quote_changed"
              ? "课程价格或解锁范围已更新，请刷新核对后再下单。"
              : "订单暂未确认，请刷新或查看本人订单。",
        );
      }
    } catch {
      setNotice("订单暂未确认，请刷新或查看本人订单。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>开通{checkout.title}</h1>
      <p>本地测试购课。测试权益无固定到期日。</p>
      {checkout.state === "off_sale" ? (
        <p role="status">该课程当前未上架销售。</p>
      ) : (
        <section>
          <h2>课程售价</h2>
          <p>
            {formatCoursePrice(checkout.amountMinor, checkout.currency)}{" "}
            {checkout.currency}
          </p>
          <h2>开通后可学习的付费课节</h2>
          <ul>
            {checkout.protectedLessons.map((lesson) => (
              <li key={lesson.id}>{lesson.title}</li>
            ))}
          </ul>
          <button type="button" disabled={busy} onClick={() => void submit()}>
            模拟支付宝（测试）
          </button>
        </section>
      )}
      {notice && <p role="status">{notice}</p>}
      <nav aria-label="购课导航">
        <p>
          <a href={checkout.returnPath}>返回学习</a>
        </p>
        <p>
          <a href={ordersPath}>本人课程订单</a>
        </p>
      </nav>
    </main>
  );
}
