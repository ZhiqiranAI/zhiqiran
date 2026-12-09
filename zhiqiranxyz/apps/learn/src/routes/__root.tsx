import type { ReactNode } from "react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router";
import css from "../styles.css?url";
import siteCss from "../public-site.css?url";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "知其然 · 学习" },
    ],
    links: [
      { rel: "stylesheet", href: css },
      { rel: "stylesheet", href: siteCss },
    ],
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
  const inWorkspace = path === "/workspace" || path.startsWith("/workspace/");
  return (
    <div className="learn-shell">
      <a className="learn-skip-link" href="#learn-content">
        跳到正文
      </a>
      <header className="learn-site-header">
        <div className="learn-container learn-header-layout">
          <a className="learn-brand" href="/">
            <span className="learn-brand-mark" aria-hidden="true">
              知
            </span>
            知其然<span className="learn-brand-context">学习平台</span>
          </a>
          <nav className="learn-site-nav" aria-label="主导航">
            <a href="/#previews">公开试读</a>
            <a href="/#guide">学习指南</a>
          </nav>
          <a
            className="learn-action learn-action-solid learn-header-workspace"
            href="/workspace"
            aria-current={inWorkspace ? "location" : undefined}
          >
            我的工作台 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>
      <div className="learn-content" id="learn-content" tabIndex={-1}>
        <Outlet />
      </div>
      <footer className="learn-site-footer">
        <div className="learn-container learn-footer-layout">
          <a href="/">知其然学习平台</a>
          <p>课程内容按当前账号与教学条件提供。</p>
        </div>
      </footer>
    </div>
  );
}
