import { useState } from "react";
import { useReviewIO } from "./review-io";
import type { MockSnapshot } from "./server/mock-snapshot.server";

const states = {
  open: "作答中",
  valid: "已交卷",
  interrupted: "已中止",
  pending_review: "事件顺序待核对",
  invalidated: "成绩已撤销有效性",
};

export function MockSnapshotPanel({ enrollmentId }: { enrollmentId: string }) {
  const [csrf, setCsrf] = useState("");
  const [snapshot, setSnapshot] = useState<MockSnapshot | null>(null);
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const io = useReviewIO(csrf);
  const url = "/api/learner/courses/adp-fde/prerequisites?practice=1&mock=1&context=" +
    encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId }));
  const storageKey = "learn.mock.last:" + enrollmentId;

  function apply(next: MockSnapshot) {
    setSnapshot(next);
    setDraft(next.answers ?? {});
    if (next.outcome === "conflict") io.setNotice("服务器已有较新答案。已载入确认版本，请核对后再作答。");
    if (next.outcome === "closed") io.setNotice("本次未保存或手动交卷。请查看服务器确认的状态。");
  }
  async function read(query: string) {
    const data = await io.read<{ snapshot: MockSnapshot; csrfToken: string }>(url + query);
    setCsrf(data.csrfToken);
    apply(data.snapshot);
  }
  async function write(body: object) {
    apply(await io.write(url, body) as unknown as MockSnapshot);
  }
  if (io.blocked) return <p>模考访问已停止。</p>;
  const dirty = Object.keys(draft).some((key) =>
    JSON.stringify(draft[key]) !== JSON.stringify(snapshot?.answers?.[key] ?? []));
  return <section id="certification-mock" aria-label="固定模考试卷">
    <h2>模考试卷</h2>
    <a href="/learn/assessments">本人模考历史</a>
    <fieldset disabled={io.busy || io.pending}>
      {["m1", "m2"].map((paper) => <button key={paper} onClick={() =>
        void io.act(() => read("&paper=" + paper))}>查看 {paper.toUpperCase()} 规则</button>)}
      <button onClick={() => void io.act(async () => {
        const id = localStorage.getItem(storageKey);
        if (!id) { io.setNotice("此浏览器没有上次模考的记录。"); return; }
        await read("&session=" + encodeURIComponent(id));
      })}>恢复或查询上次模考</button>
      {snapshot && <>
        <p>{snapshot.paper.toUpperCase()} · 60 题 · 90 分钟 · 100 分 · 已见题 {snapshot.seen}</p>
        <p>40 道单选，每题 1.5 分。20 道多选，每题 2 分，错选或漏选不得分。</p>
        <ul>{snapshot.domains.map((d) => <li key={d.id}>{d.label} · {d.count} 题 · {d.points} 分</li>)}</ul>
        {!snapshot.id && <button disabled={!snapshot.canStart} onClick={() => void io.act(async () => {
          const id = crypto.randomUUID();
          localStorage.setItem(storageKey, id);
          await write({ id, paper: snapshot.paper, expected: snapshot.blueprintRevision });
        })}>开始并固定试卷</button>}
        {!snapshot.id && !snapshot.canStart && <p>当前授权剩余时间不足 90 分钟。</p>}
        {snapshot.deadline && <p>截止时间 {new Date(snapshot.deadline).toLocaleString()}。退出和断线期间计时继续。</p>}
        {snapshot.validity && <p>{states[snapshot.validity]}</p>}
        {snapshot.id && snapshot.validity !== "open" &&
          <a href={"/learn/assessments/" + encodeURIComponent(snapshot.id) + "/report"}>查看模考报告</a>}
        {snapshot.closeReason === "timeout" && <p>系统按截止时已保存的答案交卷。</p>}
        {snapshot.scoreUnits !== null && <p>得分 {snapshot.scoreUnits / snapshot.rules.unitsPerPoint} / 100</p>}
        {snapshot.questions && <ol>{snapshot.questions.map((q) => {
          const saved = snapshot.answers?.[q.position] ?? [];
          const selected = draft[q.position] ?? saved;
          const changed = JSON.stringify(saved) !== JSON.stringify(selected);
          return <li key={q.position}><fieldset>
            <legend>{q.position}. {q.stem}</legend>
            {q.options.map((option) => <label key={option.id}>
              <input type={q.type === "single" ? "radio" : "checkbox"} name={"mock-" + q.position}
                checked={selected.includes(option.id)} onChange={(event) => {
                  const next = q.type === "single" ? [option.id] : event.target.checked
                    ? [...selected, option.id].sort() : selected.filter((id) => id !== option.id);
                  setDraft({ ...draft, [q.position]: next });
                }} />{option.text}
            </label>)}
            <button disabled={selected.length === 0} onClick={() => setDraft({ ...draft, [q.position]: [] })}>清空</button>
            <button disabled={!changed} onClick={() => void io.act(async () => {
              const next = await io.write(url, { action: "save", id: snapshot.id, expected: snapshot.answerRevision,
                position: q.position, selected }) as unknown as MockSnapshot;
              apply(next);
              if (next.outcome === "confirmed") {
                setDraft({ ...draft, [q.position]: next.answers?.[q.position] ?? [] });
                io.setNotice("服务器已确认保存本题。");
              }
            })}>保存本题</button>
          </fieldset></li>;
        })}</ol>}
        {snapshot.questions && <button disabled={dirty} onClick={() => void io.act(() =>
          write({ action: "submit", id: snapshot.id, expected: snapshot.answerRevision }))}>确认交卷</button>}
        {snapshot.questions && dirty && <p>请先保存改动再交卷。</p>}
      </>}
    </fieldset>
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
      apply(await io.retry() as unknown as MockSnapshot);
    })}>确认重试原请求</button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </section>;
}
