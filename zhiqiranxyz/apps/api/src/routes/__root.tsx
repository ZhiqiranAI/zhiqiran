import type { ReactNode } from "react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "zhiqiran.xyz 统一认证中心" },
      {
        name: "description",
        content: "承载 zhiqiran.xyz 单域名统一认证、注册、登录、密码重置与会话管理。",
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <main style={pageStyle}>
      <section style={cardStyle}>
        <h1 style={titleStyle}>页面不存在</h1>
        <p style={copyStyle}>当前地址还未配置到 zhiqiran.xyz 统一认证中心路由中。</p>
      </section>
    </main>
  ),
  component: RootOutlet,
});

function RootOutlet() {
  return <Outlet />;
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body style={bodyStyle}>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const bodyStyle = {
  margin: 0,
  minHeight: "100vh",
  background:
    "linear-gradient(180deg, rgba(6, 10, 20, 1) 0%, rgba(17, 24, 39, 1) 100%)",
  color: "#f8fafc",
  fontFamily:
    'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
} as const;

const pageStyle = {
  maxWidth: "640px",
  margin: "0 auto",
  padding: "56px 24px",
} as const;

const cardStyle = {
  borderRadius: "24px",
  padding: "32px",
  background: "rgba(15, 23, 42, 0.88)",
  border: "1px solid rgba(148, 163, 184, 0.24)",
  boxShadow: "0 24px 80px rgba(15, 23, 42, 0.45)",
} as const;

const titleStyle = {
  margin: 0,
  fontSize: "32px",
  lineHeight: 1.2,
} as const;

const copyStyle = {
  marginTop: "12px",
  color: "#cbd5e1",
  lineHeight: 1.7,
} as const;
