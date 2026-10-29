import { useState } from "react";
import type {
  FileReviewIndex,
  FileReviewAction,
} from "@zhiqiranxyz/core/courses/file-review";
export function FileReviewManager({
  data,
}: {
  data: FileReviewIndex & { csrfToken: string };
}) {
  const [current, setCurrent] = useState(data),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    [loaded, setLoaded] = useState<number[]>([]),
    [attested, setAttested] = useState(false),
    [note, setNote] = useState("");
  const url = "/api/manage/courses/" + data.subjectId + "/file-reviews";
  async function send(action: FileReviewAction) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": current.csrfToken,
        },
        body: JSON.stringify(action),
      });
      if (!r.ok)
        throw new Error(
          r.status === 422
            ? "转换受阻，不能审阅或批准；未提供原件替代。"
            : "操作未完成，请刷新核对当前文件、条件和职责。",
        );
      const result = await r.json();
      const fresh = await fetch(url, { cache: "no-store" });
      if (!fresh.ok) throw new Error("无法确认当前管理权限。");
      setCurrent((await fresh.json()).data);
      setSelected(action.action === "prepare" ? result.data.reviewId : null);
      setLoaded([]);
      setAttested(false);
      setNote("");
    } catch (e) {
      setCurrent({ ...current, bindings: [], reviews: [] });
      setSelected(null);
      setLoaded([]);
      setError(e instanceof Error ? e.message : "请求未完成，请刷新确认。");
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setBusy(true);
    setError("");
    setSelected(null);
    setLoaded([]);
    setAttested(false);
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw Error("无法确认当前管理权限。");
      setCurrent((await r.json()).data);
    } catch {
      setCurrent({ ...current, bindings: [], reviews: [] });
      setError("无法刷新审阅状态，请重新确认权限。");
    } finally {
      setBusy(false);
    }
  }
  const review = current.reviews.find((r) => r.id === selected);
  return (
    <main>
      <h1>当前文件审批</h1>
      <h2>{current.subjectTitle}</h2>
      <p>
        先检查本次转换的全部页面，再确认当前文件、用途、受众、交付方式和条件。管理审阅不会先开放原件下载。
      </p>
      <a href="/manage/courses">返回课程管理</a>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        <legend>当前使用条件</legend>
        {current.bindings.map((b) => (
          <section key={b.id}>
            <h3>{b.assetId}</h3>
            <p>
              受众 {b.audience} · 用途 {b.purpose} · 交付方式 {b.deliveryMethod}
            </p>
            <p>文件 SHA256 {b.fileSha256}</p>
            <p>条件摘要 {b.conditionDigest}</p>
            <button
              disabled={!b.canReview}
              onClick={() =>
                void send({
                  action: "prepare",
                  requestId: crypto.randomUUID(),
                  bindingId: b.id,
                  expectedFingerprint: b.fingerprint,
                  deliveryMethod: "original_file",
                })
              }
            >
              转换并审阅 {b.assetId}
            </button>
            {!b.canReview && <p>此类型或当前使用条件不支持本次文档审阅。</p>}
          </section>
        ))}
        <button onClick={() => void refresh()}>刷新审阅状态</button>
        <p>等待转换时原件仍不开放；转换失败须重新准备。</p>
        <h3>审阅记录</h3>
        {current.reviews.map((r) => (
          <div key={r.id}>
            <p>
              {r.assetId} · {r.audience} · {r.purpose} · {r.deliveryMethod} ·{" "}
              {r.state}
            </p>
            <p>
              创建 {r.createdAt}
              {r.decidedBy
                ? " · 审核人 " + r.decidedBy + " · 审核时间 " + r.decidedAt
                : ""}
              {r.note ? " · 说明 " + r.note : ""}
            </p>
            {["rendered", "approved"].includes(r.state) && (
              <button
                onClick={() => {
                  setSelected(r.id);
                  setLoaded([]);
                  setAttested(false);
                  setNote("");
                }}
              >
                查看本次页面 {r.assetId}
              </button>
            )}
          </div>
        ))}
        {review && ["rendered", "approved"].includes(review.state) && (
          <section key={review.id}>
            <h3>本次受控页面</h3>
            <p>
              文件 {review.fileSha256} · 条件 {review.conditionDigest} ·{" "}
              {review.audience} / {review.purpose} / {review.deliveryMethod}
            </p>
            {Array.from({ length: review.pageCount }, (_, i) => (
              <img
                key={review.id + ":" + i}
                src={url + "/" + review.id + "/pages/" + (i + 1)}
                alt={"审阅第 " + (i + 1) + " 页"}
                onLoad={() =>
                  setLoaded((prev) => [...new Set([...prev, i + 1])])
                }
                onError={() => {
                  setError("预览已失效或加载失败，请重新核验。");
                  setSelected(null);
                }}
                style={{ display: "block", maxWidth: "100%" }}
              />
            ))}
            <label>
              <input
                type="checkbox"
                checked={attested}
                onChange={(e) => setAttested(e.target.checked)}
              />
              确认已检查全部页面和本次使用条件
            </label>
            <label>
              审核说明
              <textarea
                maxLength={1000}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {(["approve", "reject", "revoke"] as const).map((action) => (
              <button
                key={action}
                disabled={
                  !note.trim() ||
                  (action === "approve" &&
                    (!attested ||
                      loaded.length !== review.pageCount ||
                      review.state !== "rendered"))
                }
                onClick={() =>
                  void send({
                    action,
                    requestId: crypto.randomUUID(),
                    reviewId: review.id,
                    fingerprint: review.fingerprint,
                    previewDigest: review.previewDigest!,
                    approvalNonce: review.approvalNonce,
                    attested,
                    note,
                  })
                }
              >
                {action === "approve"
                  ? "批准本次原件用途"
                  : action === "reject"
                    ? "拒绝本次用途"
                    : "撤销本次用途"}
              </button>
            ))}
          </section>
        )}
      </fieldset>
    </main>
  );
}
