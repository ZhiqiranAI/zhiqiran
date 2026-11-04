import { QuestionFeedback } from "./certification-feedback";
import { AssessmentRemediationPanel } from "./assessment-remediation-panel";
import { useEffect, useState } from "react";
import { CourseAccessBoundary } from "./course-access-boundary";
import { useReviewIO } from "./review-io";
import type { MockHistoryEntry, MockReport, MockReview } from "./server/mock-report.server";

const endpoint = "/api/learner/assessments";
const historyPath = "/learn/assessments";
const status = {
  open: "作答中", valid: "已交卷", interrupted: "已中止",
  pending_review: "事件顺序待核对", invalidated: "成绩已撤销有效性",
};
const labels: Record<string, string> = { single: "单选", multiple: "多选" };
const reportUrl = (id: string) => endpoint + "?attempt=" + encodeURIComponent(id);
const reportPath = (id: string) => historyPath + "/" + encodeURIComponent(id) + "/report";
async function recheck() {
  // The boundary remounts the reader; only the summary is fetched automatically.
}
const score = (report: MockReport) => report.scoreUnits !== undefined && report.unitsPerPoint
  ? report.scoreUnits / report.unitsPerPoint : null;

export function MockReports({ attemptId }: { attemptId?: string }) {
  return <CourseAccessBoundary recheck={recheck} label="正在重新确认模考报告权限…">
    <MockReportsReader attemptId={attemptId} />
  </CourseAccessBoundary>;
}

