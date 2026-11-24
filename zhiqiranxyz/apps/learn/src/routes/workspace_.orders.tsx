import { useCallback } from "react";
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { CourseAccessBoundary } from "../course-access-boundary";
import { CourseOrderList } from "../course-order-pages";
import { ordersPath } from "../course-sales";
import { getOrders } from "../course-sales-loaders";
import { onlineCourseHeaders } from "../online-course-loader";

export const Route = createFileRoute("/workspace_/orders")({
  headers: onlineCourseHeaders,
  loader: async () => {
    const value = await getOrders({ data: {} });
    if (value.error === "AUTH_REQUIRED")
      throw redirect({
        href: "/auth/login?returnTo=" + encodeURIComponent(ordersPath),
      });
    if (value.error === "NOT_FOUND") throw notFound();
    if (!Array.isArray(value.data)) throw new Error("暂无法读取订单");
    return value.data;
  },
  component: Orders,
});
function Orders() {
  const router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck}>
      <CourseOrderList orders={Route.useLoaderData()} />
    </CourseAccessBoundary>
  );
}
