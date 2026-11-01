import { useEffect, useRef, useState } from "react";
import {
  codePoints,
  textIssue,
} from "../../../packages/prompt-optimizer-adapter/src/input-policy";
import type {
  CompareInput,
  ComparisonView,
} from "../../../packages/prompt-optimizer-adapter/src/comparison-contract";
import type { RunRecord } from "./run-panel";
import { workshopError } from "./workshop-utils";
export type TrialSource = {
  id: string;
  mode: "system" | "user";
  originalPrompt: string;
  optimizedPrompt: string;
  variables: Record<string, string>;
};
type Envelope = {
  run: RunRecord;
  input: CompareInput;
  comparison: ComparisonView;
};
const active = (state?: string) =>
  ["queued", "running", "dispatching"].includes(state ?? "");
export function ComparisonTrial({
  source,
  ready,
  initialId,
  testInput,
  onTestInput,
  csrf,
  onAccessChanged,
  onActivity,
}: {
  source?: TrialSource;
  ready: boolean;
  initialId?: string | null;
  testInput: string;
  onTestInput: (text: string) => void;
  csrf: string;
  onAccessChanged: () => void;
  onActivity: (value: boolean) => void;
}) {
  const [id, setId] = useState(initialId ?? ""),
    [data, setData] = useState<Envelope | null>(null),
    [variables, setVariables] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [refresh, setRefresh] = useState(0);
  const epoch = useRef(0),
    mounted = useRef(true),
    sending = useRef(false),
    pending = useRef<{
      operation: "compare";
      idempotencyKey: string;
      input: CompareInput;
    } | null>(null),
    loaded = useRef(false),
    initialized = useRef("");
  const running = active(data?.run.state) || (!!id && !data),
    locked = busy || running || !!pending.current;
  useEffect(() => {
    onActivity(locked);
  }, [locked, onActivity]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      epoch.current++;
      onActivity(false);
    };
  }, [onActivity]);
  useEffect(() => {
    if (source && !id && initialized.current !== source.id) {
      const names = [
        ...new Set(
          [
            ...(source.originalPrompt + source.optimizedPrompt).matchAll(
              /\{\{([^{}]*)\}\}/g,
            ),
          ].map((m) => m[1]),
        ),
      ];
      setVariables(
        Object.fromEntries(
          names.map((name) => [name, source.variables[name] ?? ""]),
        ),
      );
      initialized.current = source.id;
    }
  }, [source?.id, id]);
  function pointTo(value: string) {
    const u = new URL(window.location.href);
    if (value) u.searchParams.set("compare", value);
    else u.searchParams.delete("compare");
    window.history.replaceState(null, "", u.pathname + u.search);
  }
  function deny() {
    epoch.current++;
    setData(null);
    setVariables({});
    pending.current = null;
    onAccessChanged();
  }
  useEffect(() => {
    if (!id) return;
    let live = true;
    const instance = ++epoch.current,
      abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const r = await fetch(
          "/api/prompt-workshop/runs/" + encodeURIComponent(id),
          {
            credentials: "same-origin",
            cache: "no-store",
            signal: abort.signal,
          },
        );
        if (!live || instance !== epoch.current) return;
        if ([401, 403, 404].includes(r.status)) {
          deny();
          return;
        }
        if (!r.ok) {
          const problem = await r.json();
          if (
            [
              "STORED_COMPARISON_INTEGRITY",
              "COMPARISON_CONDITIONS_MISMATCH",
              "COMPARISON_CORE_MESSAGE_MISMATCH",
            ].includes(problem.error?.code)
          )
            throw Error("NOT_COMPARABLE");
          throw Error();
        }
        const value = (await r.json()).data as Envelope;
        if (!live || instance !== epoch.current) return;
        if (
          value.run.id !== id ||
          value.run.toolId !== "prompt-optimizer" ||
          value.input.operation !== "compare" ||
          !value.comparison ||
          (source && source.id !== value.comparison.sourceRunId)
        )
          throw Error();
        setData(value);
        if (!loaded.current) {
          onTestInput(value.comparison.testInput);
          setVariables(value.comparison.variables);
          loaded.current = true;
        }
        timer = setTimeout(read, active(value.run.state) ? 700 : 5000);
      } catch (error) {
        if (live && instance === epoch.current) {
          setData(null);
          setNotice(
            error instanceof Error && error.message === "NOT_COMPARABLE"
              ? "条件或消息摘要不一致，结果不可比。正文已清除，请核对原运行。"
              : "试跑连接未确认，内容已清除。查询原试跑不会重发A或B。",
          );
        }
      }
    }
    void read();
    return () => {
      live = false;
      clearTimeout(timer);
      abort.abort();
      if (epoch.current === instance) epoch.current++;
    };
  }, [id, refresh, source?.id]);
  async function submit() {
    if (sending.current) return;
    if (!pending.current) {
      if (!source || !ready) return;
      if (textIssue(testInput, 8000, false)) {
        setNotice("测试输入最多8,000个Unicode码点。");
        return;
      }
      if (source.mode === "system" && !testInput.trim()) {
        setNotice("助手指令试跑需要一个非空测试输入。");
        return;
      }
      if (
        Object.values(variables).reduce((n, v) => n + codePoints(v), 0) > 20000
      ) {
        setNotice("变量值合计最多20,000个Unicode码点。");
        return;
      }
      pending.current = {
        operation: "compare",
        idempotencyKey: crypto.randomUUID(),
        input: {
          operation: "compare",
          sourceRunId: source.id,
          testInput,
          variables,
        },
      };
    }
    sending.current = true;
    setBusy(true);
    setNotice("正在提交同条件试跑…");
    const token = ++epoch.current;
    try {
      const r = await fetch("/api/prompt-workshop/runs", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", "x-csrf-token": csrf },
        body: JSON.stringify(pending.current),
      });
      if (!mounted.current || token !== epoch.current) return;
      if ([401, 403, 404].includes(r.status)) {
        deny();
        return;
      }
      const value = await r.json();
      if (!mounted.current || token !== epoch.current) return;
      if (!r.ok) {
        if (r.status < 500) {
          pending.current = null;
          setNotice(workshopError(value.error?.code));
          return;
        }
        throw Error();
      }
      if (!value.data?.id) throw Error();
      pending.current = null;
      setData(null);
      setId(value.data.id);
      pointTo(value.data.id);
      setRefresh((n) => n + 1);
      loaded.current = false;
      setNotice("已提交。A、B顺序执行，共用120秒执行期限。");
    } catch {
      if (mounted.current && token === epoch.current)
        setNotice("提交结果未确认。请“确认试跑提交”，以相同标识确认原请求。");
    } finally {
      sending.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function cancel() {
    if (!id || sending.current) return;
    sending.current = true;
    setBusy(true);
    epoch.current++;
    setData(null);
    try {
      const r = await fetch(
        "/api/runs/" +
          encodeURIComponent(id) +
          "/cancel?expectedToolId=prompt-optimizer",
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "x-csrf-token": csrf },
        },
      );
      if (!mounted.current) return;
      if ([401, 403, 404].includes(r.status)) {
        deny();
        return;
      }
      setNotice(
        r.ok
          ? "已提交取消。已完成A保留，未知供应商费用与席位继续核对。"
          : "取消未确认，请查询原试跑。",
      );
    } catch {
      if (mounted.current) setNotice("取消未确认，请查询原试跑。");
    } finally {
      sending.current = false;
      if (mounted.current) {
        setBusy(false);
        setRefresh((n) => n + 1);
      }
    }
  }
  function reset() {
    if (locked) return;
    epoch.current++;
    setId("");
    setData(null);
    pointTo("");
    loaded.current = false;
    setNotice("新试跑会重新执行两侧并单独计费，请核对输入后明确提交。");
  }
  return (
    <section className="workshop-next" aria-label="同条件A/B试跑">
      <span className="step-label">04 · 同条件试跑</span>
      <h2>用同一个案例核对两版回答</h2>
      <p>
        同一模型、参数、变量和案例，只改变被测提示词正文。两侧均完成才是一次完整比较，不自动评价哪版更好。
      </p>
      {!source && !id && <p>先取得有效改写正文，再进行A/B试跑。</p>}
      {!ready && <p>当前固定配置尚未开放同条件试跑。</p>}
      <label htmlFor="comparison-case">同条件测试输入</label>
      <textarea
        id="comparison-case"
        rows={3}
        value={testInput}
        disabled={locked || !!id}
        onChange={(e) => onTestInput(e.target.value)}
      />
      <p className="counter">
        {codePoints(testInput).toLocaleString()} / 8,000 个码点
      </p>
      <p className="muted">
        {(data?.comparison.mode ?? source?.mode) === "user"
          ? "一次任务模式允许显式空案例；两侧均使用同一空字符串。"
          : "助手指令模式需要非空案例，不自动生成测试输入。"}
      </p>
      {Object.entries(variables).map(([name, value]) => (
        <label key={name}>
          试跑变量值 {name}
          <textarea
            rows={2}
            value={value}
            disabled={locked || !!id}
            onChange={(e) =>
              setVariables((v) => ({ ...v, [name]: e.target.value }))
            }
          />
        </label>
      ))}
      <p className="muted">变量值按字面单次替换，值中的占位符不会再次展开。</p>
      {notice && <p role="status">{notice}</p>}
      <div className="workshop-actions">
        <button
          disabled={!ready || !source || busy || running || !!id}
          onClick={() => void submit()}
        >
          {pending.current ? "确认试跑提交" : "A/B同条件试跑"}
        </button>
        {id && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() => setRefresh((n) => n + 1)}
          >
            查询原试跑
          </button>
        )}
        {id && (active(data?.run.state) || !data) && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void cancel()}
          >
            取消试跑
          </button>
        )}
        {id && !locked && (
          <button className="secondary" onClick={reset}>
            准备新试跑（重新执行两侧）
          </button>
        )}
      </div>
      {data && (
        <>
          <p>
            比较状态：
            {{
              queued: "排队中",
              running: "执行中",
              dispatching: "派发中",
              succeeded: "两侧回答已保存，比较完成",
              failed: "失败，完整比较未完成",
              canceled: "已取消，完整比较未完成",
              timed_out: "已超时，完整比较未完成",
              uncertain: "待核对，完整比较未完成",
            }[data.run.state] ?? "待确认"}
          </p>
          {data.run.partial && (
            <p className="availability">
              部分成果：已成功步骤保留；查询或恢复不会重跑已成功A。完整比较未完成时不结算比较成功次数，已发生成本仍计账。
            </p>
          )}
          {data.run.state === "uncertain" && (
            <p>供应商执行尚未确认，不自动重发未知步骤。</p>
          )}
          <div className="comparison-answers">
            {(["A", "B"] as const).map((step) => {
              const saved = data.run.steps.find(
                (s) => s.step === step && s.state === "succeeded",
              );
              const text = (saved?.output as { text?: string } | undefined)
                ?.text;
              return (
                <div key={step}>
                  <h3>{step === "A" ? "A · 原版回答" : "B · 改写版回答"}</h3>
                  {typeof text === "string" && text.trim() ? (
                    <textarea
                      aria-label={step === "A" ? "A原版回答" : "B改写版回答"}
                      rows={9}
                      readOnly
                      value={text}
                    />
                  ) : (
                    <p>尚无确认完成的回答。流式片段不作为结果。</p>
                  )}
                </div>
              );
            })}
          </div>
          <details>
            <summary>核对冻结试跑条件</summary>
            <p>
              模型 {data.comparison.conditions.modelId} · temperature{" "}
              {data.comparison.conditions.temperature} · 输出上限{" "}
              {data.comparison.conditions.maxOutputTokens}
            </p>
            <p>组装版本 {data.comparison.conditions.messageAssemblyVersion}</p>
            <p>同一案例：{JSON.stringify(data.comparison.testInput)}</p>
            <p className="digest">
              A消息摘要：{data.comparison.conditions.messagesDigest.A}
              <br />
              B消息摘要：{data.comparison.conditions.messagesDigest.B}
            </p>
          </details>
          {data.comparison.completed && (
            <p>
              比较记录已持久保存；本次比较合计记一次成功次数。回答优劣仍需人工核对。
            </p>
          )}
        </>
      )}
    </section>
  );
}
