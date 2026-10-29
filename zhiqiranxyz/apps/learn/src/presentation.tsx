import { useState, useEffect, useRef } from "react";
import type { PresentationDTO } from "@zhiqiranxyz/core/courses/experience";
import { SafeMarkdown } from "./content/safe-markdown";
import { positionKey, readLocator, writeLocator } from "./reading-state";
export function Presentation({
  data,
  onReturn,
}: {
  data: PresentationDTO;
  onReturn?: () => void;
}) {
  const [index, setIndex] = useState(0),
    [warning, setWarning] = useState(""),
    [clock, setClock] = useState({ accumulated: 0, startedAt: 0 }),
    [now, setNow] = useState(0);
  const canvas = useRef<HTMLDivElement>(null),
    presenter = data.surface === "presenter",
    slides = data.slides,
    key = positionKey(data.deviceScope, "slide"),
    clockKey = positionKey(data.deviceScope, "clock");
  const current = slides[index],
    next = slides[index + 1];
  useEffect(() => {
    let anchor = "";
    try {
      anchor = decodeURIComponent(location.hash.slice(1));
    } catch {}
    let stored: string | null = null;
    try {
      stored = readLocator(
        localStorage,
        key,
        slides.map((s) => s.id),
      );
    } catch {}
    const selected = slides.findIndex((s) => s.id === (anchor || stored));
    setIndex(selected >= 0 ? selected : 0);
    if (anchor && selected < 0)
      setWarning("原页已隐藏或移除，已返回当前可见页面。");
    try {
      const saved = JSON.parse(sessionStorage.getItem(clockKey) ?? "null");
      if (
        saved &&
        Number.isFinite(saved.accumulated) &&
        saved.accumulated >= 0 &&
        Number.isFinite(saved.startedAt) &&
        saved.startedAt >= 0 &&
        saved.startedAt <= Date.now()
      )
        setClock(saved);
    } catch {}
  }, [key, clockKey, data.currentDigest, slides.map((s) => s.id).join("|")]);
  function move(to: number) {
    if (!slides.length) return;
    const value = Math.max(0, Math.min(slides.length - 1, to));
    setIndex(value);
    try {
      writeLocator(localStorage, key, slides[value].id);
    } catch {}
    history.replaceState(
      history.state,
      "",
      "#" + encodeURIComponent(slides[value].id),
    );
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (target instanceof Element &&
          target.closest(
            'input,textarea,select,button,a,[contenteditable="true"]',
          ))
      )
        return;
      const to =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? slides.length - 1
            : ["ArrowRight", "PageDown", " "].includes(e.key)
              ? index + 1
              : ["ArrowLeft", "PageUp"].includes(e.key)
                ? index - 1
                : null;
      if (to !== null) {
        e.preventDefault();
        move(to);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [index, key, slides]);
  useEffect(() => {
    if (!clock.startedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [clock.startedAt]);
  const seconds =
    clock.accumulated +
    (clock.startedAt
      ? Math.max(0, Math.floor(((now || Date.now()) - clock.startedAt) / 1000))
      : 0);
  function changeClock(reset = false) {
    const value = reset
      ? { accumulated: 0, startedAt: 0 }
      : clock.startedAt
        ? { accumulated: seconds, startedAt: 0 }
        : { accumulated: seconds, startedAt: Date.now() };
    setNow(Date.now());
    setClock(value);
    try {
      sessionStorage.setItem(clockKey, JSON.stringify(value));
    } catch {}
  }
  async function fullscreen() {
    try {
      if (!canvas.current?.requestFullscreen) throw Error();
      await canvas.current.requestFullscreen();
      canvas.current.focus();
    } catch {
      setWarning("当前浏览器未进入全屏，可继续使用页面翻页。");
    }
  }
  const projection =
    "/present/classes/" +
    data.classId +
    "/sessions/" +
    data.sessionId +
    (current ? "#" + encodeURIComponent(current.id) : "");
  return (
    <main
      className={presenter ? "presenter-layout" : "projection-layout"}
      data-view={data.surface}
    >
      <div className="presentation-context">
        {data.classTitle} · {data.sessionTitle} ·{" "}
        {presenter
          ? "教师个人窗口"
          : data.surface === "learner"
            ? "学员演示"
            : "学员投屏视图"}
      </div>
      {warning && <p role="status">{warning}</p>}
      <div className="presenter-grid">
        <div>
          <div
            className="slide-canvas"
            ref={canvas}
            tabIndex={0}
            aria-label="当前演示页"
          >
            {current ? (
              <>
                <div className="eyebrow">{data.subjectTitle}</div>
                <h1>{current.title}</h1>
                <SafeMarkdown source={current.markdown} />
              </>
            ) : (
              <p role="status">
                当前没有可投屏页面，请确认课次开放和必需输入。
              </p>
            )}
          </div>
          <nav className="slide-controls" aria-label="演示页码">
            <button
              disabled={index === 0 || !slides.length}
              onClick={() => move(index - 1)}
            >
              上一页
            </button>
            <label>
              页码{" "}
              <select
                value={current?.id ?? ""}
                onChange={(e) =>
                  move(slides.findIndex((s) => s.id === e.target.value))
                }
              >
                {slides.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1} · {s.title}
                  </option>
                ))}
              </select>
            </label>
            <span aria-live="polite">
              {slides.length ? index + 1 : 0} / {slides.length}
            </span>
            <button
              disabled={index >= slides.length - 1 || !slides.length}
              onClick={() => move(index + 1)}
            >
              下一页
            </button>
            <button onClick={() => void fullscreen()}>全屏</button>
            {onReturn ? (
              <button onClick={onReturn}>返回目录</button>
            ) : (
              <a
                href={
                  data.returnUrl ??
                  (presenter
                    ? "/teach/courses/" + data.subjectId
                    : "/workspace/classes")
                }
              >
                返回目录
              </a>
            )}
          </nav>
        </div>
        {presenter && (
          <aside className="speaker-panel">
            <h2>教师个人控制区</h2>
            <a href={projection} target="_blank" rel="noopener noreferrer">
              打开独立投屏窗口
            </a>
            <p>投屏窗口自行翻页，不自动同步，也不触发材料发放。</p>
            <p>
              计时{" "}
              <output>
                {Math.floor(seconds / 60)
                  .toString()
                  .padStart(2, "0")}
                :{(seconds % 60).toString().padStart(2, "0")}
              </output>
            </p>
            <button onClick={() => changeClock()}>
              {clock.startedAt ? "暂停计时" : "开始计时"}
            </button>
            <button onClick={() => changeClock(true)}>重置计时</button>
            <h2>当前页备注</h2>
            {data.notes
              ?.filter((n) => n.slideId === current?.id)
              .map((n) => (
                <section key={n.blockId + n.slideId}>
                  <h3>{n.title}</h3>
                  <SafeMarkdown source={n.markdown} />
                </section>
              ))}
            <h2>下一页预览</h2>
            {next ? (
              <>
                <h3>{next.title}</h3>
                <SafeMarkdown source={next.markdown} />
              </>
            ) : (
              <p>已到最后一页。</p>
            )}
            <a
              href={
                "/teach/courses/" +
                data.subjectId +
                (current
                  ? "#" +
                    encodeURIComponent(
                      data.notes?.find((n) => n.slideId === current.id)
                        ?.blockId ?? current.blockId,
                    )
                  : "")
              }
            >
              讲义与实训定位
            </a>
          </aside>
        )}
      </div>
    </main>
  );
}
