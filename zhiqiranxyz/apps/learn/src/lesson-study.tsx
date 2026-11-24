import { useEffect, useRef, useState } from "react";
import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import { SafeMarkdown } from "./content/safe-markdown";
type Lesson = LearnerCourseDTO["lessons"][number];
export function LessonStudy({
  lesson,
  scope,
  blockId,
  showTask = true,
  continuationEnrollmentId,
}: {
  lesson: Lesson;
  scope?: string;
  blockId: (id: string) => string | undefined;
  showTask?: boolean;
  continuationEnrollmentId?: string;
}) {
  const view = lesson.study!,
    video = useRef<HTMLVideoElement>(null),
    [index, setIndex] = useState(0),
    [position, setPosition] = useState(0),
    [rate, setRate] = useState("1"),
    [error, setError] = useState(""),
    [masked, setMasked] = useState(false),
    [mediaStale, setMediaStale] = useState(false),
    [accountPaused, setAccountPaused] = useState(false),
    [task, setTask] = useState<Record<string, string> | null>(null);
  const pending = useRef<number | null>(null),
    continuePlaying = useRef(false),
    mounted = useRef(true),
    epoch = useRef(0),
    lastSaved = useRef(0),
    playbackFingerprint = view.video?.fingerprint ?? view.fingerprint,
    key = scope && playbackFingerprint ? scope + ":study:" + playbackFingerprint : null;
  const supplement = view.video?.supplement,
    blockingError = !!error && !supplement,
    parts = view.video?.segments ?? [],
    part = parts[index];
  const stop = () => {
    const el = video.current;
    if (el) {
      el.pause();
      el.removeAttribute("src");
      el.load();
    }
  };
  function deny() {
    epoch.current++;
    stop();
    setTask(null);
    setMasked(true);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      epoch.current++;
      stop();
    };
  }, []);
  useEffect(() => {
    if (!view.taskUrl) return;
    const instance = epoch.current;
    const interval = setInterval(async () => {
      try {
        const r = await fetch(view.taskUrl!.replace("/task?", "?"), {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!r.ok) {
          deny();
          return;
        }
        const data = (await r.json()).data;
        if (!mounted.current || instance !== epoch.current) return;
        if (data.status !== "ready" || data.fingerprint !== view.fingerprint) deny();
        else if (data.video?.fingerprint !== view.video?.fingerprint) {
          stop();
          setMediaStale(true);
        }
      } catch {
        if (mounted.current && instance === epoch.current) deny();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [view.fingerprint, view.video?.fingerprint]);
  useEffect(() => {
    if (!key || !view.video) return;
    try {
      const n = Number(localStorage.getItem(key));
      if (Number.isFinite(n) && n > 0 && n < view.video.durationMs) seek(n);
    } catch {}
  }, [key]);
  function seek(ms: number) {
    if (!view.video) return;
    const target = Math.max(0, Math.min(ms, view.video.durationMs - 100)),
      next = Math.max(
        0,
        parts.findIndex(
          (p, i) => target < p.startMs + p.durationMs || i === parts.length - 1,
        ),
      );
    continuePlaying.current = !!video.current && !video.current.paused;
    pending.current = target - parts[next].startMs;
    setPosition(target);
    if (next === index && video.current?.readyState) {
      video.current.currentTime = pending.current / 1000;
      pending.current = null;
    } else setIndex(next);
  }
  useEffect(() => {
    function resume(e: Event) {
      const d = (e as CustomEvent).detail;
      if (!masked && !supplement && d?.lessonId === lesson.id && Number.isFinite(d.positionMs))
        seek(d.positionMs);
    }
    window.addEventListener("learn:resume", resume);
    return () => window.removeEventListener("learn:resume", resume);
  }, [lesson.id, index, masked, supplement]);
  useEffect(() => {
    function state(e: Event) {
      const d = (e as CustomEvent).detail;
      let enrollment = continuationEnrollmentId;
      if (!enrollment) try {
        enrollment = JSON.parse(
          new URL(view.taskUrl!, location.origin).searchParams.get("context") ??
            "{}",
        ).enrollmentId;
      } catch {}
      if (d?.enrollmentId !== enrollment) return;
      const paused = d.state === "paused";
      setAccountPaused(paused);
      if (paused) {
        continuePlaying.current = false;
        video.current?.pause();
      }
    }
    window.addEventListener("learn:continuation-state", state);
    return () => window.removeEventListener("learn:continuation-state", state);
  }, [view.taskUrl, continuationEnrollmentId]);
  function currentStep() {
    return view.steps?.find(
      (s) =>
        s.startMs !== undefined &&
        s.endMs !== undefined &&
        position >= s.startMs &&
        position < s.endMs,
    );
  }
  async function openTask() {
    if (!view.taskUrl || blockingError) return;
    const token = epoch.current;
    try {
      const r = await fetch(view.taskUrl, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!r.ok) {
        deny();
        return;
      }
      const v = await r.json();
      if (mounted.current && token === epoch.current) setTask(v.data.unit);
    } catch {
      if (mounted.current && token === epoch.current)
        setError("任务要求未读取完成，请重新查询。");
    }
  }
  if (masked)
    return (
      <section role="status">
        <p>课节已更新或访问已变化，已停止播放并清除内容。请刷新后重新核对。</p>
        <button onClick={() => location.reload()}>重新进入当前课节</button>
      </section>
    );
  return (
    <div className="lesson-study" aria-label={"课节学习 " + lesson.title}>
      <p>
        课节形式：
        {supplement && !mediaStale ? "文字与补充视频" : { text: "文字", video: "视频", mixed: "视频加文字" }[lesson.format]}
      </p>
      {view.learning && (
        <aside>
          <p>学习目标：{view.learning.goal}</p>
          <p>起点核对：{view.learning.baseline}</p>
        </aside>
      )}
      {view.status !== "ready" && (
        <p role="status">{view.reason ?? "本课节尚未校验，任务入口已暂停。"}</p>
      )}
      {mediaStale && <p role="status">视频版本或权限已变化。可继续阅读图文，刷新后查看当前视频。</p>}
      {view.status === "ready" && part && !mediaStale && (
        <section aria-label="受限课节播放器">
          <video
            aria-label="课节视频"
            ref={video}
            controls={!error && !accountPaused}
            onPlay={() => {
              if (accountPaused) video.current?.pause();
            }}
            controlsList="nodownload"
            preload="metadata"
            playsInline
            poster={view.video?.poster}
            src={error ? undefined : part.url}
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={() => {
              const el = video.current!;
              if (
                !Number.isFinite(el.duration) ||
                Math.abs(el.duration * 1000 - part.durationMs) > 300
              ) {
                el.pause();
                setError("媒体时长与已校验版本不一致，播放与任务已暂停。");
                return;
              }
              el.playbackRate = Number(rate);
              if (pending.current !== null) {
                el.currentTime = pending.current / 1000;
                pending.current = null;
              }
              if (el.textTracks[0]) el.textTracks[0].mode = "showing";
              if (continuePlaying.current) {
                continuePlaying.current = false;
                void el.play().catch(() => {});
              }
            }}
            onError={() =>
              setError("媒体暂不可用；请重新核对访问或刷新，不计观看完成。")
            }
            onTimeUpdate={() => {
              const ms =
                part.startMs + (video.current?.currentTime ?? 0) * 1000;
              setPosition(ms);
              if (!supplement) window.dispatchEvent(
                new CustomEvent("learn:position", {
                  detail: { lessonId: lesson.id, positionMs: ms },
                }),
              );
              if (key && Math.abs(ms - lastSaved.current) > 300) {
                try {
                  localStorage.setItem(key, String(Math.floor(ms)));
                  lastSaved.current = ms;
                } catch {}
              }
            }}
            onEnded={() => {
              if (index < parts.length - 1) {
                pending.current = 0;
                continuePlaying.current = true;
                setIndex(index + 1);
              }
            }}
          >
            <track
              key={part.captionUrl}
              kind="subtitles"
              srcLang="zh"
              label="中文字幕"
              src={part.captionUrl}
              default
            />
          </video>
          <label>
            播放倍速
            <select
              aria-label="播放倍速"
              value={rate}
              disabled={!!error}
              onChange={(e) => {
                setRate(e.target.value);
                if (video.current)
                  video.current.playbackRate = Number(e.target.value);
              }}
            >
              {["0.5", "1", "1.25", "1.5", "2"].map((r) => (
                <option key={r} value={r}>
                  {r}倍
                </option>
              ))}
            </select>
          </label>
          <p>
            当前位置 {(position / 1000).toFixed(1)} /{" "}
            {(view.video!.durationMs / 1000).toFixed(1)} 秒 · 片段 {index + 1}/
            {parts.length}
            。{supplement ? "补充视频仅在本设备续播。" : "本设备位置用于快速定位。账号继续位置需在续学区明确保存，不计任务达标。"}
          </p>
          {!supplement && <button
            disabled={!!error || !currentStep()}
            onClick={() => {
              const s = currentStep();
              if (s)
                document
                  .getElementById(s.blockId)
                  ?.scrollIntoView?.({ block: "start" });
            }}
          >
            定位到对应文字步骤
          </button>}
        </section>
      )}
      {accountPaused && (
        <p role="status">账号续学已暂停，请在续学区恢复后继续播放。</p>
      )}
      {error && <p role="alert">{error}</p>}
      {view.status === "ready" && (
        <nav aria-label={"学习步骤 " + lesson.title}>
          {view.steps?.map((s) => (
            <button
              key={s.id}
              id={s.id}
              disabled={blockingError}
              aria-current={currentStep()?.id === s.id ? "step" : undefined}
              onClick={() => {
                if (s.startMs !== undefined) seek(s.startMs);
                document
                  .getElementById(s.blockId)
                  ?.scrollIntoView?.({ block: "start" });
                history.replaceState(
                  history.state,
                  "",
                  "#" + encodeURIComponent(s.id),
                );
              }}
            >
              {s.title}
              {s.startMs === undefined
                ? ""
                : " · " + (s.startMs / 1000).toFixed(1) + "秒"}
            </button>
          ))}
        </nav>
      )}
      {lesson.blocks.map((b) => (
        <section key={b.id} id={blockId(b.id)}>
          <h3>{b.title}</h3>
          <SafeMarkdown source={b.markdown} />
          {view.status === "ready" &&
            view.video &&
            view.steps
              ?.filter((s) => s.blockId === b.id && s.startMs !== undefined)
              .map((s) => (
                <button
                  key={s.id}
                  disabled={!!error}
                  onClick={() => seek(s.startMs!)}
                >
                  从“{s.title}”定位视频
                </button>
              ))}
        </section>
      ))}
      {showTask && <button
        disabled={view.status !== "ready" || blockingError}
        onClick={() => void openTask()}
      >
        进入本课任务要求
      </button>}
      {task && (
        <section aria-label="当前任务要求">
          <h3>当前任务要求</h3>
          <dl>
            {[
              ["任务", task.task],
              ["成果", task.deliverable],
              ["评价依据", task.rubric],
              ["帮助边界", task.aiAssistance],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p>
            本页只提供任务入口与要求。提交、判定与个人前置另行开放；播放结束不代表通过。
          </p>
        </section>
      )}
    </div>
  );
}
