import { useState } from "react";
import type { SaleSettings } from "./course-sales";

export function CourseSalePanel({
  courseId,
  csrfToken,
}: {
  courseId: string;
  csrfToken: string;
}) {
  const endpoint =
    "/api/manage/courses/" + encodeURIComponent(courseId) + "/sale";
  const [sale, setSale] = useState<SaleSettings | null>(null);
  const [amount, setAmount] = useState("");
  const [listed, setListed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function loadOrSave(save: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        endpoint,
        save && sale
          ? {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": csrfToken,
              },
              body: JSON.stringify({
                amountMinor: Number(amount),
                listed,
                expectedRevision: sale.revision,
              }),
            }
          : { cache: "no-store" },
      );
      if (!response.ok) {
        setMessage(
          response.status === 409
            ? "销售配置已变化或课程不可上架，请重新读取。"
            : "无法操作该课程的销售配置。",
        );
        return;
      }
      const { data }: { data: SaleSettings } = await response.json();
      setSale(data);
      setAmount(data.amountMinor === null ? "" : String(data.amountMinor));
      setListed(data.listed);
      if (save)
        setMessage(data.listed ? "已上架测试销售。" : "已下架测试销售。");
    } catch {
      setMessage("销售配置暂不可用。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="课程销售设置">
      <h2>课程销售设置</h2>
      <button
        type="button"
        disabled={busy}
        onClick={() => void loadOrSave(false)}
      >
        读取销售配置
      </button>
      {sale && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void loadOrSave(true);
          }}
        >
          <p>
            <label>
              售价（人民币分）{" "}
              <input
                type="number"
                min="1"
                max="2147483647"
                step="1"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
          </p>
          <p>
            <label>
              <input
                type="checkbox"
                checked={listed}
                onChange={(event) => setListed(event.target.checked)}
              />{" "}
              上架测试销售
            </label>
          </p>
          <button type="submit" disabled={busy}>
            保存销售配置
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
