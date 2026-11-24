import { useCallback } from "react";
import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { CourseAccessBoundary } from "../course-access-boundary";
import { CourseOrderReceipt } from "../course-order-pages";
import { orderNumberPattern, orderPath } from "../course-sales";
import { getOrders } from "../course-sales-loaders";
import { onlineCourseHeaders } from "../online-course-loader";

export const Route = createFileRoute("/workspace_/orders_/$orderNo")({
  headers: onlineCourseHeaders,
  loader: async ({ params }) => {
    if (!orderNumberPattern.test(params.orderNo)) throw notFound();
    const value = await getOrders({ data: params });
    if (value.error === "AUTH_REQUIRED")
      throw redirect({
        href:
          "/auth/login?returnTo=" +
          encodeURIComponent(orderPath(params.orderNo)),
      });
    if (value.error === "NOT_FOUND" || value.error === "ORDER_NOT_FOUND")
      throw notFound();
    if (!value.data || Array.isArray(value.data))
      throw new Error("暂无法读取订单");
    return value.data;
  },
  component: Receipt,
});
function Receipt() {
  const router = useRouter();
  const recheck = useCallback(() => router.invalidate(), [router]);
  return (
    <CourseAccessBoundary recheck={recheck}>
      <CourseOrderReceipt order={Route.useLoaderData()} />
    </CourseAccessBoundary>
  );
}
