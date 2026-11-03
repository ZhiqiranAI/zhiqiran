import { ToolEvidencePanel } from "./tool-evidence-panel";
import { useEffect, useRef, useState } from "react";
import type {
  ReviewEvidence,
  ReviewQueueItem,
  ReviewResult,
} from "../../../packages/core/src/courses/reviews";
import { useReviewIO } from "./review-io";
import { reviewResultLabels } from "./attempt-feedback";
export function MentorReviews({
  initial,
}: {
  initial: { queue: ReviewQueueItem[]; csrfToken: string; userId: string };
}) {
  const io = useReviewIO(initial.csrfToken),
    [queue, setQueue] = useState(initial.queue),
    [evidence, setEvidence] = useState<ReviewEvidence | null>(null),
    [latest, setLatest] = useState<ReviewEvidence | null>(null),
    [result, setResult] = useState<ReviewResult>("mentor_confirmed"),
    [feedback, setFeedback] = useState(""),
    [internal, setInternal] = useState(""),
    [reason, setReason] = useState(""),
    [textRef, setTextRef] = useState(false),
    [fileRefs, setFileRefs] = useState<string[]>([]),
    [linkRefs, setLinkRefs] = useState<number[]>([]),
    [confirmed, setConfirmed] = useState(false),
    selected = useRef<string | null>(null),
    dirty = useRef(false);
  async function query() {
    const q = await io.read<{ queue: ReviewQueueItem[]; userId: string }>(
      "/api/mentor/reviews",
    );
    if (q.userId !== initial.userId) throw Error("账号已变化，请重新进入");
    setQueue(q.queue);
    if (selected.current) {
      const next = await io.read<ReviewEvidence>(
        "/api/mentor/reviews/" + selected.current,
      );
      if (dirty.current || io.pending) setLatest(next);
      else setEvidence(next);
    }
  }
  async function open(id: string) {
    selected.current = id;
    const e = await io.read<ReviewEvidence>("/api/mentor/reviews/" + id);
    setEvidence(e);
    setLatest(null);
    setResult(e.allowedResults[0]);
    setFeedback("");
    setInternal("");
    setReason("");
    setTextRef(false);
    setFileRefs([]);
    setLinkRefs([]);
    setConfirmed(false);
    dirty.current = false;
  }
  useEffect(() => {
    const timer = setInterval(() => {
      if (selected.current)
        void io
          .read<ReviewEvidence>("/api/mentor/reviews/" + selected.current)
          .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, []);
  if (io.blocked)
    return (
      <main>
        <h1>导师个人复核队列</h1>
        <p role="alert">分配或身份已失效，原件已遮蔽；请重新确认权限。</p>
        <a href="/workspace">返回工作台</a>
      </main>
    );
  const enabled = !!evidence && !io.busy && !io.pending;
  return (
    <main className="evidence-reviews">
      <h1>导师个人复核队列</h1>
      <p>
        仅当前明确分配的已提交成果；不查看未提交草稿、其他私有版本或整段历史。两个工作日按个人提交及公布日历计算。
      </p>
      <a href="/workspace">返回工作台</a>
      <ul>
        {queue.map((q) => (
          <li key={q.attemptId}>
            <button
              disabled={io.busy || io.pending}
              onClick={() => void io.act(() => open(q.attemptId))}
            >
              {q.taskId ?? "独立个人实践"} · {q.state} · 截止{q.dueAt}
            </button>
          </li>
        ))}
      </ul>
      {queue.length === 0 && <p>没有当前可访问的分配提交。</p>}
      {evidence && (
        <section aria-label="分配提交原件">
          <h2>{evidence.snapshot.task.title}</h2>
          <p>固定任务：{evidence.snapshot.instructions}</p>
          <p>成果要求：{evidence.snapshot.requirements}</p>
          <p>
            评价依据：{evidence.snapshot.rubric} ·{" "}
            {evidence.snapshot.task.criterion}
          </p>
          <p>允许辅助：{evidence.snapshot.allowedAssistance}</p>
          <ToolEvidencePanel key={evidence.attemptId + ":" + evidence.assignmentRevision}
            attemptId={evidence.attemptId} mentor/>
          <pre aria-label="已提交原始文本">{evidence.text}</pre>
          <p>
            实际辅助声明：{evidence.assistance.toolsUsed}；
            {evidence.assistance.aiUsed ? "使用AI" : "未使用AI"}；
            {evidence.assistance.helpNotes}；
            {evidence.assistance.elapsedMinutes ?? "未知"}分钟；来源
            {evidence.assistance.sourceKind}
          </p>
          {evidence.historicalOnly && (
            <p>条件已更新。本次反馈只写入该原提交的历史。</p>
          )}
          <p>固定原件校验：{evidence.evidenceDigest}</p>
          <fieldset disabled={!enabled}>
            <legend>本次判断实际依据（仅限这份提交）</legend>
            {evidence.text && (
              <label>
                <input
                  type="checkbox"
                  checked={textRef}
                  onChange={(e) => setTextRef(e.target.checked)}
                />
                引用已提交原始文本
              </label>
            )}
            <ul>
              {evidence.files.map((f) => (
                <li key={f.id}>
                  <a
                    href={
                      "/api/mentor/reviews/" +
                      evidence.attemptId +
                      "/files/" +
                      f.id
                    }
                  >
                    下载分配原始附件：{f.name}
                  </a>
                  <p>
                    {f.size}字节 · SHA-256 {f.sha256}
                  </p>
                  <label>
                    <input
                      type="checkbox"
                      checked={fileRefs.includes(f.id)}
                      onChange={(e) =>
                        setFileRefs((v) =>
                          e.target.checked
                            ? [...v, f.id]
                            : v.filter((x) => x !== f.id),
                        )
                      }
                    />
                    引用附件 {f.name}
                  </label>
                </li>
              ))}
            </ul>
            {evidence.links.map((l, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={linkRefs.includes(i)}
                  onChange={(e) =>
                    setLinkRefs((v) =>
                      e.target.checked ? [...v, i] : v.filter((x) => x !== i),
                    )
                  }
                />
                引用说明外链：{l.description} · {l.url}
                （仅地址，不保证长期可用）
              </label>
            ))}
          </fieldset>
          <fieldset disabled={!enabled}>
            <legend>追加人工结论或纠错</legend>
            <label>
              本次结论
              <select
                value={result}
                onChange={(e) => setResult(e.target.value as ReviewResult)}
              >
                {evidence.allowedResults.map((r) => (
                  <option key={r} value={r}>
                    {reviewResultLabels[r]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              向本人公开的反馈
              <textarea
                maxLength={6000}
                value={feedback}
                onChange={(e) => {
                  setFeedback(e.target.value);
                  dirty.current = true;
                }}
              />
            </label>
            <p>公开反馈不附教师受限原件；内部讨论请写入内部备注。</p>
            <label>
              内部备注（不向学员或本人导出提供）
              <textarea
                maxLength={6000}
                value={internal}
                onChange={(e) => {
                  setInternal(e.target.value);
                  dirty.current = true;
                }}
              />
            </label>
            <label>
              判断或纠正理由
              <textarea
                maxLength={2000}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  dirty.current = true;
                }}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              已核对所选原件及固定标准，确认追加人工结论
            </label>
            <button
              disabled={
                !feedback.trim() ||
                !reason.trim() ||
                !confirmed ||
                !(textRef || fileRefs.length || linkRefs.length)
              }
              onClick={() =>
                void io.act(async () => {
                  await io.write("/api/mentor/reviews/" + evidence.attemptId, {
                    requestId: crypto.randomUUID(),
                    expectedRevision: evidence.revision,
                    assignmentRevision: evidence.assignmentRevision,
                    result,
                    publicFeedback: feedback,
                    internalNote: internal,
                    reason,
                    evidenceRefs: [
                      ...(textRef
                        ? [
                            {
                              kind: "text",
                              start: 0,
                              end: Array.from(evidence.text).length,
                            },
                          ]
                        : []),
                      ...fileRefs.map((fileId) => ({ kind: "file", fileId })),
                      ...linkRefs.map((index) => ({ kind: "link", index })),
                    ],
                    supersedesId: evidence.headId,
                    confirm: "CONFIRM_EVIDENCE_BASED_REVIEW",
                  });
                  await open(evidence.attemptId);
                  await query();
                  io.setNotice("人工结论已追加；原反馈和原件保留。");
                })
              }
            >
              确认并追加人工结论
            </button>
          </fieldset>
          {latest && (
            <aside aria-label="服务器最新评价">
              <p>
                服务器评价修订：{latest.revision}，当前编辑仍基于：
                {evidence.revision}
              </p>
              <p>{latest.feedback.map((f) => f.publicFeedback).join("；")}</p>
              <button
                disabled={!enabled}
                onClick={() => {
                  setEvidence(latest);
                  setLatest(null);
                }}
              >
                核对后采用最新评价修订，保留填写
              </button>
            </aside>
          )}
          <h3>此提交的复核历史</h3>
          <ol>
            {evidence.feedback.map((f) => (
              <li key={f.id}>
                <p>
                  {reviewResultLabels[f.result]} · {f.method} · {f.createdAt}
                </p>
                <p>{f.publicFeedback}</p>
                <p>理由：{f.reason}</p>
                <p>内部备注：{f.internalNote}</p>
                <p>
                  {f.valid ? "历史记录保留" : "已失效历史记录"}
                  {f.supersedesId ? " · 纠正前记录" + f.supersedesId : ""}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <button disabled={io.busy} onClick={() => void io.act(query)}>
        查询服务器队列与结论
      </button>
      {io.pending && (
        <button
          disabled={io.busy}
          onClick={() =>
            void io.act(async () => {
              await io.retry();
              if (selected.current) await open(selected.current);
              await query();
              io.setNotice("已确认同一人工结论请求。");
            })
          }
        >
          查询后确认重试同一人工请求
        </button>
      )}
      {io.notice && <p role="status">{io.notice}</p>}
    </main>
  );
}
