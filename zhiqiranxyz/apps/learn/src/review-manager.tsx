import { useState } from "react";
import type {
  ReviewAdmin,
  ReviewPolicy,
  ReviewQueueItem,
} from "../../../packages/core/src/courses/reviews";
import { useReviewIO } from "./review-io";
export function ReviewManager({
  initial,
}: {
  initial: ReviewAdmin & { csrfToken: string; userId: string };
}) {
  const io = useReviewIO(initial.csrfToken),
    [data, setData] = useState(initial),
    [policy, setPolicy] = useState("{}"),
    [revision, setRevision] = useState(0),
    [attempt, setAttempt] = useState(""),
    [assignmentRevision, setAssignmentRevision] = useState(0),
    [mentor, setMentor] = useState(""),
    [supervisor, setSupervisor] = useState(""),
    [expiry, setExpiry] = useState(""),
    [calendarPolicy, setCalendarPolicy] = useState(""),
    [reason, setReason] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  async function query() {
    const d = await io.read<typeof initial>("/api/manage/reviews");
    if (d.userId !== initial.userId) throw Error("账号已变化");
    setData(d);
  }
  function select(q: ReviewQueueItem) {
    setAttempt(q.attemptId);
    setAssignmentRevision(q.assignmentRevision);
    setMentor(q.mentorId);
    setSupervisor(q.supervisorId);
    setExpiry(new Date(Date.now() + 30 * 86400000).toISOString());
    setConfirmed(false);
  }
  if (io.blocked)
    return (
      <main>
        <h1>导师责任与超时分配</h1>
        <p role="alert">当前管理范围已失效，内容已遮蔽。</p>
      </main>
    );
  const disabled = io.busy || io.pending;
  return (
    <main className="evidence-reviews">
      <h1>导师责任与超时分配</h1>
      <p>
        仅所管理课程或已分配给本人的超时提交；此页不读取学员原件，也没有强制通过入口。
      </p>
      <a href="/workspace">返回工作台</a>
      <p>
        课程范围：
        {data.scopes.map((s) => s.title + "（" + s.id + "）").join("、") ||
          "无"}
        ；独立个人服务管理：{data.personalAdministration ? "已授权" : "未授权"}
      </p>
      <section>
        <h2>公布判定规则与责任配置</h2>
        <p>
          规则检查项会向本人公布，不填写受限教师答案。先配置规则型/导师型任务再发布前置图；人工服务须明确导师、超时负责人及连续日期工作日历。两个工作日按提交后的第二个工作日同一当地时间截止，含公布休息日；原提交期限不会因改配置或重新分配而重置。
        </p>
        <ul>
          {data.policies.map((p) => (
            <li key={p.policy.id}>
              <button
                disabled={disabled}
                onClick={() => {
                  setPolicy(JSON.stringify(p.policy, null, 2));
                  setRevision(p.revision);
                }}
              >
                {p.policy.title} · {p.policy.id} ·{" "}
                {p.policy.enabled ? "接受新尝试" : "暂停新尝试"}
              </button>
            </li>
          ))}
        </ul>
        <label>
          配置（JSON）
          <textarea
            rows={14}
            value={policy}
            disabled={disabled}
            onChange={(e) => setPolicy(e.target.value)}
          />
        </label>
        <label>
          预期配置修订
          <input
            type="number"
            min={0}
            value={revision}
            disabled={disabled}
            onChange={(e) => setRevision(Number(e.target.value))}
          />
        </label>
        <button
          disabled={disabled}
          onClick={() =>
            void io.act(async () => {
              await io.write("/api/manage/reviews", {
                action: "policy",
                requestId: crypto.randomUUID(),
                expectedRevision: revision,
                policy: JSON.parse(policy) as ReviewPolicy,
              });
              await query();
              io.setNotice("责任、规则与公布工作日历已保存。");
            })
          }
        >
          确认责任与工作日历并保存配置
        </button>
      </section>
      <section>
        <h2>个人队列及负责人超时队列</h2>
        <p>
          逐份提交处理，不等待开班/全班或批次。超时仅产生站内负责人待办，不自动通过，不向外部发送消息。
        </p>
        <ul>
          {data.queue.map((q) => (
            <li key={q.attemptId}>
              <button disabled={disabled} onClick={() => select(q)}>
                {q.taskId ?? "独立个人实践"} · {q.state} · {q.attemptId}
              </button>
              <p>
                提交：{q.submittedAt}；原初次反馈截止：{q.dueAt}；
                {q.escalatedAt ? "已升级至负责人" : "尚未超时升级"}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <fieldset disabled={disabled}>
        <legend>明确分配或撤销一个已提交成果</legend>
        <label>
          提交尝试ID
          <input value={attempt} onChange={(e) => setAttempt(e.target.value)} />
        </label>
        <label>
          预期分配修订
          <input
            type="number"
            min={0}
            value={assignmentRevision}
            onChange={(e) => setAssignmentRevision(Number(e.target.value))}
          />
        </label>
        <label>
          复核导师账号
          <input value={mentor} onChange={(e) => setMentor(e.target.value)} />
        </label>
        <label>
          超时负责人账号
          <input
            value={supervisor}
            onChange={(e) => setSupervisor(e.target.value)}
          />
        </label>
        <label>
          分配到期时间（带时区ISO时间）
          <input value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </label>
        <label>
          首次人工纠错的同课程导师日历配置ID（已有分配不重置日历）
          <input
            value={calendarPolicy}
            onChange={(e) => setCalendarPolicy(e.target.value)}
          />
        </label>
        <label>
          调整或撤销理由
          <textarea
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          确认该范围及人员责任，保留原提交时间与截止
        </label>
        <button
          disabled={!attempt || !reason.trim() || !confirmed}
          onClick={() =>
            void io.act(async () => {
              await io.write("/api/manage/reviews", {
                action: "assign",
                requestId: crypto.randomUUID(),
                expectedRevision: assignmentRevision,
                attemptId: attempt,
                mentorId: mentor,
                supervisorId: supervisor,
                expiresAt: expiry,
                ...(calendarPolicy ? { calendarPolicyId: calendarPolicy } : {}),
                reason,
              });
              await query();
              io.setNotice("分配已保存；截止未重置，旧导师读取立即停止。");
            })
          }
        >
          确认调整分配
        </button>
        <button
          disabled={!attempt || !reason.trim() || !confirmed}
          onClick={() =>
            void io.act(async () => {
              await io.write("/api/manage/reviews", {
                action: "revoke",
                requestId: crypto.randomUUID(),
                expectedRevision: assignmentRevision,
                attemptId: attempt,
                reason,
              });
              await query();
              io.setNotice("分配已撤销；旧导师不得再读取或提交。");
            })
          }
        >
          确认撤销分配
        </button>
      </fieldset>
      <button disabled={io.busy} onClick={() => void io.act(query)}>
        查询服务器责任与队列
      </button>
      {io.pending && (
        <button
          disabled={io.busy}
          onClick={() =>
            void io.act(async () => {
              await io.retry();
              await query();
              io.setNotice("已确认同一管理请求。");
            })
          }
        >
          查询后确认重试同一管理请求
        </button>
      )}
      {io.notice && <p role="status">{io.notice}</p>}
    </main>
  );
}
