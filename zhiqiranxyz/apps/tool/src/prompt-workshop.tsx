import { PromptSaveForm } from "./prompt-library";
import type {
  PromptVersion,
  PromptReference,
} from "../../../packages/prompt-optimizer-adapter/src/asset-contract";
import { ComparisonTrial } from "./comparison-trial";
import { useEffect, useRef, useState } from "react";
import {
  codePoints,
  draftIssue,
  type InputDraft,
} from "../../../packages/prompt-optimizer-adapter/src/input-policy";
import type { PromptInput } from "../../../packages/prompt-optimizer-adapter/src/contracts.server";
import type { RunRecord } from "./run-panel";
import { textChange, workshopError } from "./workshop-utils";
export type WorkshopCapability = {
  assetsReady?: boolean;
  assetDraft?: PromptVersion | null;
  ready: boolean;
  compareReady?: boolean;
  resumeComparisonId?: string | null;
  maxOutputTokens?: number;
  contextWindowTokens?: number;
  resumeId?: string | null;
};
type Envelope = {
  run: RunRecord & { errorCode?: string };
  input: Extract<PromptInput, { operation: "optimize" | "iterate" }>;
};
const active = (state?: string) =>
  ["queued", "running", "dispatching"].includes(state ?? "");
const empty: InputDraft = {
  mode: "system",
  prompt: "",
  instruction: "",
  variables: [],
  testInput: "",
};
const scenes = {
  general: "请把复杂信息解释给初学者，并指出需要确认的信息。",
  writing: "请根据提供的事实写一段简洁说明，不补写未经提供的信息。",
  research: "请整理给定资料的要点，标注结论对应的来源和缺失信息。",
  coding: "请根据需求说明实现思路、边界和验证方法，不直接执行代码。",
};
export function PromptWorkshop({
  capability,
  csrf,
  onAccessChanged,
}: {
  capability: WorkshopCapability;
  csrf: string;
  onAccessChanged: () => void;
}) {
  const [draft, setDraft] = useState<InputDraft>(
      capability.assetDraft
        ? {
            ...empty,
            mode: capability.assetDraft.mode,
            prompt: capability.assetDraft.text,
            variables: Object.entries(capability.assetDraft.variables).map(
              ([name, value]) => ({ name, value }),
            ),
          }
        : empty,
    ),
    [data, setData] = useState<Envelope | null>(null),
    [runId, setRunId] = useState(capability.resumeId ?? ""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [disconnected, setDisconnected] = useState(false),
    [refresh, setRefresh] = useState(0),
    [scene, setScene] = useState("general"),
    [trialBusy, setTrialBusy] = useState(false);
  const assetRef = useRef<PromptReference | undefined>(
    capability.assetDraft?.reference,
  );
  const epoch = useRef(0),
    mounted = useRef(true),
    inflight = useRef(false),
    pending = useRef<{
      operation: string;
      idempotencyKey: string;
      input: PromptInput;
    } | null>(null),
    resumeLoaded = useRef(false);
  const change = (patch: Partial<InputDraft>) =>
    setDraft((d) => ({ ...d, ...patch }));
  function pointTo(id: string) {
    const url = new URL(window.location.href);
    url.searchParams.delete("compare");
    if (id) url.searchParams.set("run", id);
    else url.searchParams.delete("run");
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  function deny() {
    epoch.current++;
    setData(null);
    setDraft(empty);
    pending.current = null;
    onAccessChanged();
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      epoch.current++;
    };
  }, []);
  useEffect(() => {
    if (!runId) return;
    let live = true;
    const instance = ++epoch.current,
      abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const r = await fetch(
          "/api/prompt-workshop/runs/" + encodeURIComponent(runId),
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
        if (!r.ok) throw Error();
        const v = (await r.json()).data as Envelope;
        if (!live || instance !== epoch.current) return;
        if (
          v.run.id !== runId ||
          v.run.toolId !== "prompt-optimizer" ||
          !["optimize", "iterate"].includes(v.input.operation)
        )
          throw Error();
        setData(v);
        setDisconnected(false);
        if (!resumeLoaded.current) {
          setDraft((d) => ({
            ...d,
            mode: v.input.mode,
            prompt: v.input.prompt,
            instruction: v.input.instruction ?? "",
            variables: Object.entries(v.input.variables ?? {}).map(
              ([name, value]) => ({ name, value }),
            ),
          }));
          assetRef.current = v.input.assetRef;
          resumeLoaded.current = true;
        }
        timer = setTimeout(read, active(v.run.state) ? 700 : 5000); // Queries never create or replay a run.
      } catch {
        if (live && instance === epoch.current) {
          setData(null);
          setDisconnected(true);
          setNotice("连接中断，正文已清除。重新查询原运行不会重发模型请求。");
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
  }, [runId, refresh]);
  const running =
    active(data?.run.state) || (!!runId && !data && !disconnected);
  const locked = busy || running || !!pending.current || trialBusy;
  const baseLocked = locked || !!runId;
  const output =
    data?.run.state === "succeeded"
      ? (data.run.steps.find(
          (s) => s.step === "main" && s.state === "succeeded",
        )?.output as { text?: string } | undefined)
      : undefined;
  const text =
    typeof output?.text === "string" && output.text.trim() ? output.text : "";
  const before =
    data?.input.operation === "iterate"
      ? (data.input.lastPrompt ?? "")
      : (data?.input.prompt ?? "");
  const diff = textChange(before, text);
  async function submit(iterate = false) {
    if (inflight.current) return;
    if (!pending.current) {
      const issue = draftIssue(draft, iterate);
      if (issue) {
        setNotice(issue);
        return;
      }
      if (iterate && (!text || !data)) {
        setNotice("请先取得有效改写正文。");
        return;
      }
      const input: PromptInput = {
        operation: iterate ? "iterate" : "optimize",
        mode: iterate ? data!.input.mode : draft.mode,
        prompt: iterate ? data!.input.prompt : draft.prompt,
        variables: Object.fromEntries(
          (iterate
            ? Object.entries(data!.input.variables ?? {}).map(
                ([name, value]) => ({ name, value }),
              )
            : draft.variables
          ).map((v) => [v.name, v.value]),
        ),
        ...((iterate ? data!.input.assetRef : assetRef.current)
          ? { assetRef: iterate ? data!.input.assetRef : assetRef.current }
          : {}),
        ...(iterate
          ? {
              lastPrompt: text,
              instruction: draft.instruction,
              sourceRunId: data!.run.id,
            }
          : {}),
      };
      pending.current = {
        operation: input.operation,
        idempotencyKey: crypto.randomUUID(),
        input,
      };
    }
    inflight.current = true;
    setBusy(true);
    setNotice("正在提交…");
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
      const v = await r.json();
      if (!mounted.current || token !== epoch.current) return;
      if (!r.ok) {
        if (r.status < 500) {
          pending.current = null;
          setNotice(workshopError(v.error?.code));
          return;
        }
        throw Error();
      }
      if (!v.data?.id) throw Error();
      pending.current = null;
      setData(null);
      setRunId(v.data.id);
      pointTo(v.data.id);
      resumeLoaded.current = true;
      setDisconnected(false);
      setRefresh((n) => n + 1);
      setNotice("已提交。流式片段不作为最终正文，完成后自动核对结果。");
    } catch {
      if (mounted.current && token === epoch.current)
        setNotice(
          "提交结果未确认。请使用“确认提交”，将以同一请求标识核对，不重复创建。",
        );
    } finally {
      inflight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function cancel() {
    if (!runId || inflight.current) return;
    inflight.current = true;
    setBusy(true);
    epoch.current++;
    setData(null);
    try {
      const r = await fetch(
        "/api/runs/" +
          encodeURIComponent(runId) +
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
          ? "已提交取消。已发生的供应商费用仍需核对。"
          : "取消未确认，请查询原运行。",
      );
    } catch {
      if (mounted.current) setNotice("取消未确认，请查询原运行。");
    } finally {
      inflight.current = false;
      if (mounted.current) {
        setBusy(false);
        setRefresh((n) => n + 1);
      }
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      if (mounted.current) setNotice("已复制提示词正文。");
    } catch {
      if (mounted.current) setNotice("复制未获允许，请在正文框中选择并复制。");
    }
  }
  function newDraft() {
    if (locked) return;
    epoch.current++;
    setRunId("");
    setData(null);
    pointTo("");
    setDisconnected(false);
    resumeLoaded.current = false;
    setNotice("输入仍保留，可修改后明确发起新运行。");
  }
  return (
    <div className="workshop" aria-label="提示词工作坊">
      <div className="workshop-intro">
        <p className="eyebrow">把需求变成可复用的指令</p>
        <p className="intro">
          先说明你想完成什么，再核对改写是否保留了事实和约束。
        </p>
        {!capability.ready && (
          <p className="availability" role="status">
            当前尚未开放执行。你可以整理输入；私有资产保存按当前工具权限开放。
          </p>
        )}
      </div>
      <ol className="workshop-steps">
        <li>描述任务</li>
        <li>生成改写</li>
        <li>核对与迭代</li>
        <li>同条件试跑与私有保存</li>
      </ol>
      {notice && (
        <p className="workshop-notice" role="status">
          {notice}
        </p>
      )}
      <div className="workshop-columns">
        <section aria-labelledby="task-heading">
          <span className="step-label">01 · 描述任务</span>
          <h2 id="task-heading">你希望助手完成什么？</h2>
          <label>
            入门示例场景
            <select
              value={scene}
              disabled={baseLocked}
              onChange={(e) => setScene(e.target.value)}
            >
              <option value="general">通用任务</option>
              <option value="writing">写作</option>
              <option value="research">资料整理</option>
              <option value="coding">开发助手</option>
            </select>
          </label>
          <button
            type="button"
            className="secondary"
            disabled={baseLocked}
            onClick={() => {
              if (!draft.prompt)
                change({ prompt: scenes[scene as keyof typeof scenes] });
              else setNotice("示例不会覆盖已有输入，请先自行清空正文。");
            }}
          >
            填入入门示例
          </button>
          <label htmlFor="original-prompt">原提示词</label>
          <textarea
            id="original-prompt"
            rows={10}
            value={draft.prompt}
            disabled={baseLocked}
            onChange={(e) => change({ prompt: e.target.value })}
            placeholder="写清目标、已有信息、输出形式和不能改变的约束。"
          />
          <p className="counter">
            {codePoints(draft.prompt).toLocaleString()} / 20,000 个Unicode码点
          </p>
          <details>
            <summary>高级设置：提示词类型与变量</summary>
            <fieldset disabled={baseLocked}>
              <legend>提示词类型</legend>
              <label>
                <input
                  type="radio"
                  name="mode"
                  checked={draft.mode === "system"}
                  onChange={() => change({ mode: "system" })}
                />
                助手指令（系统提示词）
              </label>
              <label>
                <input
                  type="radio"
                  name="mode"
                  checked={draft.mode === "user"}
                  onChange={() => change({ mode: "user" })}
                />
                一次任务（用户提示词）
              </label>
            </fieldset>
            <p>
              使用 {"{{名称}}"}{" "}
              占位符；最多20项，变量值合计20,000码点。变量按字面处理，不执行表达式。
            </p>
            {draft.variables.map((v, i) => (
              <div className="variable-row" key={i}>
                <label>
                  变量名 {i + 1}
                  <input
                    value={v.name}
                    disabled={baseLocked}
                    onChange={(e) =>
                      change({
                        variables: draft.variables.map((x, n) =>
                          n === i ? { ...x, name: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  变量值 {i + 1}
                  <textarea
                    rows={2}
                    value={v.value}
                    disabled={baseLocked}
                    onChange={(e) =>
                      change({
                        variables: draft.variables.map((x, n) =>
                          n === i ? { ...x, value: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </label>
                <button
                  className="secondary"
                  disabled={baseLocked}
                  onClick={() =>
                    change({
                      variables: draft.variables.filter((_, n) => n !== i),
                    })
                  }
                >
                  移除变量 {i + 1}
                </button>
              </div>
            ))}
            <button
              className="secondary"
              disabled={baseLocked || draft.variables.length >= 20}
              onClick={() =>
                change({
                  variables: [...draft.variables, { name: "", value: "" }],
                })
              }
            >
              添加变量
            </button>
            <p>
              {draft.variables
                .reduce((n, v) => n + codePoints(v.value), 0)
                .toLocaleString()}{" "}
              / 20,000 个变量值码点
            </p>
            {capability.ready && (
              <p>
                输出上限 {capability.maxOutputTokens} token；上下文额度{" "}
                {capability.contextWindowTokens}
                。服务端以冻结模型配置检查完整展开消息，超限拒绝，不截断。
              </p>
            )}
          </details>
          {runId && (
            <p className="muted">
              原文、类型与变量已随本次运行固定；修改请先“保留输入，开始新任务”。
            </p>
          )}
          <div className="workshop-actions">
            <button
              disabled={
                !capability.ready ||
                busy ||
                running ||
                (!!runId && !pending.current)
              }
              onClick={() => void submit()}
            >
              {pending.current ? "确认提交" : "生成改写"}
            </button>
            {runId && !locked && (
              <button className="secondary" onClick={newDraft}>
                保留输入，开始新任务
              </button>
            )}
          </div>
          <p className="muted">
            未提交的草稿仅保留在本页。已提交运行可刷新恢复；断线重连只查询原运行。
          </p>
        </section>
        <section aria-labelledby="result-heading">
          <span className="step-label">02 / 03 · 核对与迭代</span>
          <h2 id="result-heading">让改写经得起核对</h2>
          {running && (
            <p role="status">
              {data?.run.state === "queued" ? "排队中" : "正在生成，请稍候…"}
            </p>
          )}
          {data && (
            <p>
              运行状态：
              {{
                succeeded: "已完成",
                failed: "失败",
                canceled: "已取消",
                timed_out: "已超时",
                uncertain: "待核对",
              }[data.run.state] ?? "处理中"}
            </p>
          )}
          {data?.run.state === "uncertain" && (
            <p>
              供应商结果尚不确定。请查询原运行，不自动重发或将片段当作成果。
            </p>
          )}
          {data?.run.state === "failed" && (
            <p>{workshopError(data.run.errorCode ?? "")}</p>
          )}
          {text ? (
            <>
              <label htmlFor="prompt-result">改写正文</label>
              <textarea id="prompt-result" readOnly rows={12} value={text} />
              <button onClick={() => void copy()}>复制正文</button>
              <details>
                <summary>查看字符差异</summary>
                <p>
                  仅比较
                  {data?.input.operation === "iterate" ? "上一版" : "原文"}
                  与当前正文的连续变更区段；文字变化不代表质量提升。
                </p>
                <div className="text-diff">
                  {diff.prefix}
                  <del>{diff.removed}</del>
                  <ins>{diff.added}</ins>
                  {diff.suffix}
                </div>
                {!diff.changed && <p>两版文字相同。</p>}
              </details>
              <aside>
                请核对：事实是否有据、硬约束是否保留、变量是否完整、输出形式是否可用。当前不提供模型质量评分。
              </aside>
              <label htmlFor="iteration">继续迭代的要求</label>
              <textarea
                id="iteration"
                rows={3}
                value={draft.instruction}
                disabled={locked}
                onChange={(e) => change({ instruction: e.target.value })}
              />
              <p className="counter">
                {codePoints(draft.instruction).toLocaleString()} / 4,000 个码点
              </p>
              <button
                disabled={locked || !capability.ready}
                onClick={() => void submit(true)}
              >
                按上一版继续迭代
              </button>
            </>
          ) : (
            <p className="empty-result">
              有效正文完成并保存后会显示在这里。空结果、失败或未确认的片段不能复制为成果。
            </p>
          )}
          {runId && (
            <div className="workshop-actions">
              {running && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void cancel()}
                >
                  取消运行
                </button>
              )}
              <button
                className="secondary"
                disabled={busy}
                onClick={() => setRefresh((n) => n + 1)}
              >
                查询原运行
              </button>
            </div>
          )}
          {data &&
            ["failed", "canceled", "timed_out"].includes(data.run.state) && (
              <p>输入已保留。可“开始新任务”后明确重试；不会自动重复派发。</p>
            )}
        </section>
      </div>
      <ComparisonTrial
        key={runId || "draft"}
        ready={!!capability.compareReady}
        initialId={
          runId === capability.resumeId ? capability.resumeComparisonId : null
        }
        source={
          data && text
            ? {
                id: data.run.id,
                mode: data.input.mode,
                originalPrompt: data.input.prompt,
                optimizedPrompt: text,
                variables: data.input.variables ?? {},
              }
            : undefined
        }
        testInput={draft.testInput}
        onTestInput={(testInput) => change({ testInput })}
        csrf={csrf}
        onAccessChanged={onAccessChanged}
        onActivity={setTrialBusy}
      />
      <PromptSaveForm
        key={(runId || "draft") + ":" + !!text}
        ready={!!capability.assetsReady && !locked}
        csrf={csrf}
        onAccessChanged={deny}
        value={{
          mode: data?.input.mode ?? draft.mode,
          text: text || draft.prompt,
          variables:
            data?.input.variables ??
            Object.fromEntries(draft.variables.map((v) => [v.name, v.value])),
          ...(text && data ? { sourceRunId: data.run.id } : {}),
          ...(assetRef.current ? { baseAssetRef: assetRef.current } : {}),
        }}
      />
    </div>
  );
}
