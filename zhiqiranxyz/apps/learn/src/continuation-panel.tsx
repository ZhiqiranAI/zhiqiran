import {
  readRecovery,
  writeRecovery,
  clearRecovery,
  type RecoveryRecord,
} from "./continuation-recovery";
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
  recoveryScope,
  selectedLesson,
}: {
  course: { subject: Pick<LearnerCourseDTO["subject"], "id">; lessons: LearnerCourseDTO["lessons"] };
  enrollmentId: string;
  recoveryScope?: string;
  selectedLesson?: string;
}) {
  const [view, setView] = useState<ContinuationView | null>(null),
    [lessonId, setLessonId] = useState(course.lessons[0]?.id ?? ""),
    [draft, setDraft] = useState<Draft>(empty),
    [revision, setRevision] = useState(0),
    [notice, setNotice] = useState(""),
    [denied, setDenied] = useState(false),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [dirty, setDirty] = useState(false),
    [sessionRevision, setSessionRevision] = useState(0),
    [conflict, setConflict] = useState(false),
    [recovery, setRecovery] = useState<RecoveryRecord | null>(null);
  const pending = useRef<string | null>(null),
    csrf = useRef(""),
    epoch = useRef(0),
    mounted = useRef(false),
    dirtyRef = useRef(false),
    checkedRecovery = useRef(false),
    revisionRef = useRef(0),
    sessionRevisionRef = useRef(0),
    restoring = useRef<RecoveryRecord | null>(null);
  revisionRef.current = revision;
  sessionRevisionRef.current = sessionRevision;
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
    if (recoveryScope) clearRecovery(sessionStorage, recoveryScope);
    setRecovery(null);
    setDenied(true);
  }
  async function load(keepDraft = false, explicit = false) {
    const token = epoch.current;
    try {
      const r = await fetch(url + (selectedLesson ? "&lessonId=" + encodeURIComponent(selectedLesson) : ""), {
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
      const currentSession = v.data.session ?? { state: "active", revision: 0 };
      window.dispatchEvent(
        new CustomEvent("learn:continuation-state", {
          detail: { enrollmentId, state: currentSession.state },
        }),
      );
      if (
        keepDraft &&
        !explicit &&
        currentSession.revision !== sessionRevisionRef.current
      )
        setConflict(true);
      if (!keepDraft || explicit) {
        setSessionRevision(currentSession.revision);
        if (explicit) setConflict(false);
      }
      if (recoveryScope && !checkedRecovery.current) {
        checkedRecovery.current = true;
        const old = readRecovery(sessionStorage, recoveryScope);
        if (old && course.lessons.some((l) => l.id === old.lessonId))
          setRecovery(old);
        else clearRecovery(sessionStorage, recoveryScope);
      }

      const saved = v.data.lessons.find(
        (l: LessonContinuation) => l.lessonId === lessonId,
      );
      if (!keepDraft || explicit) setRevision(saved?.revision ?? 0);
      if (
        keepDraft &&
        !explicit &&
        saved &&
        saved.revision !== revisionRef.current &&
        dirtyRef.current
      )
        setConflict(true);
      if (!keepDraft && (!dirtyRef.current || explicit)) {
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
  function applyRecovery(v: RecoveryRecord) {
    dirtyRef.current = true;
    setDraft(v.draft);
    setRevision(v.revision);
    setSessionRevision(v.sessionRevision);
    pending.current = v.pending;
    setUnknown(!!v.pending);
    setDirty(true);
    setRecovery(null);
    setConflict((view?.session?.revision ?? 0) !== v.sessionRevision);
  }
  useEffect(() => {
    if (restoring.current) {
      const v = restoring.current;
      restoring.current = null;
      applyRecovery(v);
      return;
    }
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
  useEffect(() => {
    if (!recoveryScope || !view || denied || (!dirty && !pending.current))
      return;
    try {
      writeRecovery(sessionStorage, {
        version: 1,
        scope: recoveryScope,
        lessonId,
        at: Date.now(),
        revision,
        sessionRevision,
        draft,
        pending: pending.current,
      });
    } catch {
      setNotice(
        "本标签页恢复副本未写入；当前填写仍在页面中，离开前请复制保留。",
      );
    }
  }, [draft, dirty, unknown, revision, sessionRevision, recoveryScope]);
  function persistPending() {
    if (!recoveryScope) return;
    try {
      writeRecovery(sessionStorage, {
        version: 1,
        scope: recoveryScope,
        lessonId,
        at: Date.now(),
        revision,
        sessionRevision,
        draft,
        pending: pending.current,
      });
    } catch {
      setNotice("恢复副本不可用，请保留当前页面。");
    }
  }
  async function queryPending() {
    if (!pending.current) return;
    const token = epoch.current;
    try {
      const id = JSON.parse(pending.current).requestId;
      const r = await fetch(
        url.replace("/continuation?", "/continuation/requests/" + id + "?"),
        { credentials: "same-origin", cache: "no-store" },
      );
      if (!mounted.current || token !== epoch.current) return;
      if ([401, 403].includes(r.status)) {
        deny();
        return;
      }
      if (!r.ok) throw Error();
      const v = (await r.json()).data;
      if (!mounted.current || token !== epoch.current) return;
      if (v.status === "applied") {
        pending.current = null;
        setUnknown(false);
        setDirty(false);
        setRecovery(null);
        if (recoveryScope) clearRecovery(sessionStorage, recoveryScope);
        await load(false, true);
        setNotice("原请求已确认成功，已读取当前账号记录；未重复提交。");
      } else
        setNotice(
          "当前未查到原请求；不推断成功或零次执行，请保留填写并确认原请求。",
        );
    } catch {
      if (mounted.current && token === epoch.current)
        setNotice("原请求结果仍未知，填写保留，请稍后查询。");
    }
  }
  function edit(p: Partial<Draft>) {
    if (unknown || busy) return;
    setDraft((v) => ({ ...v, ...p }));
    setDirty(true);
  }
  async function save(action: "save" | "pause" | "resume" = "save") {
    if (
      busy ||
      denied ||
      (!pending.current && action !== "resume" && !lesson?.study?.fingerprint)
    )
      return;
    setBusy(true);
    const token = epoch.current;
    pending.current ??= JSON.stringify(
      action === "resume"
        ? {
            action,
            requestId: crypto.randomUUID(),
            expectedSessionRevision: sessionRevision,
          }
        : {
            action,
            expectedSessionRevision: sessionRevision,
            requestId: crypto.randomUUID(),
            lessonId,
            expectedRevision: revision,
            fingerprint: lesson?.study?.fingerprint,
            ...draft,
          },
    );
    persistPending();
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
          if (r.status === 409) setConflict(true);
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
      const checkpoint =
        JSON.parse(pending.current ?? "{}").lessonId !== undefined;
      pending.current = null;
      setUnknown(false);
      if (checkpoint) setDirty(false);
      if (v.revision !== undefined) setRevision(v.revision);
      setSessionRevision(v.session?.revision ?? sessionRevision);
      setConflict(false);
      setRecovery(null);
      if (recoveryScope && (checkpoint || !dirtyRef.current))
        clearRecovery(sessionStorage, recoveryScope);
      setNotice(
        v.action === "pause"
          ? "已保存并暂停；没有制造欠课或失败。"
          : v.action === "resume"
            ? "账号续学已恢复，原草稿和待办保留。"
            : "已保存到本人账号；阅读、播放与准备状态不计任务达标。",
      );
      await load(true, true);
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
  const completion = view?.completion,
    paused = view?.session?.state === "paused";
  return (
    <section className="continuation-panel" aria-label="账号续学与本轮任务">
      <h2>账号续学与本轮任务</h2>
      <p>
        接触记录、任务结果和复测分别保存；不宣称掌握，不颁发证书。草稿尚未提交评价。
      </p>
      {recovery && (
        <aside aria-label="本标签页中断恢复">
          <p>
            本标签页有中断填写，24小时内可恢复。先核对当前账号记录，不自动提交。
          </p>
          <button
            disabled={dirty || busy || unknown}
            onClick={() => {
              const v = recovery;
              if (v.lessonId === lessonId) applyRecovery(v);
              else {
                restoring.current = v;
                setLessonId(v.lessonId);
              }
            }}
          >
            恢复中断填写（不提交）
          </button>
          <button
            disabled={unknown || busy}
            onClick={() => {
              if (recoveryScope) clearRecovery(sessionStorage, recoveryScope);
              setRecovery(null);
            }}
          >
            丢弃本标签页恢复副本
          </button>
        </aside>
      )}
      {!view && <button onClick={() => void load()}>读取本人账号记录</button>}
      {view && (
        <>
          <p role="status">
            {paused
              ? "账号续学已暂停；原记录和待办保留，不计欠课或失败。"
              : "账号续学进行中。"}{" "}
            状态修订 {view.session?.revision ?? 0}
          </p>
          {conflict && (
            <p role="alert">
              另一设备或页面已保存新修订；当前填写保留。请比较账号记录后明确选择。
            </p>
          )}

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
            disabled={
              unknown ||
              busy ||
              paused ||
              recovery !== null ||
              lesson?.study?.status !== "ready"
            }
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
              busy ||
              recovery !== null ||
              !csrf.current ||
              (!unknown && (paused || conflict)) ||
              lesson?.study?.status !== "ready"
            }
            onClick={() => void save()}
          >
            {unknown ? "确认原保存请求" : "保存阅读、播放与草稿"}
          </button>
          {unknown && (
            <button disabled={busy} onClick={() => void queryPending()}>
              查询原保存结果（不提交）
            </button>
          )}
          {!unknown && (
            <button
              disabled={busy || recovery !== null || conflict}
              onClick={() => void save(paused ? "resume" : "pause")}
            >
              {paused ? "恢复账号续学" : "保存并暂停账号续学"}
            </button>
          )}
          {(conflict || dirty) && (
            <details>
              <summary>查看账号最新记录以比较</summary>
              <pre>
                {view.lessons.find((l) => l.lessonId === lessonId)?.draft ??
                  "本课节尚无账号草稿"}
              </pre>
            </details>
          )}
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
              setConflict(false);
              setSessionRevision(view.session?.revision ?? 0);
              if (recoveryScope) clearRecovery(sessionStorage, recoveryScope);
            }}
          >
            放弃本页未保存填写
          </button>
          <button
            disabled={unknown || busy || dirty || paused || recovery !== null}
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
