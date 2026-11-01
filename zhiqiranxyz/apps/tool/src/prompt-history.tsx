import { useEffect, useRef, useState } from "react";
import { privateRequest } from "./prompt-library";
import type { ToolPersistence } from "./server/persistence.server";
type Detail = Awaited<ReturnType<ToolPersistence["history"]["detail"]>>;
type List = Awaited<ReturnType<ToolPersistence["history"]["list"]>>;
const query = "?expectedToolId=prompt-optimizer";
export function PromptHistory({
  id,
  csrf,
  onAccessChanged,
}: {
  id: string | null;
  csrf: string;
  onAccessChanged: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null),
    [items, setItems] = useState<List["items"]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [trash, setTrash] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    generation = useRef(0);
  const deny = () => {
    generation.current++;
    setDetail(null);
    setItems([]);
    onAccessChanged();
  };
  async function load(append = false) {
    const token = ++generation.current;
    try {
      const v = await privateRequest(
        "/api/prompt-history/runs" +
          (id ? "/" + id : "") +
          query +
          (!id
            ? "&deleted=" +
              trash +
              (append && cursor ? "&cursor=" + encodeURIComponent(cursor) : "")
            : ""),
        deny,
      );
      if (token !== generation.current) return;
      if (id) setDetail(v);
      else {
        setItems((x) => (append ? [...x, ...v.items] : v.items));
        setCursor(v.nextCursor);
      }
    } catch (e) {
      if (token === generation.current) {
        setDetail(null);
        setItems([]);
        setNotice((e as Error).message);
      }
    }
  }
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 5000);
    return () => {
      generation.current++;
      clearInterval(t);
    };
  }, [id, trash]);
  async function change(runId: string, revision: number, restore = false) {
    if (busy) return;
    setBusy(true);
    try {
      await privateRequest(
        "/api/resources/" + runId + (restore ? "/restore" : "") + query,
        deny,
        csrf,
        restore ? "POST" : "DELETE",
        { expectedRevision: revision },
      );
      if (id) window.location.assign("/prompt-optimizer/runs");
      else await load();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>{id ? "运行详情" : "本人运行历史"}</h2>
      {notice && <p role="status">{notice}</p>}
      {!id && (
        <>
          <button
            onClick={() => {
              setItems([]);
              setTrash((x) => !x);
            }}
          >
            {trash ? "查看历史" : "查看回收站"}
          </button>
          <ul>
            {items.map((r) => (
              <li key={r.id}>
                {r.operation} · {r.state} · {r.sample ? "演示样本" : "本人运行"}{" "}
                · {new Date(r.createdAt).toLocaleString()}{" "}
                {trash ? (
                  <button
                    disabled={busy}
                    onClick={() => void change(r.id, r.resourceRevision, true)}
                  >
                    恢复运行 {r.id}
                  </button>
                ) : (
                  <a href={"/prompt-optimizer/runs/" + r.id}>查看运行 {r.id}</a>
                )}
                {trash && (
                  <p>可恢复至 {new Date(r.restoreUntil!).toLocaleString()}</p>
                )}
              </li>
            ))}
          </ul>
          {!items.length && <p>暂无可读取的历史。</p>}
          {cursor && <button onClick={() => void load(true)}>加载更多</button>}
        </>
      )}
      {detail && (
        <>
          <p>
            状态 {detail.run.state} ·{" "}
            {detail.run.partial ? "部分结果" : "完整性以运行状态为准"} ·{" "}
            {detail.compatibleLegacy ? "兼容历史格式" : "工作坊运行"}
          </p>
          <p>
            尝试 {detail.accounting.attempts} 次 · 已知费用（微单位）{" "}
            {detail.accounting.costActualKnown} · 预留{" "}
            {detail.accounting.costReserved} ·{" "}
            {detail.accounting.costUnknown ? "存在待核对费用" : "费用记录已知"}{" "}
            · 成功计数 {detail.accounting.successCharged ? 1 : 0}
          </p>
          <h3>原始输入及固定条件</h3>
          <details open>
            <summary>查看本人输入</summary>
            <pre>{JSON.stringify(detail.input, null, 2)}</pre>
          </details>
          <details>
            <summary>查看固定引擎与模板条件</summary>
            <pre>{JSON.stringify(detail.versions, null, 2)}</pre>
          </details>
          {detail.run.steps.map((s) => (
            <div key={s.step}>
              <h3>
                {s.step} · {s.state}
              </h3>
              <pre>{JSON.stringify(s.output, null, 2)}</pre>
            </div>
          ))}
          {detail.comparison && (
            <details>
              <summary>查看同条件比较依据</summary>
              <pre>{JSON.stringify(detail.comparison, null, 2)}</pre>
            </details>
          )}
          <button
            onClick={() =>
              void privateRequest(
                "/api/prompt-history/runs/" + id + query,
                deny,
              )
                .then((current) =>
                  navigator.clipboard.writeText(
                    JSON.stringify(current, null, 2),
                  ),
                )
                .then(() => setNotice("已复制运行记录。"))
                .catch(() => setNotice("请手动选择正文复制。"))
            }
          >
            复制运行记录
          </button>
          <p>
            <a href={"/api/prompt-history/runs/" + id + "/export" + query}>
              导出运行JSON
            </a>{" "}
            ·{" "}
            <a
              href={
                "/prompt-optimizer?" +
                (detail.comparison
                  ? "run=" + detail.comparison.sourceRunId + "&compare="
                  : "run=") +
                id
              }
            >
              在工作坊查询原运行
            </a>
          </p>
          <button
            disabled={busy}
            onClick={() => void change(id!, detail.run.revision)}
          >
            删除运行（30天内可恢复）
          </button>
        </>
      )}
    </section>
  );
}
