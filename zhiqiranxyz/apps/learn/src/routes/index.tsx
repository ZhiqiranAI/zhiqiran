import { createFileRoute } from "@tanstack/react-router";
import { publicCourses } from "@zhiqiranxyz/core/courses/public";
export const Route = createFileRoute("/")({ component: Home });
function Home() {
  return (
    <main>
      <p className="eyebrow">ZHIQIRANXYZ LEARN</p>
      <h1>从理解，到独立完成。</h1>
      <p className="intro">在这里学习、练习，并留下可回看的成果。</p>
      <section>
        <h2>公开试读</h2>
        <ul>
          {publicCourses.map(
            ({ id, title, preview }) =>
              preview && (
                <li key={id}>
                  <a href={`/previews/${preview.id}`}>{title}</a>
                </li>
              ),
          )}
        </ul>
      </section>
      <section>
        <h2>我的学习入口</h2>
        <p>登录后可进入个人工作台，查看课程权益与学习记录。</p>
        <a className="button" href="/auth/login">
          登录并进入工作台
        </a>
      </section>
    </main>
  );
}
