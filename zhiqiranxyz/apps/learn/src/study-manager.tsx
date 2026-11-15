import { useRef, useState } from "react";
import type { createStudy } from "./server/study.server";
import type { StudyVideoManagement } from "../../../packages/core/src/courses/study-video";
import { StudyVideoManager } from "./study-video-manager";
type Data = Awaited<ReturnType<ReturnType<typeof createStudy>["admin"]>> & {
  csrfToken: string;
  media: StudyVideoManagement;
};
export function StudyManager({ data }: { data: Data }) {
  const [selected, setSelected] = useState(data.lessons[0]?.lessonId ?? ""),
    [draft, setDraft] = useState(""),
    [notice, setNotice] = useState(""),
    [current, setCurrent] = useState(data),
    [busy, setBusy] = useState(false),
    [denied, setDenied] = useState(false),
    pending = useRef<unknown>(null);
  const lesson = current.lessons.find((l) => l.lessonId === selected);
  async function save() {
    if (!lesson || busy) return;
    try {
      pending.current ??= {
        lessonId: selected,
        expectedRevision: lesson.revision,
        expectedLessonDigest: lesson.lessonDigest,
        requestId: crypto.randomUUID(),
        manifest: JSON.parse(draft || JSON.stringify(lesson.manifest ?? {})),
      };
      setBusy(true);
      const r = await fetch(
        "/api/manage/courses/" + data.subjectId + "/study",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "content-type": "application/json",
            "x-csrf-token": data.csrfToken,
          },
          body: JSON.stringify(pending.current),
        },
      );
      if ([401, 403].includes(r.status)) {
        setDenied(true);
        setDraft("");
        return;
      }
      if (!r.ok) {
        if (r.status < 500) pending.current = null;
        setNotice(
          r.status === 409
            ? "内容或修订已变化；草稿保留，请显式刷新后重新核对。"
            : "未通过校验，请核对引用、时间范围及字幕；草稿保留。",
        );
        return;
      }
      pending.current = null;
      setNotice("校验已保存；任务将按当前正文、媒体与映射重新判定。");
      await refresh();
    } catch {
      setNotice("结果未确认。请确认原请求，不另建映射。");
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    const r = await fetch("/api/manage/courses/" + data.subjectId + "/study", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!r.ok) {
      setDenied(true);
      setDraft("");
      return;
    }
    setCurrent((await r.json()).data);
  }
  if (denied) return <main>当前课节校验权限已变化，请重新进入。</main>;
  return (
    <main>
      <h1>自学课节与媒体映射校验</h1>
      <StudyVideoManager data={current.media} base={"/api/manage/courses/" + data.subjectId + "/study"}
        csrf={data.csrfToken} refresh={refresh} />
      {current.media.canEdit && <>
      <p>
        对当前已发布正文建立稳定步骤；媒体时长来自独立注册，保存前验证引用、顺序、范围和实际字幕。改写稿不在此发布。
      </p>
      <label>
        课节
        <select
          aria-label="课节"
          value={selected}
          disabled={busy || !!pending.current}
          onChange={(e) => {
            setSelected(e.target.value);
            setDraft("");
            setNotice("");
          }}
        >
          {current.lessons.map((l) => (
            <option key={l.lessonId} value={l.lessonId}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      {lesson && (
        <>
          <p>
            形式 {lesson.format} · 修订 {lesson.revision} ·{" "}
            {lesson.state ?? "未配置"}
          </p>
          <details>
            <summary>当前正文引用与已登记媒体</summary>
            <pre>
              {JSON.stringify(
                { blocks: lesson.blocks, assets: current.assets },
                null,
                2,
              )}
            </pre>
          </details>
          <label>
            映射（JSON）
            <textarea
              rows={18}
              value={
                draft ||
                JSON.stringify(
                  lesson.manifest ?? { schema: "lesson-study-v1", steps: [] },
                  null,
                  2,
                )
              }
              disabled={busy || !!pending.current}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <button disabled={busy} onClick={() => void save()}>
            {pending.current ? "确认原校验请求" : "验证并保存映射"}
          </button>
          <button
            disabled={busy || !!pending.current}
            onClick={() => void refresh()}
          >
            刷新修订，保留草稿
          </button>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      </>}
    </main>
  );
}
