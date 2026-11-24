import { useState } from "react";
import { orderStatusTitle } from "./course-sales";
import {
  paymentOperationsPath,
  type PaymentOperations,
} from "./payment-operations";

const channels = { alipay_mock: "支付宝测试", wechat_mock: "微信支付测试" };
const kinds = {
  amount_mismatch: "金额或币种不符",
  duplicate_charge: "重复扣款",
  late_success: "取消后到账",
};
const states = {
  open: "待处理",
  acknowledged: "已登记跟进",
  resolved: "已解决",
};
const receiptStates = {
  pending: "待确认",
  canceled: "已取消",
  succeeded: "已到账",
};

export function PaymentOperationsPanel({ csrfToken }: { csrfToken: string }) {
  const [report, setReport] = useState<PaymentOperations>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh(command?: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      if (command) {
        const response = await fetch(paymentOperationsPath, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify(command),
        });
        if (!response.ok) {
          const body = await response.json();
          setError(
            "操作未确认，请核对回执或权限。请求标识 " + (body.requestId ?? ""),
          );
        }
      }
      const response = await fetch(paymentOperationsPath, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      setReport((await response.json()).data);
    } catch {
      setReport(undefined);
      setError("暂无法读取支付对账。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>支付对账（测试）</h2>
      <button disabled={busy} onClick={() => void refresh()}>
        读取支付对账
      </button>
      {error && <p role="alert">{error}</p>}
      {report && (
        <>
          <h3>渠道账单（最小货币单位）</h3>
          {report.channels.length ? (
            <table>
              <thead>
                <tr>
                  <th>渠道</th>
                  <th>币种</th>
                  <th>实收</th>
                  <th>已退</th>
                  <th>净收</th>
                  <th>入账净额</th>
                  <th>差额</th>
                </tr>
              </thead>
              <tbody>
                {report.channels.map((r) => (
                  <tr key={r.channel + r.currency}>
                    <td>{channels[r.channel]}</td>
                    <td>{r.currency}</td>
                    <td>{r.grossMinor}</td>
                    <td>{r.refundedMinor}</td>
                    <td>{r.netMinor}</td>
                    <td>{r.creditedMinor}</td>
                    <td>{r.differenceMinor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>暂无已到账流水。</p>
          )}
          <h3>订单与授权</h3>
          {report.orders.map((o) => (
            <article key={o.orderNo}>
              <p>
                {o.courseId} · {o.orderNo} · {orderStatusTitle[o.status]}
              </p>
              <p>
                订单授权{o.sourceActive ? "有效" : "未生效或已撤销"} ·{" "}
                {o.effectiveAccess ? "可学" : "当前不可学"}
              </p>
              {o.channel && (
                <p>
                  已入账流水 {channels[o.channel]} · {o.transactionNo}
                </p>
              )}
              {!!o.receipts.length && (
                <ul>
                  {o.receipts.map((receipt) => (
                    <li key={receipt.channel + receipt.transactionNo}>
                      {channels[receipt.channel]} ·{" "}
                      {receiptStates[receipt.status]} · {receipt.transactionNo}{" "}
                      · {receipt.amountMinor} {receipt.currency} · 已退{" "}
                      {receipt.refundedMinor}
                    </li>
                  ))}
                </ul>
              )}
              {o.lastError && <p>上次查单事务错误 {o.lastError}</p>}
              <button
                disabled={busy}
                onClick={() =>
                  void refresh({ action: "reconcile", orderNo: o.orderNo })
                }
              >
                查单并对账
              </button>
            </article>
          ))}
          <h3>差异</h3>
          {!report.differences.length && <p>暂无差异。</p>}
          {report.differences.map((d) => (
            <article key={d.id}>
              <p>
                {kinds[d.kind]} · {states[d.state]} · {channels[d.channel]} ·{" "}
                {d.transactionNo}
              </p>
              <p>
                订单 {d.orderNo} · 实收 {d.amountMinor} · 已退 {d.refundedMinor}{" "}
                · {d.currency}
              </p>
              {d.note && <p>{d.note}</p>}
              {d.state === "open" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void refresh({
                      action: "acknowledge",
                      id: d.id,
                      note: new FormData(e.currentTarget).get("note"),
                    });
                  }}
                >
                  <label>
                    处理记录 <input name="note" required maxLength={500} />
                  </label>
                  <button disabled={busy}>登记跟进</button>
                </form>
              )}
            </article>
          ))}
          <h3>登记原渠道退款回执</h3>
          <p>请先在原支付渠道办理退款，再登记已确认的退款回执。</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void refresh({
                action: "record_refund",
                channel: f.get("channel"),
                transactionNo: f.get("transactionNo"),
                refundNo: f.get("refundNo"),
                currency: f.get("currency"),
                amountMinor: Number(f.get("amountMinor")),
              });
            }}
          >
            <p>
            <label htmlFor="payment-refund-channel">渠道</label>{" "}
            <select id="payment-refund-channel" name="channel">
              <option value="alipay_mock">支付宝测试</option>
              <option value="wechat_mock">微信支付测试</option>
            </select>
            </p>
            <p>
              <label>
                原渠道流水 <input name="transactionNo" required />
              </label>
            </p>
            <p>
              <label>
                退款回执号 <input name="refundNo" required />
              </label>
            </p>
            <p>
              <label>
                币种{" "}
                <input
                  name="currency"
                  required
                  defaultValue="CNY"
                  pattern="[A-Z]{3}"
                />
              </label>
            </p>
            <p>
              <label>
                已退款金额（最小货币单位）{" "}
                <input
                  name="amountMinor"
                  required
                  type="number"
                  min="1"
                  step="1"
                />
              </label>
            </p>
            <button disabled={busy}>登记已退款</button>
          </form>
        </>
      )}
    </section>
  );
}
