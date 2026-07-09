import {
  HeadContent,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { TanStackDevtools } from "@tanstack/react-devtools";

import { BlurryBlobBackground } from "@/components/background/blurry-blob";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { defaultSiteMeta } from "@/lib/site-meta";
import appCss from "@/styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: defaultSiteMeta.title },
      { name: "description", content: defaultSiteMeta.description },
      { name: "keywords", content: defaultSiteMeta.keywords.join(", ") },
      { property: "og:title", content: defaultSiteMeta.title },
      { property: "og:description", content: defaultSiteMeta.description },
      { property: "og:site_name", content: defaultSiteMeta.siteName },
      { property: "og:locale", content: defaultSiteMeta.locale },
      { property: "og:type", content: "website" },
      { property: "og:image", content: defaultSiteMeta.iconPath },
      { property: "og:image:width", content: "1024" },
      { property: "og:image:height", content: "1024" },
      { property: "og:image:alt", content: "知其然 ZhiqiranAI 图标" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: defaultSiteMeta.shortTitle },
      {
        name: "twitter:description",
        content: defaultSiteMeta.twitterDescription,
      },
      { name: "twitter:image", content: defaultSiteMeta.iconPath },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: defaultSiteMeta.iconPath },
      { rel: "shortcut icon", href: defaultSiteMeta.iconPath },
      { rel: "apple-touch-icon", href: defaultSiteMeta.iconPath },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <main className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10">
      <section className="rounded-[36px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-8 shadow-[0_24px_80px_var(--shadow-color)]">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
          Not Found
        </p>
        <h1 className="mt-5 font-serif-display text-4xl text-[color:var(--ink)]">
          页面不存在
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-8 text-[color:var(--muted-ink)]">
          当前地址没有匹配到知其然官网主站的路由，请返回首页继续浏览。
        </p>
        <a
          href="/"
          className="mt-8 inline-flex rounded-full bg-[color:var(--accent)] px-6 py-3 text-sm font-semibold text-slate-950"
        >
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
        <div className="relative isolate min-h-screen overflow-x-clip bg-[color:var(--background)]">
          <BlurryBlobBackground />
          <SiteHeader />
          <div className="relative z-10">
            {children}
            <SiteFooter />
          </div>
        </div>
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "TanStack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}
