import {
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
              {formatCoursePrice(order.amountMinor, order.currency)} · 待支付
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export function CourseOrderReceipt({ order }: { order: CourseOrder }) {
  return (
    <main>
      <h1>模拟支付宝（测试）</h1>
      <p role="status">待支付</p>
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
      <p>这是测试订单。付款确认后才开通课程权益。</p>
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