function MockReportsReader({ attemptId }: { attemptId?: string }) {
  const [data, setData] = useState<MockReport | MockHistoryEntry[] | null>(null);
  const [csrf, setCsrf] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState<MockReview | null>(null);
  const [wrongOnly, setWrongOnly] = useState(true);
  const [compare, setCompare] = useState<MockReport[] | null>(null);
  const [pair, setPair] = useState({ m1: "", m2: "" });
  const [drill, setDrill] = useState<{ sessionId: string; enrollmentId: string } | null>(null);
  const io = useReviewIO(csrf);
  const url = attemptId ? reportUrl(attemptId) : endpoint;
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(url, { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          setError(response.status === 401 ? "请先登录。" : "当前报告不可访问。");
          return;
        }
        const { data: body } = await response.json();
        if (!controller.signal.aborted) {
          setData(body.report);
          setCsrf(body.csrfToken);
        }
      } catch {
        if (!controller.signal.aborted) setError("报告暂时无法读取，请刷新重试。");
      }
    })();
    return () => controller.abort();
  }, [url]);

  async function readReview() {
    setReview(await io.read<{ report: MockReview }>(url + "&review=1").then((r) => r.report));
  }
  function writeResult(result: Awaited<ReturnType<typeof io.write>>) {
    if (typeof result.sessionId === "string" && typeof result.enrollmentId === "string")
      setDrill({ sessionId: result.sessionId, enrollmentId: result.enrollmentId });
  }

  if (io.blocked) return <main>
    <p role="status">访问已变化，受限内容已遮蔽。</p><a href={attemptId ? reportPath(attemptId) : historyPath}>重新读取摘要</a>
  </main>;
  if (!data) return <main>
    <h1>模考记录</h1>
    <p role="status">{error || "正在读取本人记录…"}</p>
    {error && <a href={"/auth/login?returnTo=" + encodeURIComponent(attemptId ? reportPath(attemptId) : historyPath)}>登录</a>}
  </main>;
  if (Array.isArray(data)) return <main>
    <h1>本人模考历史</h1>
    <a href="/workspace/courses">返回自学课程</a>
    {!data.length && <p>暂无模考记录。</p>}
    <ul>{data.map((entry) => <li key={entry.id}>
      <a href={reportPath(entry.id)}>{entry.paper.toUpperCase()} · {entry.repeated ? "复做" : "首次"}
        {" · "}{new Date(entry.startedAt).toLocaleString()} · 已见 {entry.seen} 题</a>
    </li>)}</ul>
    {data.some((entry) => entry.paper === "m1") && data.some((entry) => entry.paper === "m2") && <>
      <h2>两卷成绩对照</h2>
      {(["m1", "m2"] as const).map((paper) => <label key={paper}>{paper.toUpperCase()}
        <select value={pair[paper]} onChange={(event) => {
          setPair({ ...pair, [paper]: event.target.value });
          setCompare(null);
        }}>
          <option value="">选择记录</option>
          {data.filter((entry) => entry.paper === paper).map((entry) =>
            <option value={entry.id} key={entry.id}>{new Date(entry.startedAt).toLocaleString()}
              {" · "}{entry.repeated ? "复做" : "首次"}</option>)}
        </select>
      </label>)}
      <button disabled={io.busy || !pair.m1 || !pair.m2} onClick={() => void io.act(async () => {
        const reports = await Promise.all([pair.m1, pair.m2].map((id) =>
          io.read<{ report: MockReport }>(reportUrl(id)).then((r) => r.report)));
        setCompare(reports);
      })}>对照成绩</button>
      {compare && <ul>{compare.map((report) => <li key={report.id}>
        {report.paper.toUpperCase()} · {score(report) ?? "暂无有效成绩"}
        {report.elapsedSeconds !== undefined && <> · {report.elapsedSeconds} 秒</>} · 已见 {report.seen} 题
      </li>)}</ul>}
      <p>对照仅描述两次作答表现。试卷内容和已见题可能不同，分数变化无法单独判断能力增长。</p>
    </>}
    {io.notice && <p role="status">{io.notice}</p>}
  </main>;

  const totalScore = score(data);
  const context = review && encodeURIComponent(JSON.stringify({ kind: "self_paced", enrollmentId: review.enrollmentId }));
  const course = context && "/learn/courses/adp-fde?context=" + context;
  return <main>
    <h1>{data.paper.toUpperCase()} 模考报告</h1>
    <p><a href={historyPath}>本人模考历史</a>{" · "}<a href="/workspace/courses">返回自学课程</a></p>
    <p>{data.repeated ? "复做" : "首次"} · 已见题 {data.seen} / 60 · 试卷版本 {data.blueprintRevision}
      {" · "}{data.validity && status[data.validity]}</p>
    {totalScore !== null && <>
      <p>得分 {totalScore} / {(data.maxUnits ?? 200) / (data.unitsPerPoint ?? 2)}
        {" · "}实际作答 {data.answered} / 60 · 用时 {data.elapsedSeconds} 秒
        {" · "}{data.closeReason === "timeout" ? "到期交卷" : "手动交卷"}</p>
      <p>80 分为站内复习建议线。实践能力按独立证据评定。</p>
      {([["知识域", data.domains], ["题型", data.types]] as const).map(([title, rows]) =>
        <section key={title}><h2>{title}</h2><ul>{rows?.map((row) =>
          <li key={row.id}>{row.label ?? labels[row.id]} · 作答 {row.answered} / {row.total}
            {" · "}答对 {row.correct} · 得分 {row.units / (data.unitsPerPoint ?? 2)} / {row.maximum / (data.unitsPerPoint ?? 2)}</li>)}</ul></section>)}
    </>}
    {data.reviewAllowed && <button disabled={io.busy || io.pending} onClick={() => void io.act(readReview)}>读取本人题目复盘</button>}
    <QuestionFeedback key={data.id} sourceKind="mock" sourceId={data.id} csrf={csrf}
      positions={data.reviewAllowed ? review?.items.map((item) => item.position) ?? [] : []} />
    {data.reviewAllowed && <AssessmentRemediationPanel source={data.id} />}
    {!data.reviewAllowed && <p>本次记录当前不开放题面或解析。</p>}
    {review && <section aria-label="题目复盘">
      <h2>题目复盘</h2>
      <a href={course + "#certification-mock"}>返回课程选择试卷复做</a>
      <label><input type="checkbox" checked={wrongOnly} onChange={(event) => setWrongOnly(event.target.checked)} />只看错题和空答</label>
      {drill && <p><a href={course + "&practiceSession=" + encodeURIComponent(drill.sessionId) + "#certification-practice"}>打开已创建的练习池复练</a></p>}
      {wrongOnly && review.items.every((item) => item.correct) && <p>本次没有错题或空答。</p>}
      <ol>{review.items.filter((item) => !wrongOnly || !item.correct).map((item) =>
        <li value={item.position} key={item.position}>
          <h3>{item.stem}</h3>
          <ul>{item.options.map((option) => <li key={option.id}>{option.id} · {option.text}</li>)}</ul>
          <p>{item.pointId} · {item.correct ? "正确" : item.selected.length ? "错误" : "空答"}</p>
          <p>我的作答 {item.selected.join("、") || "空答"} · 正确答案 {item.answer.join("、")}</p>
          <p>{item.explanation}</p>
          {item.canDrill && <button disabled={io.busy || io.pending} onClick={() => void io.act(async () => {
            writeResult(await io.write(url, { action: "drill", position: item.position, sessionId: crypto.randomUUID() }));
          })}>从练习池同考点复练</button>}
          <ul>{item.lessonIds.map((lessonId) => {
            const saved = review.favoriteLessonIds.includes(lessonId);
            return <li key={lessonId}>
              <a href={course + "#lesson-" + encodeURIComponent(lessonId)}>复习 {lessonId}</a>
              <button disabled={io.busy || io.pending} onClick={() => void io.act(async () => {
                await io.write(url, { action: "favorite", position: item.position, lessonId, enabled: !saved });
                await readReview();
              })}>{saved ? "取消收藏课节" : "收藏课节"}</button>
            </li>;
          })}</ul>
        </li>)}</ol>
    </section>}
    {io.pending && <button disabled={io.busy} onClick={() => void io.act(async () => {
      writeResult(await io.retry());
      await readReview();
    })}>确认重试原请求</button>}
    {io.notice && <p role="status">{io.notice}</p>}
  </main>;
}
