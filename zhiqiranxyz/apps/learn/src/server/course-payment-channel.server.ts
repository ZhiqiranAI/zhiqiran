export type PaymentOrder = {
  orderNo: string;
  amountMinor: number;
  currency: string;
};

// Future adapters must verify provider responses or notifications before
// returning them. Channel registration and merchant configuration stay server-side.
export type CoursePaymentChannel = {
  merchantId: string;
  confirm(order: PaymentOrder): Promise<unknown>;
} & (
  | { channel: "alipay_mock"; environment: "test" }
  | { channel: "alipay" | "wechat_pay"; environment: "production" }
);

export type PaymentReceipt = {
  merchantOrderNo: string;
  transactionNo: string;
  merchantId: string;
  amountMinor: number;
  currency: string;
  status: "pending" | "succeeded";
  simulated: boolean;
};

export function checkedPaymentReceipt(
  raw: unknown,
  order: PaymentOrder,
  channel: CoursePaymentChannel,
): PaymentReceipt | undefined {
  if (!raw || typeof raw !== "object") return;
  const receipt = raw as Partial<PaymentReceipt>;
  if (
    receipt.merchantOrderNo !== order.orderNo ||
    receipt.merchantId !== channel.merchantId ||
    receipt.amountMinor !== order.amountMinor ||
    receipt.currency !== order.currency ||
    (receipt.status !== "pending" && receipt.status !== "succeeded") ||
    receipt.simulated !== (channel.environment === "test") ||
    typeof receipt.transactionNo !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(receipt.transactionNo) ||
    receipt.transactionNo.startsWith("sim_") !==
      (channel.environment === "test")
  )
    return;
  return {
    merchantOrderNo: receipt.merchantOrderNo,
    transactionNo: receipt.transactionNo,
    merchantId: receipt.merchantId,
    amountMinor: receipt.amountMinor,
    currency: receipt.currency,
    status: receipt.status,
    simulated: receipt.simulated,
  };
}
