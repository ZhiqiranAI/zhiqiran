import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

import { defaultSiteMeta } from "@/core/config/site-meta";
import { AppBootstrap } from "@/core/providers/app-bootstrap";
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
    <main className="page-main">
      <section className="access-panel">
        <div>
          <h2>当前页面不存在。</h2>
          <p>这个地址还没有配置到 zhiqiran.xyz 主站路由中。</p>
        </div>
      </section>
    </main>
  ),
  component: RootOutlet,
});

function RootOutlet() {
  return (
    <>
      <AppBootstrap />
      <Outlet />
    </>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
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
