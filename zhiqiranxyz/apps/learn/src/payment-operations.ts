import type { CourseOrder } from "./course-sales";
export const paymentOperationsPath = "/api/manage/operations/payments";
export type TestPaymentChannel = "alipay_mock" | "wechat_mock";
export type PaymentOperations = {
  channels: {
    channel: TestPaymentChannel;
    currency: string;
    grossMinor: number;
    refundedMinor: number;
    netMinor: number;
    creditedMinor: number;
    differenceMinor: number;
  }[];
  orders: {
    orderNo: string;
    courseId: string;
    status: CourseOrder["status"];
    amountMinor: number;
    channel: TestPaymentChannel | null;
    transactionNo: string | null;
    sourceActive: boolean;
    effectiveAccess: boolean;
    receipts: {
      channel: TestPaymentChannel;
      transactionNo: string;
      status: "pending" | "canceled" | "succeeded";
      amountMinor: number;
      refundedMinor: number;
      currency: string;
    }[];
    lastCheckedAt: string | null;
    lastError: string | null;
  }[];
  differences: {
    id: string;
    orderNo: string;
    channel: TestPaymentChannel;
    transactionNo: string;
    kind: "duplicate_charge" | "amount_mismatch" | "late_success";
    state: "open" | "acknowledged" | "resolved";
    note: string | null;
    amountMinor: number;
    refundedMinor: number;
    currency: string;
  }[];
};
