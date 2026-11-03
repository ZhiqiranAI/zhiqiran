import { useState } from "react";
import type { PracticePerformance, PracticeReport, PracticeSession } from "../../../packages/core/src/courses/practice-session";
import { useReviewIO } from "./review-io";

type Summary = Pick<PracticeSession, "id" | "mode"> & { createdAt: string };
const modeLabels = { diagnostic: "入学诊断", random: "随机练习", chapter: "课节练习", focused: "考点专项" };

export function PracticeSessionPanel({ enrollmentId, lessons }: {
  enrollmentId: string;
  lessons: { id: string; title: string }[];
}) {
  const [csrf, setCsrf] = useState("");
  const [list, setList] = useState<Summary[]>([]);
  const [mode, setMode] = useState<PracticeSession["mode"]>("diagnostic");
  const [target, setTarget] = useState("");
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [report, setReport] = useState<PracticeReport | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const io = useReviewIO(csrf);
  const url = "/api/learner/courses/adp-fde/prerequisites?practice=1&context=" +
    encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId }));
  const question = session?.questions[session.answered];
  async function refresh() {
    const data = await io.read<{ practice: Summary[]; csrfToken: string }>(url);
    setList(data.practice);
    setCsrf(data.csrfToken);
  }
  function show(next: PracticeSession) {
    setSession(next);
    setReport(null);
    setSelected([]);
  }
  async function open(id: string) {
    const data = await io.read<{ practice: PracticeSession; csrfToken: string }>(url + "&session=" + encodeURIComponent(id));
    setCsrf(data.csrfToken);
    show(data.practice);
  }
  async function write(command: object) {
    show(await io.write(url, command) as unknown as PracticeSession);
    await refresh();
  }
  if (io.blocked) return <p>诊断与练习访问已停止。</p>;
  return <section aria-label="诊断与练习">
    <h2>诊断与练习</h2>
    <button disabled={io.busy} onClick={() => void io.act(refresh)}>查询本人会话</button>
    <fieldset disabled={io.busy || io.pending}>
      <label>练习方式
        <select value={mode} onChange={(e) => { setMode(e.target.value as typeof mode); setTarget(""); }}>
          {Object.entries(modeLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {mode === "chapter" && <label>课节
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">选择课节</option>
          {lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
        </select>
      </label>}
      {mode === "focused" && <label>考点 ID
        <input value={target} placeholder="kp.model-basics" onChange={(e) => setTarget(e.target.value)} />
      </label>}
      <button disabled={!csrf || (["chapter","focused"].includes(mode) && !target)}
        onClick={() => void io.act(() => write({ action: "start", sessionId: crypto.randomUUID(), mode, target: target || null }))}>
        开始新会话
      </button>
      <ul>{list.map((s) => <li key={s.id}>
        <button onClick={() => void io.act(() => open(s.id))}>{modeLabels[s.mode]} · {s.createdAt}</button>
      </li>)}</ul>
      {session && <>
        <button onClick={() => void io.act(async () => {
          setReport(null);
          setReport(await io.read<PracticeReport>(url + "&report=1&session=" + encodeURIComponent(session.id)));
        })}>查看本次表现</button>
        {report && <PracticeReportView report={report} lessons={lessons} />}
        <p>已保存 {session.answered} / {session.total} 题。每题答对得 1 分，多选须完全匹配。</p>
        {session.mode === "diagnostic" && <p>诊断全部提交后显示解析。</p>}
        {session.score !== null && <p>得分 {session.score}</p>}
        {question && <fieldset>
          <legend>{question.position}. {question.stem}</legend>
          {question.options.map((o) => <label key={o.id}>
            <input type={question.type === "single" ? "radio" : "checkbox"} name="practice-option"
              checked={selected.includes(o.id)}
              onChange={(e) => setSelected(question.type === "single" ? [o.id]
                : e.target.checked ? [...selected, o.id] : selected.filter((x) => x !== o.id))} />{o.text}
          </label>)}
          <button disabled={!selected.length} onClick={() => void io.act(() => write({
            action: "answer", sessionId: session.id, requestId: crypto.randomUUID(),
            position: question.position, selected,
          }))}>提交本题</button>
        </fieldset>}
        {session.questions.filter((q) => q.response).map((q) => <p key={q.position}>
          第 {q.position} 题 · {q.response!.correct ? "正确" : "错误"} · {q.response!.explanation}
        </p>)}
      </>}
    </fieldset>
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
      await refresh();
      show(await io.retry() as unknown as PracticeSession);
      await refresh();
    })}>查询后确认重试同一请求</button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </section>;
}


function Performance({ row }: { row: PracticePerformance }) {
  return <>{row.label} · 作答 {row.answered} · 已见作答 {row.seenAnswered}
    {row.correct !== null && <> · 答对 {row.correct}</>}
    {!row.sufficient && <> · 证据不足</>}
  </>;
}

function PracticeReportView({ report, lessons }: {
  report: PracticeReport;
  lessons: { id: string; title: string }[];
}) {
  const titles = new Map(lessons.map((lesson) => [lesson.id, lesson.title]));
  return <section aria-label="本次作答表现">
    <h3>本次作答表现</h3>
    <p>{report.first ? "首次" : "重复"} · 实际作答 {report.answered} / {report.total}
      · 已见题 {report.seen} · 至最后一次保存 {report.elapsedSeconds} 秒</p>
    <h4>知识域</h4>
    <ul>{report.domains.map((row) => <li key={row.id}><Performance row={row} /></li>)}</ul>
    <h4>考点与复习</h4>
    <ul>{report.points.map((row) => <li key={row.id}>
      <Performance row={row} />
      {row.lessonIds.filter((id) => titles.has(id)).map((id) =>
        <a key={id} href={"#lesson-" + encodeURIComponent(id)}>复习 {titles.get(id)}</a>)}
    </li>)}</ul>
  </section>;
}
