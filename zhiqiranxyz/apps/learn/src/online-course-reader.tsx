import { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { CourseAccessBoundary } from "./course-access-boundary";
import { SafeMarkdown } from "./content/safe-markdown";
import { DownloadPanel } from "./download-panel";
import { ContinuationPanel } from "./continuation-panel";
import { LessonStudy } from "./lesson-study";
import { checkoutPath, ordersPath } from "./course-sales";
import {
  onlineCoursePath,
  onlineLessonPath,
  type OnlineCoursePage,
} from "./online-course";

const states = {
  draft: "课节尚未正式发布",
  withdrawn: "内容已撤下",
  not_found: "课程或课节不存在",
};
const lessonRoute = "/courses/$courseId/lessons/$lessonId";

export function OnlineCourseReader({
  courseId,
  lessonId,
  page,
}: {
  courseId: string;
  lessonId?: string;
  page: OnlineCoursePage;
}) {
  const router = useRouter();
  // Keep the access boundary closed until the route loader has replaced the old view.
  const recheck = useCallback(() => router.invalidate({ sync: true }), [router]);
  const [hash, setHash] = useState("");
  const [legacyMissing, setLegacyMissing] = useState(false);
  useEffect(() => {
    const locate = () => {
      const currentHash = window.location.hash;
      setHash(currentHash);
      setLegacyMissing(
        new URLSearchParams(location.search).get("legacy") === "unavailable",
      );
      if (!currentHash) return;
      try {
        document
          .getElementById(decodeURIComponent(currentHash.slice(1)))
          ?.scrollIntoView();
      } catch {}
    };
    locate();
    window.addEventListener("hashchange", locate);
    return () => window.removeEventListener("hashchange", locate);
  }, [page, lessonId]);
  if (!("course" in page))
    return (
      <main>
        <h1>
          {page.state === "draft" && !lessonId
            ? "课程尚未正式发布"
            : states[page.state]}
        </h1>
        <a href={lessonId ? onlineCoursePath(courseId) : "/"}>
          {lessonId ? "返回课程大纲" : "返回学习入口"}
        </a>
      </main>
    );

  const index = page.directory.findIndex((lesson) => lesson.id === lessonId);
  const current = page.directory[index];
  const previous = index > 0 ? page.directory[index - 1] : undefined;
  const next = index >= 0 ? page.directory[index + 1] : undefined;
  const lesson = page.lesson;
  const buy =
    page.testCheckout &&
    !page.entitled &&
    page.directory.some((entry) => !entry.free);
  return (
    <CourseAccessBoundary recheck={recheck} label="正在重新确认课程访问权限…">
      <main className="course-reader">
        {current && (
          <p>
            <a href={onlineCoursePath(courseId)}>
              {page.course.title} · 课程大纲
            </a>
          </p>
        )}
        <h1>{current?.title ?? page.course.title}</h1>
        {!current && <p className="intro">{page.course.introduction}</p>}
        {!current && legacyMissing && (
          <p role="status">原链接已隐藏或移除，请从课程大纲重新定位。</p>
        )}
        {page.course.synthetic && <p>合成测试课程，仅用于本地功能验证。</p>}
        <nav aria-label="课程目录">
          <ol>
            {page.directory.map((entry) => (
              <li key={entry.id}>
                <Link
                  to={lessonRoute}
                  params={{ courseId, lessonId: entry.id }}
                  preload={false}
                  activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
                >
                  {entry.title}
                </Link>
                {" · "}
                {entry.free ? "免费" : page.entitled ? "已开通" : "付费 · 锁定"}
              </li>
            ))}
          </ol>
        </nav>
        {!current && buy && (
          <p>
            <a className="button" href={checkoutPath(courseId)}>
              查看购课方案
            </a>
          </p>
        )}
        {page.state === "purchase_required" && current && (
          <section aria-label="付费课节">
            <h2>本课节需开通课程</h2>
            {buy ? (
              <a className="button" href={checkoutPath(courseId, current.id)}>
                查看购课方案
              </a>
            ) : (
              <p>购买暂未开放。</p>
            )}
            {!page.authenticated && (
              <a
                className="button"
                href={
                  "/auth/login?returnTo=" +
                  encodeURIComponent(
                    onlineLessonPath(courseId, current.id) + hash,
                  )
                }
              >
                登录查看课程权益
              </a>
            )}
          </section>
        )}
        {page.testCheckout &&
          page.authenticated &&
          (!current || page.state === "purchase_required") && (
            <p>
              <a href={ordersPath}>本人课程订单</a>
            </p>
          )}
        {page.state === "prerequisite_required" && (
          <section aria-label="教学前置">
            <h2>教学前置尚未满足</h2>
            <p>请完成所需课节或个人任务后再进入本节。</p>
          </section>
        )}
        {lesson && page.continuationEnrollmentId && (
          <ContinuationPanel
            key={page.continuationEnrollmentId + ":" + lesson.id}
            course={{ subject: { id: courseId }, lessons: [lesson] }}
            enrollmentId={page.continuationEnrollmentId}
            selectedLesson={lesson.id}
            recoveryScope={JSON.stringify([
              page.continuationEnrollmentId,
              courseId,
              lesson.id,
            ])}
          />
        )}
        {lesson && (
          <article aria-label={lesson.title}>
            {lesson.study ? (
              <LessonStudy
                key={lesson.study.video?.fingerprint}
                lesson={lesson}
                scope={
                  page.continuationEnrollmentId &&
                  JSON.stringify([
                    page.continuationEnrollmentId,
                    courseId,
                    lesson.id,
                  ])
                }
                continuationEnrollmentId={page.continuationEnrollmentId}
                blockId={(id) => id}
                showTask={false}
              />
            ) : (
              <>
                {lesson.blocks.map((block) => (
                  <section id={block.id} key={block.id}>
                    <SafeMarkdown source={block.markdown} />
                  </section>
                ))}
                {lesson.format !== "text" && (
                  <p role="status">当前视频暂不可播放。</p>
                )}
              </>
            )}
            {page.tasks?.map((task) => (
              <p key={task.id}>
                <a href={task.url}>{task.title} · 开始本人尝试</a>
              </p>
            ))}
            {page.downloads && <DownloadPanel data={page.downloads} />}
          </article>
        )}
        {current && (
          <nav aria-label="课节导航">
            {previous && (
              <p>
                <Link to={lessonRoute} params={{ courseId, lessonId: previous.id }} preload={false}>
                  上一节 · {previous.title}
                </Link>
              </p>
            )}
            {next && (
              <p>
                <Link to={lessonRoute} params={{ courseId, lessonId: next.id }} preload={false}>
                  下一节 · {next.title}
                </Link>
              </p>
            )}
          </nav>
        )}
      </main>
    </CourseAccessBoundary>
  );
}
