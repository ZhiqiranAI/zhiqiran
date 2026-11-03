import { useEffect, useRef, useState } from "react";
import type { ReviewStatus } from "../../../packages/core/src/courses/reviews";
import { RetestScheduleForm } from "./retest-schedule-form";
import { useReviewIO } from "./review-io";
export const reviewResultLabels = {
  submitted: "已提交，仅证明原件收到",
  passed: "确定规则通过",
  failed: "确定规则未通过",
  mentor_confirmed: "导师已确认",
  rejected: "需修订（原件和历史保留）",
};
export function AttemptFeedback({
  attemptId,
  initial,
  csrfToken,
  submitted,
  personal,
  onStatus,
  onDenied,
}: {
  attemptId: string;
  initial?: ReviewStatus;
  csrfToken: string;
  submitted: boolean;
  personal: boolean;
  onStatus: (s: ReviewStatus) => void;
  onDenied: () => void;
}) {
  const io = useReviewIO(csrfToken),
    [status, setStatus] = useState(initial ?? null),
    [service, setService] = useState(""),
    [practiceTarget, setPracticeTarget] = useState(""),
    [confirm, setConfirm] = useState(false),
    handlers = useRef({ onStatus, onDenied });
  handlers.current = { onStatus, onDenied };
  const url = "/api/personal/attempts/" + attemptId + "/feedback";
  async function query() {
    const s = await io.read<ReviewStatus>(url);
    if (s.attemptId !== attemptId || !Array.isArray(s.feedback))
      throw Error("反馈状态未确认");
    setStatus(s);
    handlers.current.onStatus(s);
  }
  useEffect(() => {
    let active = true;
    const timer = setInterval(() => {
      void io
        .read<ReviewStatus>(url)
        .then((s) => {
          if (active) {
            if (s.attemptId !== attemptId || !Array.isArray(s.feedback))
              throw Error("反馈状态未确认");
            setStatus(s);
            handlers.current.onStatus(s);
          }
        })
        .catch(() => {});
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [attemptId, csrfToken]);
  useEffect(() => {
    if (io.blocked) handlers.current.onDenied();
  }, [io.blocked]);
  return (
    <section aria-label="本人反馈与导师时限">
      <h3>本人反馈与导师时限</h3>
      <p>
        草稿、有效提交、确定规则结果与导师结论分别记录；AI初评不作最终判定。
      </p>
      {status?.rule && (
        <aside aria-label="创建时固定的公开规则">
          <p>
            创建时固定的公开规则：文本至少{status.rule.textMinChars}
            个字符；须包含
            {status.rule.textIncludes.join("、") || "无指定文本项"}；所需附件
            {status.rule.fileExtensions.join("、") || "无指定后缀"}；
            {status.rule.aiAllowed ? "允许申报的AI辅助" : "不允许AI辅助"}
            ；允许来源{status.rule.sourceKinds.join("、")}。
          </p>
        </aside>
      )}
      {status?.currentResult && (
        <p>当前有效结论：{reviewResultLabels[status.currentResult]}</p>
      )}
      {submitted && !status?.currentResult && (
        <p>尚无有效最终结论，请查看个人队列或当前条件提示。</p>
      )}
      {status?.queue && (
        <aside>
          <p>
            个人复核状态：
            {
              {
                waiting: "等待已分配导师",
                escalated: "已超时，进入负责人队列",
                answered: "已给出初次人工反馈",
                unassigned: "分配已失效，等待负责人调整",
              }[status.queue.state]
            }
          </p>
          <p>
            预计初次反馈截止：{status.queue.dueAt}（{status.queue.timezone}
            ，两个工作日）
          </p>
          <p>
            公布日历：{status.queue.calendarTitle}
            。按本次提交计时，不等待开班或批次；调整分配不重置截止。
          </p>
          {status.queue.escalatedAt && (
            <p>超时升级已记录：{status.queue.escalatedAt}</p>
          )}
        </aside>
      )}
      {submitted &&
        personal &&
        status &&
        !status.queue &&
        status.services.length > 0 && (
          <fieldset disabled={io.busy || io.pending}>
            <legend>独立个人实践申请导师复核</legend>
            <p>
              仅本人明确申请后，服务指定导师才可查看这一份已提交成果及必要依据。
            </p>
            <label>
              已公布导师服务
              <select
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                <option value="">请选择</option>
                {status.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} · 两个工作日 · {s.calendarTitle}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={confirm}
                onChange={(e) => setConfirm(e.target.checked)}
              />
              确认把本次已提交原件分配给所选服务导师
            </label>
            <button
              disabled={!service || !confirm}
              onClick={() =>
                void io.act(async () => {
                  await io.write(url, {
                    requestId: crypto.randomUUID(),
                    policyId: service,
                    confirm: "REQUEST_ASSIGNED_MENTOR",
                  });
                  await query();
                  io.setNotice("已申请本人这次提交的导师复核。");
                })
              }
            >
              申请本次导师复核
            </button>
          </fieldset>
        )}
      <ol>
        {status?.feedback.map((f) => (
          <li key={f.id}>
            <h4>
              {reviewResultLabels[f.result]} ·{" "}
              {f.method === "mentor"
                ? "人工复核"
                : f.method === "rule"
                  ? "确定规则"
                  : "提交记录"}
            </h4>
            <p>{f.publicFeedback}</p>
            <p>依据与纠正理由：{f.reason}</p>
            <p>
              {f.historicalOnly
                ? "迟到反馈，仅关联原提交"
                : f.valid
                  ? "保留的有效记录"
                  : "原结论已失效，保留历史；不计当前达标"}{" "}
              · {f.createdAt}
            </p>
            {f.supersedesId && <p>追加纠正，前记录：{f.supersedesId}</p>}
            {f.ruleReport && (
              <ul>
                {f.ruleReport.map((c, i) => (
                  <li key={i}>
                    {c.check}：{c.passed ? "通过" : "未通过"}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {status?.firstRetest?.state === "ready" && (
        <button
          disabled={io.busy || io.pending}
          onClick={() => {
            const offer = status.firstRetest;
            if (offer?.state !== "ready") return;
            void io.act(async () => {
              await io.write(url, {
                confirm: "CONFIRM_FIRST_RETEST",
                reviewId: offer.reviewId,
                reviewRevision: offer.reviewRevision,
              });
              await query();
            });
          }}
        >
          确认首次复测
        </button>
      )}
      {status?.retestSchedule && status.retestTodo?.state !== "recorded" && (
        <RetestScheduleForm
          key={status.retestSchedule.planId}
          plan={status.retestSchedule}
          disabled={io.busy || io.pending}
          onUpdate={(body) => void io.act(async () => {
            await io.write(url, body);
            await query();
          })}
        />
      )}
      {!status?.retestSchedule && status?.firstRetest?.state === "confirmed" && (
        <p>已确认首次复测，等待安排复测任务和时间。</p>
      )}
      {!status?.retestSchedule && status?.firstRetest?.state === "needs_review" && (
        <p>原首次复测所依据的结论或条件已变化，等待重新安排。</p>
      )}
      {status?.retestTodo?.state === "open" && <p role="status">复测待办已到期，可提交成果。</p>}
      {status?.retestTodo?.state === "due" && <p>已到复测时间，仍可完成。</p>}
      {status?.retestTodo?.state === "recorded" && <p>已关联复测成果，详见成果比较。</p>}
      {submitted && status && (
        <fieldset disabled={io.busy || io.pending}>
          <legend>关联已提交的本人实践成果</legend>
          <label>成果尝试 ID
            <input maxLength={36} value={practiceTarget} onChange={(e) => setPracticeTarget(e.target.value)} />
          </label>
          {(["retest", "transfer"] as const).map((kind) => {
            if (kind === "retest" && !["due", "open"].includes(status.retestTodo?.state ?? "")) return null;
            return <button key={kind} disabled={!practiceTarget.trim()} onClick={() =>
              void io.act(async () => {
                await io.write(url, {
                  confirm: "RECORD_PRACTICE_EVIDENCE",
                  targetAttemptId: practiceTarget.trim(),
                  kind,
                  planRevision: kind === "retest" ? status.retestSchedule?.revision : null,
                });
                setPracticeTarget("");
                await query();
                io.setNotice("已关联本人提交，成果比较可查询。");
              })
            }>{kind === "retest" ? "确认此成果完成了平行任务" : "确认关联迁移成果"}</button>;
          })}
        </fieldset>
      )}
      <button disabled={io.busy} onClick={() => void io.act(query)}>
        查询本次反馈状态
      </button>
      {io.pending && (
        <button
          disabled={io.busy}
          onClick={() =>
            void io.act(async () => {
              await io.retry();
              await query();
              io.setNotice("已核对同一请求的服务器状态。");
            })
          }
        >
          查询后确认重试同一请求
        </button>
      )}
      {io.notice && <p role="status">{io.notice}</p>}
    </section>
  );
}
