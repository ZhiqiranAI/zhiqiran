import { useEffect, useRef, useState } from "react";
import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import type {
  ContinuationView,
  LessonContinuation,
} from "../../../packages/core/src/courses/continuation";
type Draft = {
  readingBlockId: string | null;
  positionMs: number | null;
  draft: string;
  preparation: LessonContinuation["preparation"];
};
const empty = (): Draft => ({
  readingBlockId: null,
  positionMs: null,
  draft: "",
  preparation: "not_started",
});
function toDraft(v: LessonContinuation | undefined): Draft {
  return v
    ? {
        readingBlockId: v.readingBlockId,
        positionMs: v.positionMs,
        draft: v.draft,
        preparation: v.preparation,
      }
    : empty();
}
export function ContinuationPanel({
  course,
  enrollmentId,
}: {
  course: LearnerCourseDTO;
  enrollmentId: string;
}) {
  const [view, setView] = useState<ContinuationView | null>(null),
    [lessonId, setLessonId] = useState(course.lessons[0]?.id ?? ""),
    [draft, setDraft] = useState<Draft>(empty),
    [revision, setRevision] = useState(0),
    [notice, setNotice] = useState(""),
    [denied, setDenied] = useState(false),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [dirty, setDirty] = useState(false);
  const pending = useRef<string | null>(null),
    csrf = useRef(""),
    epoch = useRef(0),
    mounted = useRef(false),
    dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const url =
      "/api/learner/courses/" +
      encodeURIComponent(course.subject.id) +
      "/continuation?enrollmentId=" +
      encodeURIComponent(enrollmentId),
    lesson = course.lessons.find((l) => l.id === lessonId);
  function deny() {
    epoch.current++;
    pending.current = null;
    csrf.current = "";
    setView(null);
    setDraft(empty());
    setDirty(false);
    setUnknown(false);
    setDenied(true);
  }
  async function load(keepDraft = false, explicit = false) {
    const token = epoch.current;
    try {
      const r = await fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!mounted.current || token !== epoch.current) return;
      if ([401, 403].includes(r.status)) {
        deny();
        return;
      }
      if (!r.ok) throw Error();
      const v = await r.json();
      if (!mounted.current || token !== epoch.current) return;
      if (csrf.current && csrf.current !== v.data.csrfToken) {
        deny();
        return;
      }
      csrf.current = v.data.csrfToken;
      setView(v.data);
      const saved = v.data.lessons.find(
        (l: LessonContinuation) => l.lessonId === lessonId,
      );
      if (!keepDraft || explicit) setRevision(saved?.revision ?? 0);
      if (!keepDraft && !dirtyRef.current) {
        setDraft(toDraft(saved));
      }
      return v.data as ContinuationView;
    } catch {
      if (mounted.current && token === epoch.current)
        setNotice("账号记录读取未完成；填写保留，请重试查询。");
    }
  }
  useEffect(() => {
    mounted.current = true;
    void load();
    const timer = setInterval(() => void load(true), 3000);
    return () => {
      mounted.current = false;
      epoch.current++;
      clearInterval(timer);
    };
  }, [url, lessonId]);
  useEffect(() => {
    const saved = view?.lessons.find((l) => l.lessonId === lessonId);
    setRevision(saved?.revision ?? 0);
    setDraft(toDraft(saved));
    setDirty(false);
  }, [lessonId]);
  useEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      if (dirtyRef.current || pending.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    function event(e: Event) {
      const d = (e as CustomEvent).detail;
      if (
        !denied &&
        d?.lessonId === lessonId &&
        Number.isFinite(d.positionMs) &&
        !pending.current
      ) {
        setDraft((v) => ({ ...v, positionMs: Math.floor(d.positionMs) }));
        setDirty(true);
      }
    }
    window.addEventListener("beforeunload", unload);
    window.addEventListener("learn:position", event);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("learn:position", event);
    };
  }, [lessonId, denied]);
  function edit(p: Partial<Draft>) {
    if (unknown || busy) return;
    setDraft((v) => ({ ...v, ...p }));
    setDirty(true);
  }
  async function save() {
    if (!lesson?.study?.fingerprint || busy || denied) return;
    setBusy(true);
    const token = epoch.current;
    pending.current ??= JSON.stringify({
      requestId: crypto.randomUUID(),
      lessonId,
      expectedRevision: revision,
      fingerprint: lesson.study.fingerprint,
      ...draft,
    });
    try {
      const r = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": csrf.current,
        },
        body: pending.current,
      });
      if (!mounted.current || token !== epoch.current) return;
      if ([401, 403].includes(r.status)) {
        deny();
        return;
      }
      if (!r.ok) {
        if (r.status >= 500) {
          setUnknown(true);
          setNotice("保存结果未知；保留填写，只能确认原请求。");
        } else {
          pending.current = null;
          setUnknown(false);
          setNotice(
            r.status === 409
              ? "修订冲突，填写保留；读取最新修订后再明确保存。"
              : "未通过当前内容或字段校验，填写保留。",
          );
        }
        return;
      }
      const v = (await r.json()).data;
      if (!mounted.current || token !== epoch.current) return;
      pending.current = null;
      setUnknown(false);
      setDirty(false);
      setRevision(v.revision);
      setNotice("已保存到本人账号；阅读、播放与准备状态不计任务达标。");
      await load(true);
    } catch {
      if (mounted.current && token === epoch.current) {
        setUnknown(true);
        setNotice("保存结果未知；保留填写，只能确认原请求。");
      }
    } finally {
      if (mounted.current && token === epoch.current) setBusy(false);
    }
  }
  if (denied)
    return (
      <section role="status">
        账号或授权已变化，已清除私有草稿；请重新登录进入。
      </section>
    );
  const completion = view?.completion;
  return (
    <section className="continuation-panel" aria-label="账号续学与本轮任务">
      <h2>账号续学与本轮任务</h2>
      <p>
        接触记录、任务结果和复测分别保存；不宣称掌握，不颁发证书。草稿尚未提交评价。
      </p>
      {!view && <button onClick={() => void load()}>读取本人账号记录</button>}
      {view && (
        <>
          <label>
            续学课节
            <select
              aria-label="续学课节"
              disabled={dirty || unknown || busy}
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
            >
              {course.lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>
          <fieldset
            disabled={unknown || busy || lesson?.study?.status !== "ready"}
          >
            <legend>接触与本人准备</legend>
            <label>
              阅读位置
              <select
                aria-label="阅读位置"
                value={draft.readingBlockId ?? ""}
                onChange={(e) =>
                  edit({ readingBlockId: e.target.value || null })
                }
              >
                <option value="">未记录</option>
                {draft.readingBlockId &&
                  !lesson?.blocks.some(
                    (b) => b.id === draft.readingBlockId,
                  ) && (
                    <option value={draft.readingBlockId}>
                      原定位已移除，请重新选择
                    </option>
                  )}
                {lesson?.blocks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </label>
            <p>
              账号播放位置：
              {draft.positionMs === null
                ? "未记录"
                : (draft.positionMs / 1000).toFixed(1) + " 秒"}
              。播放更新后需明确保存到账号。
            </p>
            <button onClick={() => edit({ positionMs: null })}>
              清除播放定位
            </button>
            <label>
              课节个人草稿
              <textarea
                aria-label="课节个人草稿"
                maxLength={20000}
                value={draft.draft}
                onChange={(e) => edit({ draft: e.target.value })}
              />
            </label>
            <label>
              本人准备状态
              <select
                aria-label="本人准备状态"
                value={draft.preparation}
                onChange={(e) =>
                  edit({ preparation: e.target.value as Draft["preparation"] })
                }
              >
                <option value="not_started">未准备</option>
                <option value="drafting">准备中</option>
                <option value="ready_to_submit">准备提交（尚未提交）</option>
              </select>
            </label>
          </fieldset>
          <button
            disabled={
              busy || !csrf.current || lesson?.study?.status !== "ready"
            }
            onClick={() => void save()}
          >
            {unknown ? "确认原保存请求" : "保存阅读、播放与草稿"}
          </button>
          <button
            disabled={busy || unknown}
            onClick={() => void load(true, true)}
          >
            读取最新修订，保留填写
          </button>
          <button
            disabled={busy || unknown}
            onClick={() => {
              const v = view.lessons.find((l) => l.lessonId === lessonId);
              setDraft(toDraft(v));
              setRevision(v?.revision ?? 0);
              setDirty(false);
            }}
          >
            放弃本页未保存填写
          </button>
          <button
            disabled={unknown || busy || dirty}
            onClick={() => {
              const saved = view.lessons.find((l) => l.lessonId === lessonId);
              if (
                saved?.readingBlockId &&
                lesson?.blocks.some((b) => b.id === saved.readingBlockId)
              ) {
                location.hash = encodeURIComponent(saved.readingBlockId);
              }
              if (
                saved?.positionMs !== null &&
                saved?.positionMs !== undefined &&
                lesson?.study?.video &&
                saved.positionMs < lesson.study.video.durationMs
              )
                window.dispatchEvent(
                  new CustomEvent("learn:resume", {
                    detail: { lessonId, positionMs: saved.positionMs },
                  }),
                );
              setNotice(
                "已定位当前可达的账号记录；原定位移除或超出当前媒体时长时不跳转。",
              );
            }}
          >
            从账号保存位置继续
          </button>
          <p>
            修订 {revision} · {dirty ? "待保存" : "当前填写已确认或未修改"}
          </p>
          {completion && (
            <>
              <h3>本轮课程任务</h3>
              <p role="status">
                {completion.status !== "ready"
                  ? "完成条件未配置或变更待校验；暂不判断本轮完成。"
                  : completion.courseTasksComplete
                    ? "本轮课程任务完成"
                    : "本轮课程任务尚未完成"}
              </p>
              <ul>
                {completion.required.map((t) => (
                  <li key={t.id}>
                    {t.title}（
                    {t.kind === "mentor"
                      ? "指定人工确认"
                      : t.kind === "submission"
                        ? "提交契约"
                        : "规则结果"}
                    ）：{t.satisfied ? "已满足" : "待补练习或确认"}
                  </li>
                ))}
              </ul>
              <h3>复测待办</h3>
              {completion.retests.length ? (
                <ul>
                  {completion.retests.map((t) => (
                    <li key={t.id}>
                      {t.title}：{t.satisfied ? "已记录本轮复测结果" : "待复测"}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>未配置复测；不视作已复测。</p>
              )}
              <details>
                <summary>
                  此前任务结果记录（最近100条，全部记录可由本人导出）
                </summary>
                <ul>
                  {completion.history.map((h) => (
                    <li key={h.receiptId}>
                      {h.taskId} · {h.result} ·{" "}
                      {h.revoked ? "已撤回" : "保留原记录"}
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
