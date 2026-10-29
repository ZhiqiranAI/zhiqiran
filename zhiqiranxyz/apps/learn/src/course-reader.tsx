import { DownloadPanel } from "./download-panel";
import type { DownloadPanelData } from "@zhiqiranxyz/core/courses/downloads";
import { useEffect, useState } from "react";
import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import { SafeMarkdown } from "./content/safe-markdown";
export function CourseReader({
  data,
  teacher = false,
  delivery,
}: {
  data: LearnerCourseDTO;
  teacher?: boolean;
  delivery?: DownloadPanelData;
}) {
  const [missingLink, setMissingLink] = useState(false);
  useEffect(() => {
    const check = () => {
      let id = "";
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {}
      setMissingLink(!!id && !document.getElementById(id));
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [data]);
  const seen = new Set<string>();
  return (
    <main>
      <h1>{data.subject.title}</h1>
      <p>
        {teacher ? "教师当前内容" : "学员当前内容"} · 刷新后读取统一当前发布内容
      </p>
      {data.subject.contentStatus === "synthetic" && (
        <p>合成测试课程，不是正式教材。</p>
      )}
      {missingLink && (
        <p role="status">原链接已隐藏或移除，请从当前可见目录重新定位。</p>
      )}
      <nav aria-label="当前课程目录">
        <ul>
          {data.nodes.map((n) => (
            <li key={n.id}>
              <a href={`#${n.id}`}>
                {n.code} {n.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {data.nodes.map((node) => {
        const lesson = data.lessons.find((l) => l.id === node.lessonId);
        return (
          <article key={node.id} id={node.id}>
            <h2>
              {node.code} {node.title}
            </h2>
            {lesson && (
              <>
                {lesson.availability === "blocked" ? (
                  <p role="status">
                    必需输入或依赖当前不可用，暂不能进入本课节。
                  </p>
                ) : lesson.blocks.length === 0 ? (
                  <p>本课节尚未开放。</p>
                ) : (
                  lesson.blocks.map((block) => {
                    const first = !seen.has(block.id);
                    seen.add(block.id);
                    return (
                      <section key={block.id} id={first ? block.id : undefined}>
                        <h3>{block.title}</h3>
                        <SafeMarkdown source={block.markdown} />
                        {block.kind !== "text" && <p>媒体播放服务尚未开放。</p>}
                      </section>
                    );
                  })
                )}
              </>
            )}
          </article>
        );
      })}
      {delivery && (
        <DownloadPanel
          data={delivery}
          surface={teacher ? "teacher" : "learner"}
        />
      )}
      <p>页面只展示当前授权内容；无教材历史选择或回退入口。</p>
    </main>
  );
}
