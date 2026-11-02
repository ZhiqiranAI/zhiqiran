import { useEffect, useRef, useState } from "react";
import type { PrerequisiteView } from "../../../packages/core/src/courses/prerequisites";
export function PrerequisitePanel({ data }: { data: PrerequisiteView }) {
  const [notice, setNotice] = useState(""),
    [detail, setDetail] = useState<{
      criterion: string;
      requiredResult: string;
    } | null>(null),
    [stale, setStale] = useState(false),
    epoch = useRef(0);
  useEffect(() => {
    let active = true;
    const task = data.tasks[0],
      timer = task
        ? setInterval(async () => {
            try {
              const url = new URL(task.url, location.origin);
              const r = await fetch(
                url.pathname.split("/tasks/")[0] +
                  "?context=" +
                  encodeURIComponent(url.searchParams.get("context") ?? ""),
                { credentials: "same-origin", cache: "no-store" },
              );
              const next = r.ok ? (await r.json()).data : null;
              if (
                active &&
                (!next || JSON.stringify(next) !== JSON.stringify(data))
              ) {
                epoch.current++;
                setDetail(null);
                setStale(true);
              }
            } catch {
              if (active) {
                epoch.current++;
                setDetail(null);
                setStale(true);
              }
            }
          }, 3000)
        : null;
    return () => {
      active = false;
      epoch.current++;
      if (timer) clearInterval(timer);
    };
  }, [data]);
  async function open(task: PrerequisiteView["tasks"][number]) {
    const token = epoch.current;
    try {
      const r = await fetch(task.url, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!r.ok) {
        if (token === epoch.current) {
          setDetail(null);
          setStale(true);
        }
        return;
      }
      const body = (await r.json()).data;
      if (token === epoch.current)
        setDetail({
          criterion: body.task.criterion,
          requiredResult: body.requiredResult,
        });
    } catch {
      if (token === epoch.current)
        setNotice("任务契约读取未完成，请重新查询。");
    }
  }
  if (data.status === "unconfigured") return null;
  return (
    <section aria-label="个人前置与补齐路径">
      <h2>个人前置与补齐路径</h2>
      {stale || data.status === "held" ? (
        <p role="status">
          当前规则、证据或访问已变化，入口已暂停；请刷新后重新核对。
        </p>
      ) : (
        <>
          <p>
            提交记录、规则通过、导师确认分别判定；播放结束、阅读勾选、课堂发放和AI初评均不替代指定结果。
          </p>
          <ol>
            {data.tasks.map((t) => (
              <li key={t.id}>
                <h3>{t.title}</h3>
                {t.available && (
                  <a
                    href={
                      "/workspace/attempts?task=" + encodeURIComponent(t.url)
                    }
                  >
                    开始本人尝试
                  </a>
                )}
                <p>
                  指定结果：{t.requiredResult} ·{" "}
                  {t.satisfied ? "已满足当前契约" : "尚未满足"}
                </p>
                <p>{t.criterion}</p>
                {t.missing.length > 0 && (
                  <p>
                    待补齐：
                    {t.missing
                      .map(
                        (id) =>
                          data.tasks.find((x) => x.id === id)?.title ?? id,
                      )
                      .join("、")}
                  </p>
                )}
                <a href={"#lesson-" + t.entryLessonId}>查看入口课节</a>
                <button disabled={!t.available} onClick={() => void open(t)}>
                  查看“{t.title}”契约
                </button>
              </li>
            ))}
          </ol>
          {data.lessons
            .filter((l) => !l.allowed)
            .map((l) => (
              <p key={l.lessonId}>
                课节 {l.lessonId} 尚未开放：
                {l.missing
                  .map((id) => data.tasks.find((t) => t.id === id)?.title ?? id)
                  .join("、") || "规则待复核"}
                。
              </p>
            ))}
        </>
      )}
      {detail && (
        <aside aria-label="当前结果契约">
          <p>{detail.criterion}</p>
          <p>
            需要 {detail.requiredResult}
            。可从本人尝试入口保存并提交原始成果；规则评价与导师审核由后续任务开放。
          </p>
        </aside>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
