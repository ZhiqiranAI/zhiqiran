import type { ReactNode } from "react";
import {
  createRootRoute,
  HeadContent,
  Scripts,
  Outlet,
} from "@tanstack/react-router";
import css from "../styles.css?url";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "知其然 · 工具" },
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
  component: () => (
    <>
      <header>
        <a href="/">知其然 / 工具</a>
        <nav>
          <a href="/">工具目录</a>
          <a href="/auth/login">登录</a>
        </nav>
      </header>
      <Outlet />
      <footer>工具权限独立核验 · 无需课程或班级</footer>
    </>
  ),
  notFoundComponent: () => (
    <main>
      <h1>页面不存在</h1>
      <a href="/">返回工具目录</a>
    </main>
  ),
  errorComponent: () => (
    <main>
      <h1>暂时无法读取</h1>
      <p>请重新确认登录状态与访问权限。</p>
      <a href="/">返回工具目录</a>
    </main>
  ),
});
