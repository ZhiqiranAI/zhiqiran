import { useState } from "react";
import type { RetestSchedule } from "../../../packages/core/src/courses/reviews";

const labels: Record<RetestSchedule["state"], string> = {
  awaiting_schedule: "已确认首次复测，等待安排复测任务和时间。",
  scheduled: "已排期",
  paused: "已暂停",
  replan_pending: "待重排，旧安排已失效",
  cancelled: "已取消",
};
const timedActions = {
  awaiting_schedule: ["schedule", "确认排期"],
  scheduled: ["postpone", "确认延期"],
  paused: ["resume", "确认恢复"],
  replan_pending: ["replan", "确认重排"],
} as const;

export function RetestScheduleForm({
  plan, disabled, onUpdate,
}: {
  plan: RetestSchedule;
  disabled: boolean;
  onUpdate: (body: object) => void;
}) {
  const [variant, setVariant] = useState(plan.variant ?? "");
  const [assistance, setAssistance] = useState(plan.assistance ?? "independent");
  const [dueAt, setDueAt] = useState("");
  const [timezone, setTimezone] = useState(plan.timezone ?? "");
  const identity = {
    confirm: "UPDATE_FIRST_RETEST",
    planId: plan.planId,
    expectedRevision: plan.revision,
  };
  const timed = plan.state === "cancelled" ? null : timedActions[plan.state];
  const editTask = plan.state === "awaiting_schedule" || plan.state === "replan_pending";
  const displayedDue = plan.dueAt && plan.timezone
    ? new Intl.DateTimeFormat("zh-CN", {
        dateStyle: "medium", timeStyle: "short", timeZone: plan.timezone,
      }).format(new Date(plan.dueAt))
    : null;
  return (
    <section aria-label="首次复测计划">
      <h4>首次复测计划</h4>
      <p>{labels[plan.state]}</p>
      {displayedDue && <p>记录时间 {displayedDue}（{plan.timezone}）</p>}
      {plan.variant && <p>平行任务 {plan.variant}</p>}
      {plan.assistance && <p>辅助规则 {plan.assistance === "independent" ? "独立完成" : "遵守原任务限制并申报所用帮助"}</p>}
      {plan.criterion && <p>原评价标准 {plan.criterion}</p>}
      {plan.originalAssistance && <p>原辅助限制 {plan.originalAssistance}</p>}
      <fieldset disabled={disabled}>
        {timed && plan.reviewId && (
          <form onSubmit={(e) => {
            e.preventDefault();
            onUpdate({
              ...identity, action: timed[0], dueAt: dueAt.trim(), timezone: timezone.trim(),
              reviewId: plan.reviewId, reviewRevision: plan.reviewRevision,
              ...(editTask ? { variant, assistance } : {}),
            });
          }}>
            {editTask && <>
              <label>平行任务（更换场景，沿用原评价标准）
                <textarea required maxLength={2000} value={variant} onChange={(e) => setVariant(e.target.value)} />
              </label>
              <label>允许的辅助
                <select value={assistance} onChange={(e) => setAssistance(e.target.value as typeof assistance)}>
                  <option value="independent">独立完成</option>
                  <option value="original_limits">遵守原任务限制并申报所用帮助</option>
                </select>
              </label>
            </>}
            <label>计划时间（带 UTC 偏移）
              <input required placeholder="2027-01-04T19:30+08:00" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </label>
            <label>时区
              <input required maxLength={100} placeholder="Asia/Shanghai" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
            </label>
            <button>{timed[1]}</button>
          </form>
        )}
        {plan.state === "scheduled" && <button onClick={() => onUpdate({ ...identity, action: "pause" })}>暂停复测</button>}
        {plan.state !== "cancelled" && <button onClick={() => onUpdate({ ...identity, action: "cancel" })}>取消复测</button>}
      </fieldset>
    </section>
  );
}
