import { MockSnapshotPanel } from "./mock-snapshot-panel";
import { PracticeSessionPanel } from "./practice-session-panel";
import { ContinuationPanel } from "./continuation-panel";
import { PrerequisitePanel } from "./prerequisite-panel";
import { LessonStudy } from "./lesson-study";
import { Presentation } from "./presentation";
import { LearningWorkspace } from "./learning-workspace";
import { positionKey, readLocator, writeLocator } from "./reading-state";
import { DownloadPanel } from "./download-panel";
import type { DownloadPanelData } from "@zhiqiranxyz/core/courses/downloads";
import { useEffect, useState } from "react";
import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import { SafeMarkdown } from "./content/safe-markdown";
export function CourseReader({
  data,
  teacher = false,
  delivery,
  deviceScope,
  practiceSession,
  documentQaLinks = {},
}: {
  data: LearnerCourseDTO;
  teacher?: boolean;
  delivery?: DownloadPanelData;
  deviceScope?: string;
  practiceSession?: string;
  documentQaLinks?: Record<string, string>;
}) {
  const [missingLink, setMissingLink] = useState(false),
    [slidesView, setSlidesView] = useState(false);
  useEffect(() => {
    const allowed = [
      ...(data.subject.id === "adp-fde" ? ["certification-practice", "certification-mock"] : []),
      ...data.nodes.map((n) => n.id),
      ...data.lessons.flatMap((l) => l.blocks.map((b) => b.id)),
      ...data.lessons.map((l) => "lesson-" + l.id),
      ...data.lessons.flatMap((l) => l.study?.steps?.map((s) => s.id) ?? []),
      ...(data.experience?.practices.flatMap((p) => [
        p.id,
        ...p.steps.map((s) => s.id),
      ]) ?? []),
      ...(data.experience?.projects.map((p) => p.id) ?? []),
    ];
    const key = deviceScope ? positionKey(deviceScope, "reading") : null;
    const check = () => {
      let id = "";
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {}
      const valid =
        !!id && allowed.includes(id) && !!document.getElementById(id);
      setMissingLink(!!id && !valid);
      if (valid && key) {
        try {
          writeLocator(localStorage, key, id);
        } catch {}
      }
      if (valid)
        document.getElementById(id)?.scrollIntoView?.({ block: "start" });
    };
    if (!location.hash && key) {
      try {
        const saved = readLocator(localStorage, key, allowed);
        if (saved)
          history.replaceState(
            history.state,
            "",
            "#" + encodeURIComponent(saved),
          );
      } catch {}
    }
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [data, deviceScope, slidesView]);
  const slides =
    data.experience?.slides ??
    data.lessons.flatMap((l) =>
      l.blocks
        .filter((b) => b.kind === "text")
        .map((b) => ({
          id: b.id,
          blockId: b.id,
          lessonId: l.id,
          title: b.title,
          markdown: b.markdown,
        })),
    );
  if (slidesView && !teacher)
    return (
      <Presentation
        data={{
          surface: "learner",
          subjectId: data.subject.id,
          subjectTitle: data.subject.title,
          classId: "",
          classTitle: data.subject.title,
          sessionId: "",
          sessionTitle: "当前获准页面",
          currentDigest: data.currentDigest ?? "",
          slides,
          deviceScope: deviceScope ?? "volatile",
        }}
        onReturn={() => {
          let id = "";
          try {
            id = decodeURIComponent(location.hash.slice(1));
          } catch {}
          const b = slides.find((s) => s.id === id);
          if (b)
            history.replaceState(
              history.state,
              "",
              "#" + encodeURIComponent(b.blockId),
            );
          setSlidesView(false);
        }}
      />
    );
  const seen = new Set<string>();
  return (
    <main className="course-reader">
      <h1>{data.subject.title}</h1>
      <p>
        {teacher ? "教师当前内容 · 讲义连续阅读" : "学员当前内容"} ·
        刷新后读取统一当前发布内容
      </p>
      {data.subject.contentStatus === "synthetic" && (
        <p>合成测试课程，不是正式教材。</p>
      )}
      {missingLink && (
        <p role="status">原链接已隐藏或移除，请从当前可见目录重新定位。</p>
      )}
      {!teacher && (
        <button onClick={() => setSlidesView(true)}>查看本课演示</button>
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
      {!teacher && delivery?.context.kind === "self_paced" && (
        <ContinuationPanel
          key={deviceScope}
          course={data}
          enrollmentId={delivery.context.enrollmentId}
          recoveryScope={deviceScope}
        />
      )}
      {!teacher && data.subject.id === "adp-fde" && delivery?.context.kind === "self_paced" && (
        <div key={delivery.context.enrollmentId}>
          <PracticeSessionPanel enrollmentId={delivery.context.enrollmentId} lessons={data.lessons}
            reportSessionId={practiceSession} />
          <MockSnapshotPanel enrollmentId={delivery.context.enrollmentId} />
        </div>
      )}
      {data.prerequisites && <PrerequisitePanel data={data.prerequisites} />}
      {data.nodes.map((node) => {
        const lesson = data.lessons.find((l) => l.id === node.lessonId);
        // Freeze ID ownership in the parent render. Child playback state renders
        // must not consume a mutable closure and remove the text anchor IDs.
        const studyBlockIds = new Set<string>();
        if (lesson?.study)
          for (const b of lesson.blocks) {
            if (!seen.has(b.id)) studyBlockIds.add(b.id);
            seen.add(b.id);
          }
        return (
          <article key={node.id} id={node.id}>
            <h2>
              {node.code} {node.title}
            </h2>
            {lesson && (
              <>
                <span id={"lesson-" + lesson.id} />
                {lesson.availability === "blocked" ? (
                  <p role="status">
                    必需输入或依赖当前不可用，暂不能进入本课节。
                  </p>
                ) : lesson.blocks.length === 0 ? (
                  <p>本课节尚未开放。</p>
                ) : lesson.study ? (
                  <LessonStudy
                    lesson={lesson}
                    scope={deviceScope}
                    blockId={(id) => (studyBlockIds.has(id) ? id : undefined)}
                  />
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
                {lesson.blocks.filter((block) => documentQaLinks[block.id]).map((block) => (
                  <p key={block.id}><a href={documentQaLinks[block.id]}>用「{block.title}」进入资料问答实践</a></p>
                ))}
              </>
            )}
          </article>
        );
      })}
      {data.experience && (
        <LearningWorkspace data={data.experience} scope={deviceScope} />
      )}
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
