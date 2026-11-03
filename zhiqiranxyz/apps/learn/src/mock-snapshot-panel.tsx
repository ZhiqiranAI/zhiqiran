import { useState } from "react";
import { useReviewIO } from "./review-io";

import type { MockSnapshot } from "./server/mock-snapshot.server";

export function MockSnapshotPanel({ enrollmentId }: { enrollmentId: string }) {
  const [csrf, setCsrf] = useState("");
  const [snapshot, setSnapshot] = useState<MockSnapshot | null>(null);
  const io = useReviewIO(csrf);
  const url = "/api/learner/courses/adp-fde/prerequisites?practice=1&mock=1&context=" +
    encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId }));
  if (io.blocked) return <p>模考访问已停止。</p>;
  return <section aria-label="固定模考试卷">
    <h2>模考试卷</h2>
    <fieldset disabled={io.busy || io.pending}>
      {["m1", "m2"].map((paper) => <button key={paper} onClick={() => void io.act(async () => {
        setSnapshot(null);
        const data = await io.read<{ snapshot: MockSnapshot; csrfToken: string }>(url + "&paper=" + paper);
        setCsrf(data.csrfToken);
        setSnapshot(data.snapshot);
      })}>查看 {paper.toUpperCase()} 规则</button>)}
      {snapshot && <>
        <p>{snapshot.paper.toUpperCase()} · 60 题 · 90 分钟 · 100 分 · 已见题 {snapshot.seen}</p>
        <p>40 道单选，每题 1.5 分。20 道多选，每题 2 分，错选或漏选不得分。</p>
        <ul>{snapshot.domains.map((d) => <li key={d.id}>{d.label} · {d.count} 题 · {d.points} 分</li>)}</ul>
        {!snapshot.id && <button disabled={!snapshot.canStart} onClick={() => void io.act(async () => {
          setSnapshot(await io.write(url, { id: crypto.randomUUID(), paper: snapshot.paper,
            expected: snapshot.blueprintRevision }) as unknown as MockSnapshot);
        })}>开始并固定试卷</button>}
        {!snapshot.id && !snapshot.canStart && <p>当前授权剩余时间不足 90 分钟。</p>}
        {snapshot.deadline && <p>截止时间 {new Date(snapshot.deadline).toLocaleString()}</p>}
        {snapshot.questions && <ol>{snapshot.questions.map((q) => <li key={q.position}>
          {q.stem}<ul>{q.options.map((option) => <li key={option.id}>{option.text}</li>)}</ul>
        </li>)}</ol>}
      </>}
    </fieldset>
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
      setSnapshot(await io.retry() as unknown as MockSnapshot);
    })}>确认重试原开考请求</button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </section>;
}
