import { courseIdSegment, onlineCoursePath } from "./online-course";

export type SaleSettings = {
  amountMinor: number | null;
  currency: "CNY";
  listed: boolean;
  revision: number;
};

type ProtectedLesson = { id: string; title: string };
export type Checkout =
  | { state: "unavailable" }
  | { state: "entitled"; returnPath: string }
  | { state: "off_sale"; returnPath: string; title: string }
  | {
      state: "available";
      returnPath: string;
      title: string;
      offeringId: string;
      amountMinor: number;
      currency: "CNY";
      protectedLessons: ProtectedLesson[];
      quote: string;
    };

export type CourseOrder = {
  orderNo: string;
  courseId: string;
  offeringId: string;
  title: string;
  amountMinor: number;
  currency: "CNY";
  channel: "alipay_mock";
  environment: "test";
  status: "pending_payment" | "paid" | "canceled" | "refunded";
  returnPath: string;
  protectedLessons: ProtectedLesson[];
  createdAt: string;
};

export const orderNumberSegment = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
export const orderNumberPattern = new RegExp(`^${orderNumberSegment}$`);
export const confirmPaymentPattern = new RegExp(
  `^/api/orders/(${orderNumberSegment})/confirm-payment$`,
);
export const confirmPaymentPath = (orderNo: string) =>
  "/api/orders/" + encodeURIComponent(orderNo) + "/confirm-payment";
export const checkPaymentPath = (orderNo: string) =>
  "/api/orders/" + encodeURIComponent(orderNo) + "/payment-status";
export const checkPaymentPattern = new RegExp(
  `^/api/orders/(${orderNumberSegment})/payment-status$`,
);
export const orderStatusTitle: Record<CourseOrder["status"], string> = {
  pending_payment: "待支付",
  paid: "已支付",
  canceled: "已取消",
  refunded: "已全额退款",
};
export const checkoutPathPattern = new RegExp(
  `^/courses/${courseIdSegment}/buy$`,
);
export const checkoutApiPattern = new RegExp(
  `^/api/courses/(${courseIdSegment})/checkout$`,
);
export const saleApiPattern = new RegExp(
  `^/api/manage/courses/(${courseIdSegment})/sale$`,
);
export const checkoutPath = (courseId: string, lessonId?: string) =>
  onlineCoursePath(courseId) +
  "/buy" +
  (lessonId ? "?lessonId=" + encodeURIComponent(lessonId) : "");
export const ordersPath = "/workspace/orders";
export const orderPath = (orderNo: string) =>
  ordersPath + "/" + encodeURIComponent(orderNo);
export const formatCoursePrice = (amountMinor: number, currency: "CNY") =>
  new Intl.NumberFormat("zh-CN", { style: "currency", currency }).format(
    amountMinor / 100,
  );
