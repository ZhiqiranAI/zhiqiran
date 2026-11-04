import { useState } from "react";
import type { CertificationOperations, FeedbackItem, ManagedFeedback } from "../../../packages/core/src/courses/certification-operations";
import { useReviewIO } from "./review-io";

const feedbackUrl = (surface: "learner" | "manage", subject: string) =>
  "/api/" + surface + "/courses/" + encodeURIComponent(subject) + "/prerequisites?certificationFeedback=1";

const states = { open: "待审核", reviewing: "审核中", closed: "已关闭" };
const dispositions = { no_issue: "复核未发现题目问题", corrected: "已纠错" };

export function QuestionFeedback({ sourceKind, sourceId, positions, csrf }: {
  sourceKind: FeedbackItem["sourceKind"];
  sourceId?: string;
  positions: number[];
  csrf: string;
}) {
  const io = useReviewIO(csrf);
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [position, setPosition] = useState("");
  const [message, setMessage] = useState("");
  const url = feedbackUrl("learner", "adp-fde");
  async function refresh() {
    const data = await io.read<{ feedback: FeedbackItem[] }>(sourceId ? url + "&source=" + encodeURIComponent(sourceId) : url);
    setItems(data.feedback.filter((item) => item.sourceKind === sourceKind));
  }
  if (io.blocked) return <p>反馈访问已停止。</p>;
  const available = positions.filter((pos) => !items?.some((item) => item.position === pos));
  return <section aria-label="题目反馈">
    <h3>题目反馈</h3>
    <button disabled={io.busy} onClick={() => void io.act(refresh)}>查询本人反馈状态</button>
    {items && (items.length ? <ul>{items.map((item) => <li key={item.id}>
      第 {item.position} 题 · {states[item.state]}{item.disposition && " · " + dispositions[item.disposition]}
      {!sourceId && item.createdAt && " · " + new Date(item.createdAt).toLocaleString()}
    </li>)}</ul> : <p>此记录暂无反馈。</p>)}
    {sourceId && !!available.length && <fieldset disabled={io.busy || io.pending}>
      <label>反馈题号<select value={position} onChange={(event) => setPosition(event.target.value)}>
        <option value="">选择已开放题目</option>
        {available.map((pos) => <option key={pos} value={pos}>第 {pos} 题</option>)}
      </select></label>
      <label>题目问题说明<textarea maxLength={1200} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
      <button disabled={!csrf || !available.includes(Number(position)) || !message.trim()}
        onClick={() => void io.act(async () => {
          await io.write(url, { action: "submit", id: crypto.randomUUID(), sourceKind, sourceId,
            position: Number(position), message });
          setMessage("");
          setPosition("");
          await refresh();
        })}>提交题目反馈</button>
    </fieldset>}
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
      await io.retry();
      setMessage("");
      setPosition("");
      await refresh();
    })}>重试原反馈请求</button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </section>;
}

const cohorts = { test: "测试", learner: "学员", unclassified: "未分类" };
const starting = { below_half: "首次完成诊断低于一半", half_or_more: "首次完成诊断达到一半", unmeasured: "起点未测量" };
const catalogEvents: Record<string, string> = {
  blueprint_published: "蓝图版本", question_version: "题目修订", question_retired: "题目退役", question_corrected: "题目纠错",
};
export function CertificationOperationsPanel({ subject, csrf }: { subject: string; csrf: string }) {
  const io = useReviewIO(csrf);
  const [dashboard, setDashboard] = useState<CertificationOperations | null>(null);
  const [detail, setDetail] = useState<ManagedFeedback | null>(null);
  const [message, setMessage] = useState("");
  const [disposition, setDisposition] = useState<"no_issue" | "corrected">("no_issue");
  const url = feedbackUrl("manage", subject);
  async function refresh() {
    setDashboard((await io.read<{ feedback: CertificationOperations }>(url)).feedback);
  }
  async function open(id: string) {
    setDetail((await io.read<{ feedback: ManagedFeedback }>(url + "&case=" + encodeURIComponent(id))).feedback);
  }
  function transition(action: "claim" | "close") {
    if (!detail) return;
    const id = detail.id;
    void io.act(async () => {
      await io.write(url, { action, id, expectedRevision: detail.revision,
        ...(action === "close" ? { disposition, message } : {}) });
      setMessage("");
      await open(id);
      await refresh();
    });
  }
  if (io.blocked) return <p>认证运营访问已停止。</p>;
  return <section aria-label="认证反馈审核与运营">
    <h3>认证反馈审核与运营</h3>
    <button disabled={io.busy} onClick={() => void io.act(refresh)}>查询审核队列与运营计数</button>
    {dashboard && <>
      <p>待处理 {dashboard.pending} 条，最多显示 100 条，最早的待处理反馈优先。</p>
      <ul>{dashboard.cases.map((item) => <li key={item.id}>
        <button disabled={io.busy || io.pending} onClick={() => void io.act(async () => {
          await open(item.id);
          setMessage("");
          setDisposition("no_issue");
        })}>{item.ref.id} · r{item.ref.revision} · {states[item.state]}</button>
      </li>)}</ul>
      <p>人数为组内去重人数。分子和分母分别统计已提交和已开始记录，或已关闭和已提交反馈。模考成绩与实践达标独立评定。</p>
      <ul>{dashboard.metrics.cohorts.map((row) => <li key={row.cohort + row.starting}>
        {cohorts[row.cohort]} · {starting[row.starting]} · {row.people} 人
        <ul>
          <li>诊断 {row.diagnosticSubmitted} / {row.diagnosticStarted} · 练习 {row.practiceSubmitted} / {row.practiceStarted}</li>
          <li>复练开始 {row.drillsStarted} · 补弱复测 {row.retestsSubmitted} / {row.retestsStarted}</li>
          <li>模考 {row.mockSubmitted} / {row.mockStarted} · 首次 {row.firstMockStarted} · 复做 {row.repeatMockStarted}
            {" · "}失效 {row.mockInvalidated} · 中止 {row.mockInterrupted}</li>
          <li>反馈 {row.feedbackClosed} / {row.feedbackOpened}</li>
        </ul>
      </li>)}</ul>
      <ul>{Object.entries(dashboard.metrics.catalog).map(([kind, count]) =>
        <li key={kind}>{catalogEvents[kind] ?? kind} · {count}</li>)}</ul>
    </>}
    {detail && <fieldset disabled={io.busy || io.pending}>
      <legend>反馈详情 · {states[detail.state]}</legend>
      <p>{detail.message}</p>
      <button onClick={() => void io.act(() => open(detail.id))}>重新查询此反馈</button>
      {detail.state !== "closed" && !detail.assignedToMe && <button onClick={() => transition("claim")}>认领审核</button>}
      {detail.state === "reviewing" && detail.assignedToMe && <>
        <label>审核结论<select value={disposition} onChange={(event) =>
          setDisposition(event.target.value === "corrected" ? "corrected" : "no_issue")}>
          <option value="no_issue">复核未发现题目问题</option>
          <option value="corrected">纠错并退役该修订</option>
        </select></label>
        <label>审核说明<textarea maxLength={1200} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
        <button disabled={!message.trim()} onClick={() => transition("close")}>关闭反馈</button>
      </>}
      {detail.disposition && <p>{dispositions[detail.disposition]} · {detail.resolution}
        {detail.correctionId && " · 纠错记录 " + detail.correctionId}</p>}
    </fieldset>}
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
      await io.retry();
      setMessage("");
      if (detail) await open(detail.id);
      await refresh();
    })}>重试原审核请求</button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </section>;
}
