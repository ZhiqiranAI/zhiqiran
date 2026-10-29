import type { ReactNode } from "react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router";
import css from "../styles.css?url";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "知其然 · 学习" },
    ],
    links: [{ rel: "stylesheet", href: css }],
  }),
  shellComponent: ({ children }: { children: ReactNode }) => (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  ),
  component: AppLayout,
  notFoundComponent: () => (
    <main>
      <h1>页面不存在</h1>
      <a href="/">返回学习入口</a>
    </main>
  ),
  errorComponent: () => (
    <main>
      <h1>暂时无法读取页面</h1>
      <p>请稍后重试，已保存的数据不会由此变更。</p>
      <a href="/">返回</a>
    </main>
  ),
});

function AppLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (path.startsWith("/present/classes/")) return <Outlet />;
  return (
    <>
      <header>
        <a href="/">知其然 · 学习</a>
        <nav>
          <a href="/workspace">我的工作台</a>
        </nav>
      </header>
      <Outlet />
      <footer>受限内容按当前账号与教学条件提供</footer>
    </>
  );
}
