import type { ReactNode } from "react";
import {
  HeadContent,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

import { defaultSiteMeta } from "@/lib/site-meta";
import appCss from "@/styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: defaultSiteMeta.title },
      { name: "description", content: defaultSiteMeta.description },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <main className="workspace-page">
      <section className="content-section">
        <div className="section-heading">
          <span>Not Found</span>
          <h2>当前路由还没有配置页面。</h2>
        </div>
        <p className="not-found-copy">
          `www` 已经接入 TanStack Router，但这个地址尚未绑定实际内容。
        </p>
        <a className="primary-action" href="/">
          返回首页
        </a>
      </section>
    </main>
  ),
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        <div className="site-shell">
          <header className="site-header">
            <div>
              <p className="site-kicker">zhiqiranxyz</p>
              <p className="site-title">www</p>
            </div>
            <p className="site-summary">TanStack Start 前端工程入口</p>
          </header>
          {children}
        </div>
        {import.meta.env.DEV ? (
          <TanStackDevtools
            config={{ position: "bottom-right" }}
            plugins={[
              {
                name: "TanStack Router",
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        ) : null}
        <Scripts />
      </body>
    </html>
  );
}
