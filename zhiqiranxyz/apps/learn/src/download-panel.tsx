import { useState } from "react";
import type {
  DownloadPanelData,
  PackageStatus,
  DownloadItem,
} from "@zhiqiranxyz/core/courses/downloads";
export function DownloadPanel({
  data,
  surface,
}: {
  data: DownloadPanelData;
  surface: "learner" | "teacher";
}) {
  const [job, setJob] = useState<PackageStatus | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [hidden, setHidden] = useState(false),
    [excluded, setExcluded] = useState<string[]>([]);
  const selected = data.items.filter(
    (item) => !excluded.includes(item.bindingId),
  );
  const base = "/api/" + surface + "/packages";
  const href = (item: DownloadItem) =>
    "/api/" +
    surface +
    "/assets/" +
    encodeURIComponent(item.assetId) +
    "/download?bindingId=" +
    encodeURIComponent(item.bindingId) +
    "&context=" +
    encodeURIComponent(JSON.stringify(data.context));
  async function act(action: "create" | "refresh" | "cancel") {
    if (action === "create" && (!selected.length || selected.length > 16))
      return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(base + (action === "create" ? "" : "/" + job!.id), {
        method:
          action === "create" ? "POST" : action === "cancel" ? "DELETE" : "GET",
        cache: "no-store",
        headers:
          action === "refresh"
            ? {}
            : {
                "Content-Type": "application/json",
                "X-CSRF-Token": data.csrfToken,
              },
        ...(action === "create"
          ? {
              body: JSON.stringify({
                requestId: crypto.randomUUID(),
                inputs: selected.map(({ assetId, bindingId }) => ({
                  assetId,
                  bindingId,
                })),
                context: data.context,
                delegateSeconds: 600,
              }),
            }
          : {}),
      });
      if (!r.ok) {
        if ([401, 403].includes(r.status)) setHidden(true);
        setJob(null);
        throw Error("无法确认当前文件许可，请刷新页面后重试。");
      }
      const result = (await r.json()).data;
      setJob({ ...result, canDownload: result.canDownload === true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作未完成");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="资料下载">
      <h2>{surface === "teacher" ? "教师备课资料" : "当前获准材料"}</h2>
      <p>每次下载均重新检查当前许可；ZIP只组合本清单中仍获准的原件。</p>
      {error && <p role="alert">{error}</p>}
      {!hidden && (
        <>
          <ul>
            {data.items.map((item) => (
              <li key={item.bindingId}>
                <label>
                  <input
                    type="checkbox"
                    checked={!excluded.includes(item.bindingId)}
                    onChange={(event) =>
                      setExcluded((ids) =>
                        event.target.checked
                          ? ids.filter((id) => id !== item.bindingId)
                          : [...ids, item.bindingId],
                      )
                    }
                  />
                  选择 {item.title}
                </label>{" "}
                <a href={href(item)}>{item.title}：下载原文件</a>
              </li>
            ))}
          </ul>
          <p>
            已选择 {selected.length} 份，每个 ZIP
            最多16份；资料较多时分别选取并创建多个包。
          </p>
          {!!data.items.length && (
            <button
              disabled={busy || !selected.length || selected.length > 16}
              onClick={() => void act("create")}
            >
              创建 ZIP 作业
            </button>
          )}
        </>
      )}
      {job && (
        <div>
          <p role="status">
            ZIP {job.id}：{job.state}
          </p>
          <button disabled={busy} onClick={() => void act("refresh")}>
            刷新 ZIP 状态
          </button>
          {!["failed", "canceled"].includes(job.state) && (
            <button disabled={busy} onClick={() => void act("cancel")}>
              取消 ZIP
            </button>
          )}
          {job.canDownload && (
            <a href={base + "/" + job.id + "/download"}>下载 ZIP</a>
          )}
        </div>
      )}
    </section>
  );
}
