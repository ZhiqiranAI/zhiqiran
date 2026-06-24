import {
  HeadContent,
  Link,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        name: 'description',
        content:
          'zhiqishu 是 zhiqiranai monorepo 中基于 TanStack Start 搭建的前端应用入口。',
      },
      {
        title: 'zhiqishu | TanStack Start',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  errorComponent: ({ error }) => (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center px-6 py-10">
      <div className="w-full rounded-[32px] border border-rose-300/20 bg-rose-300/10 p-8 text-left shadow-2xl shadow-rose-950/30">
        <p className="text-sm uppercase tracking-[0.35em] text-rose-100">
          Error
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-white">页面加载失败</h1>
        <p className="mt-3 text-sm leading-7 text-rose-50/90">
          {error instanceof Error ? error.message : '当前页面发生未知异常。'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/"
            className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950"
          >
            返回首页
          </Link>
          <Link
            to="/app/sessions"
            className="rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-white"
          >
            前往工作台
          </Link>
        </div>
      </div>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center px-6 py-10">
      <div className="w-full rounded-[32px] border border-white/10 bg-white/5 p-8 text-left shadow-2xl shadow-cyan-950/30">
        <p className="text-sm uppercase tracking-[0.35em] text-cyan-200">
          Not Found
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-white">页面不存在</h1>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          当前地址没有匹配到已注册路由，请返回首页或进入会话工作台。
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/"
            className="rounded-full bg-cyan-300 px-5 py-3 text-sm font-medium text-slate-950"
          >
            返回首页
          </Link>
          <Link
            to="/app/sessions"
            className="rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-white"
          >
            会话工作台
          </Link>
        </div>
      </div>
    </div>
  ),
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body className="bg-slate-950 text-slate-50">
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
