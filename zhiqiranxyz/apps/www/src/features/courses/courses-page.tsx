import type { PublicCourseDTO } from "@zhiqiranxyz/core/courses/public";
export function CoursesPage({
  courses,
  learnOrigin,
}: {
  courses: PublicCourseDTO[];
  learnOrigin?: string;
}) {
  return (
    <section className="section-card">
      <h1>课程目录</h1>
      <p>课程建设中。合成样课用于配置验证，不代表正式教材或课程已开放。</p>
      {courses.map((course) => (
        <article key={course.id}>
          <h2>{course.title}</h2>
          <p>{course.introduction}</p>
          <p>筹备中{course.synthetic ? " · 合成测试课程" : ""}</p>
          <p>适合：{course.audience}</p>
          <p>前置：{course.prerequisites}</p>
          <ul>
            {course.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          {course.preview && (
            <a
              href={`${course.preview.learnLesson ? "" : (learnOrigin ?? "")}/previews/${course.preview.id}`}
            >
              阅读独立公开试看
            </a>
          )}
        </article>
      ))}
    </section>
  );
}
export function PreviewPage({
  preview,
}: {
  preview: NonNullable<PublicCourseDTO["preview"]>;
}) {
  return (
    <article className="section-card">
      <h1>{preview.title}</h1>
      <p>独立公开样例 · 课程正文尚未开放</p>
      {preview.paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <a href="/courses">返回课程目录</a>
    </article>
  );
}
