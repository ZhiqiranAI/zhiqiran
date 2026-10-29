import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/")({ component: Home });
function Home() {
  return (
    <main>
      <p className="eyebrow">ZHIQIRANXYZ LEARN</p>
      <h1>从理解，到独立完成。</h1>
      <p className="intro">在这里学习、练习，并留下可回看的成果。</p>
      <section>
        <h2>我的学习入口</h2>
        <p>
          课程学习与教师工作功能正在建设中。你可以先登录，进入自己的工作台。
        </p>
        <a className="button" href="/auth/login">
          登录并进入工作台
        </a>
      </section>
    </main>
  );
}
