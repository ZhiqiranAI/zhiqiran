import { ArtifactControls } from "./artifact-controls";
import type { QaResult } from "../../../packages/tool-contracts/src/document-qa";
import { useEffect, useRef, useState } from "react";
export type RunRecord = {
  id: string;
  toolId: string;
  state: string;
  revision: number;
  operation: string;
  result: unknown;
  steps: { step: string; state: string; output: unknown }[];
  partial: boolean;
  sample?: boolean;
};
function QaEvidence({ id, result }: { id: string; result: QaResult }) {
  const [quotes, setQuotes] = useState<{ source: number; text: string }[]>([]);
  const [status, setStatus] = useState("");
  const pending = useRef<AbortController | null>(null);
  const recheck = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function stop() {
    pending.current?.abort();
    clearTimeout(recheck.current);
  }
  useEffect(() => {
    const clear = () => {
      stop();
      setQuotes([]);
      setStatus("");
    };
    window.addEventListener("blur", clear);
    return () => {
      stop();
      window.removeEventListener("blur", clear);
    };
  }, [id]);
  async function read() {
    stop();
    const cycle = new AbortController();
    pending.current = cycle;
    setQuotes([]);
    setStatus("正在核对引用。");
    async function verify() {
      try {
        const response = await fetch(
          "/api/tools/document-qa/runs/" + encodeURIComponent(id) + "/citations",
          {
            cache: "no-store",
            signal: AbortSignal.any([cycle.signal, AbortSignal.timeout(5000)]),
          },
        );
        if (!response.ok) throw Error();
        const { data } = await response.json();
        if (cycle.signal.aborted) return;
        setQuotes(data);
        setStatus("");
        recheck.current = setTimeout(() => void verify(), 5000);
      } catch {
        if (cycle.signal.aborted) return;
        setQuotes([]);
        setStatus("引用无法核对，请确认资料仍可访问。");
      }
    }
    await verify();
  }
  return (
    <section aria-label="资料问答结果">
      <p>
        {
          {
            answered: "找到相关资料",
            insufficient: "资料不足",
            conflict: "资料存在冲突",
          }[result.status]
        }
      </p>
      {result.citations.length > 0 && (
        <button onClick={() => void read()}>核对引用</button>
      )}
      {status && <p role="status">{status}</p>}
      {quotes.map(({ source, text }, index) => (
        <blockquote key={index}>
          来源 {source}：{text}
        </blockquote>
      ))}
    </section>
  );
}
export function RunPanel({
  initial,
  csrf,
  onAccessChanged,
}: {
  initial: RunRecord;
  csrf: string;
  onAccessChanged?: () => void;
}) {
  const [record, setRecord] = useState<RunRecord | null>(initial),
    [notice, setNotice] = useState(""),
    [deletedRevision, setDeletedRevision] = useState<number | null>(null),
    [connection, setConnection] = useState(0);
  const epoch = useRef(0);
  const cursor = useRef(0),
    stream = useRef<EventSource | null>(null);
  const base = "/api/runs/" + encodeURIComponent(initial.id),
    query = "?expectedToolId=" + encodeURIComponent(initial.toolId);
  useEffect(() => {
    let alive = true,
      generation = 0;
    const instance = ++epoch.current;
    const abort = new AbortController();
    async function refresh() {
      if (instance !== epoch.current) return;
      const g = ++generation;
      try {
        const r = await fetch(base + query, {
          cache: "no-store",
          signal: abort.signal,
          credentials: "same-origin",
        });
        if (!r.ok) {
          if ([401, 403, 404].includes(r.status)) onAccessChanged?.();
          throw Error();
        }
        const v = await r.json();
        if (alive && g === generation && instance === epoch.current)
          setRecord(v.data);
      } catch {
        if (alive && instance === epoch.current) {
          epoch.current++;
          setRecord(null);
          setNotice("访问或连接已变化，请重新连接确认。");
          stream.current?.close();
        }
      }
    }
    const es = new EventSource(
      base + "/events" + query + "&after=" + cursor.current,
    );
    stream.current = es;
    es.addEventListener("run", (e) => {
      const v = JSON.parse((e as MessageEvent).data);
      if (!Number.isInteger(v.seq) || v.seq <= cursor.current) return;
      cursor.current = v.seq;
      void refresh();
    });
    es.addEventListener("complete", () => {
      if (alive) setNotice("运行状态已确认。");
    });
    es.addEventListener("access_changed", () => {
      epoch.current++;
      setRecord(null);
      setNotice("访问权限已变化。");
      onAccessChanged?.();
      es.close();
    });
    es.onerror = () => {
      if (alive) {
        epoch.current++;
        setRecord(null);
        setNotice("连接已断开，重新连接只会查询原运行。");
        es.close();
      }
    };
    void refresh();
    return () => {
      alive = false;
      generation++;
      if (epoch.current === instance) epoch.current++;
      abort.abort();
      es.close();
      if (stream.current === es) stream.current = null;
    };
  }, [base, query, connection]);
  async function action(kind: "cancel" | "delete" | "restore") {
    const revision = kind === "restore" ? deletedRevision : record?.revision;
    epoch.current++;
    setRecord(null);
    stream.current?.close();
    try {
      const resource = "/api/resources/" + encodeURIComponent(initial.id);
      const url =
        kind === "cancel"
          ? base + "/cancel" + query
          : resource + (kind === "restore" ? "/restore" : "") + query;
      const r = await fetch(url, {
        method: kind === "delete" ? "DELETE" : "POST",
        credentials: "same-origin",
        headers: { "x-csrf-token": csrf, "content-type": "application/json" },
        ...(kind === "cancel"
          ? {}
          : { body: JSON.stringify({ expectedRevision: revision }) }),
      });
      if (!r.ok) {
        if ([401, 403, 404].includes(r.status)) onAccessChanged?.();
        throw Error();
      }
      const v = await r.json();
      if (kind === "delete") {
        setDeletedRevision(v.data.revision);
        setNotice("记录已删除，30天内可按当前权限恢复。");
      } else {
        setDeletedRevision(null);
        cursor.current = 0;
        setConnection((n) => n + 1);
        setNotice(
          kind === "restore"
            ? "记录已恢复，旧作业不会重新执行。"
            : "已提交取消。",
        );
      }
    } catch {
      setNotice("操作未确认，请重新查询当前状态。");
    }
  }
  return (
    <section aria-label="运行详情">
      <h2>运行详情</h2>
      {notice && <p role="status">{notice}</p>}
      {record ? (
        <>
          {record.sample && <p>演示记录（非真实执行）</p>}
          <p>
            状态：
            {{
              queued: "排队中",
              dispatching: "派发中",
              running: "运行中",
              succeeded: "已完成",
              failed: "失败",
              canceled: "已取消",
              timed_out: "已超时",
              uncertain: "待核对",
            }[record.state] ?? "待确认"}
            {record.partial ? " · 部分成果" : ""}
          </p>
          {record.steps.map((s) => (
            <div key={s.step}>
              <h3>
                步骤 {s.step}：{s.state}
              </h3>
              {record.toolId === "document-qa" &&
              (s.output as QaResult | null)?.schema ===
                "document-qa-result-v1" ? (
                <QaEvidence
                  key={record.id}
                  id={record.id}
                  result={s.output as QaResult}
                />
              ) : (
                s.output !== null && (
                  <pre>{JSON.stringify(s.output, null, 2)}</pre>
                )
              )}
            </div>
          ))}
          {record.state === "succeeded" && !record.sample &&
            ["qa","optimize","iterate"].includes(record.operation) &&
            <ArtifactControls key={record.id} id={record.id} tool={record.toolId} csrf={csrf}/>}
          {["queued", "running", "dispatching"].includes(record.state) && (
            <button onClick={() => action("cancel")}>取消运行</button>
          )}
          <button onClick={() => action("delete")}>删除记录</button>
        </>
      ) : (
        <p>内容已清除。</p>
      )}
      {deletedRevision !== null ? (
        <button onClick={() => action("restore")}>恢复记录</button>
      ) : (
        <button onClick={() => setConnection((n) => n + 1)}>重新连接</button>
      )}
    </section>
  );
}
