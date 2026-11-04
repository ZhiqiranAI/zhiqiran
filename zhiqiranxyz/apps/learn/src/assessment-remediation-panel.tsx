import { useState } from "react";
import type { AssessmentPlan, AssessmentSuggestions } from "../../../packages/core/src/courses/assessment-remediation";
import { useReviewIO } from "./review-io";

const endpoint = "/api/learner/remediation";
const labels = {
  scheduled: "已排期", paused: "已暂停", due: "可复测", recorded: "已记录",
  replan_pending: "待重排", cancelled: "已取消", declined: "已拒绝",
};
const coursePath = (enrollmentId: string) => "/learn/courses/adp-fde?context=" +
  encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId }));

export function AssessmentRemediationPanel({ source }: { source?: string }) {
  const [csrf, setCsrf] = useState("");
  const [suggestions, setSuggestions] = useState<AssessmentSuggestions | null>(null);
  const [plans, setPlans] = useState<AssessmentPlan[] | null>(null);
  const [goal, setGoal] = useState("");
  const [objective, setObjective] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [timezone, setTimezone] = useState("Asia/Shanghai");
  const [sessionLink, setSessionLink] = useState("");
  const io = useReviewIO(csrf);
  const timed = { dueAt: dueAt.trim(), timezone: timezone.trim() };
  const hasTime = Boolean(timed.dueAt && timed.timezone);
  async function read() {
    if (source) {
      const result = await io.read<{ remediation: AssessmentSuggestions; csrfToken: string }>(
        endpoint + "?source=" + encodeURIComponent(source));
      setCsrf(result.csrfToken);
      setSuggestions(result.remediation);
      setPlans(result.remediation.plans);
    } else {
      const result = await io.read<{ remediation: AssessmentPlan[]; csrfToken: string }>(endpoint);
      setCsrf(result.csrfToken);
      setPlans(result.remediation);
    }
  }
  async function confirmResult(result: Awaited<ReturnType<typeof io.write>>) {
    if (typeof result.sessionId === "string" && typeof result.enrollmentId === "string")
      setSessionLink(coursePath(result.enrollmentId) + "&practiceSession=" +
        encodeURIComponent(result.sessionId) + "#certification-practice");
    await read();
  }
  function write(command: object) {
    void io.act(async () => {
      setSessionLink("");
      await confirmResult(await io.write(endpoint, command));
    });
  }

  if (io.blocked) return <p role="status">补弱访问已停止，请重新打开页面核对权益。</p>;
  return <section aria-label={source ? "按考点补弱" : "测评复测待办"}>
    <h3>{source ? "按考点补弱" : "测评复测"}</h3>
    <button disabled={io.busy} onClick={() => void io.act(read)}>
      {source ? "查询补弱清单" : "查询测评待办"}
    </button>
    {source && <p>即时复练记为补练。到期后从<a href="/workspace/attempts#personal-retest-todos">个人复测待办</a>开始，才记录实际间隔。</p>}
    {plans && <fieldset disabled={io.busy || io.pending}>
      <legend>复测安排</legend>
      <label>到期时间（含偏移） <input value={dueAt} onChange={(e) => setDueAt(e.target.value)}
        placeholder="2027-01-04T19:30+08:00" /></label>
      <label>时区 <input value={timezone} onChange={(e) => setTimezone(e.target.value)} /></label>
      {suggestions && <>
        <label>备考目标 <select value={goal} onChange={(e) => setGoal(e.target.value)}>
          <option value="">请选择</option>
          {suggestions.goals.map((g) => <option key={g.id} value={g.id}>{g.objective}</option>)}
          <option value="new">创建本课程备考目标</option>
        </select></label>
        {goal === "new" && <label>新目标 <input value={objective} maxLength={2000}
          onChange={(e) => setObjective(e.target.value)} /></label>}
        {!suggestions.suggestions.length && <p>这份报告没有可生成补弱建议的错题。</p>}
        <ul>{suggestions.suggestions.map((item) => {
          const related = plans.filter((plan) => plan.pointId === item.pointId);
          const active = related.some((plan) => plan.source.id === source ||
            ["scheduled","due","paused","replan_pending"].includes(plan.state));
          const pending = related.filter((plan) => plan.state === "replan_pending");
          return <li key={item.pointId}>
            <h4>{item.label}</h4>
            <p>本次错 {item.wrong} 题、空答 {item.blank} 题。同考点练习池有 {item.available} 题，其中未见 {item.unseen} 题。</p>
            {!item.resources.length && <p>暂无当前可访问的复习课节。</p>}
            {item.available < 5 ? <p>当前题量不足，暂停组卷。</p> : item.unseen < 5 &&
              <p>未见题不足 5 道，复测将包含已见题。</p>}
            <ul>{item.resources.map((ref) => <li key={ref.lessonId + ":" + ref.stepId}>
              <a href={coursePath(suggestions.enrollmentId) + "#" +
                encodeURIComponent(ref.stepId ?? "lesson-" + ref.lessonId)}>{ref.stepTitle ?? ref.lessonId}</a>
              {ref.videoStartMs !== null && ref.videoEndMs !== null &&
                <> · 视频片段 {ref.videoStartMs / 1000}–{ref.videoEndMs / 1000} 秒</>}
            </li>)}</ul>
            {!active && <>
              <button disabled={!hasTime || item.available < 5 || !goal || goal === "new" && !objective.trim()}
                onClick={() => write({ action: "confirm", planId: crypto.randomUUID(), sourceId: source,
                  pointId: item.pointId, goal: goal === "new" ? { objective: objective.trim() } : { id: goal }, ...timed })}>
                本人确认并加入待办
              </button>
              <button onClick={() => write({ action: "decline", planId: crypto.randomUUID(), sourceId: source,
                pointId: item.pointId })}>拒绝此建议</button>
            </>}
            {pending.map((plan) => <button key={plan.id} disabled={!hasTime || item.available < 5}
              onClick={() => write({ action: "replan", sourceId: source, planId: plan.id,
                expectedRevision: plan.revision, ...timed })}>以本卷依据重排（原到期 {plan.dueAt}）</button>)}
          </li>;
        })}</ul>
      </>}
      {!plans.length && !source && <p>暂无测评复测待办。</p>}
      <ul>{plans.map((plan) => {
        const identity = { planId: plan.id, expectedRevision: plan.revision };
        return <li key={plan.id}>
          <a href={"/learn/assessments/" + plan.source.id + "/report"}>测评来源</a>
          {" · "}{plan.pointId} · {labels[plan.state]}{plan.dueAt && <> · {plan.dueAt}（{plan.timezone}）</>}
          {plan.result && <p>本题组已见 {plan.result.seen} / 5 题
            {plan.result.score !== null && <> · 得分 {plan.result.score} / 5 · 实际间隔 {plan.result.intervalSeconds} 秒</>}
          </p>}
          {(plan.state === "scheduled" || plan.state === "due") && <>
            <button disabled={!hasTime} onClick={() => write({ action: "postpone", ...identity, ...timed })}>延期</button>
            <button onClick={() => write({ action: "pause", ...identity })}>暂停</button>
          </>}
          {plan.state === "due" && <button onClick={() => write({ action: "start", ...identity })}>
            {plan.result ? "继续本人复测" : "开始本人复测"}
          </button>}
          {plan.state === "paused" && <button disabled={!hasTime}
            onClick={() => write({ action: "resume", ...identity, ...timed })}>恢复并排期</button>}
          {plan.state === "replan_pending" && <a href="/learn/assessments">从本人历史打开有效报告重排</a>}
          {["scheduled","due","paused","replan_pending"].includes(plan.state) &&
            <button onClick={() => write({ action: "cancel", ...identity })}>取消计划</button>}
        </li>;
      })}</ul>
    </fieldset>}
    {sessionLink && <a href={sessionLink}>进入已创建的练习池复测</a>}
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => confirmResult(await io.retry()))}>
      确认重试原请求
    </button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </section>;
}
