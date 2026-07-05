import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: LoginPage,
});

function LoginPage() {
  const search = Route.useSearch();

  return (
    <main
      style={{
        fontFamily:
          "ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
        maxWidth: "480px",
        margin: "48px auto",
        padding: "24px",
        lineHeight: 1.6,
      }}
    >
      <h1>统一认证中心</h1>
      <p>
        当前为认证中心骨架实现，默认提供演示登录能力，后续可切换到真实统一认证服务。
      </p>

      <form method="post" action="/api/auth/login">
        <input type="hidden" name="returnTo" value={search.returnTo} />
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>邮箱</span>
          <input
            name="email"
            type="email"
            defaultValue="demo@zhiqiran.ai"
            style={{
              display: "block",
              width: "100%",
              padding: "8px",
              marginTop: "4px",
            }}
          />
        </label>
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>密码</span>
          <input
            name="password"
            type="password"
            defaultValue="zhiqiran123"
            style={{
              display: "block",
              width: "100%",
              padding: "8px",
              marginTop: "4px",
            }}
          />
        </label>
        <button type="submit">登录</button>
      </form>

      <p style={{ marginTop: "16px", color: "#666" }}>
        退出登录请访问 <a href="/logout">/logout</a>
      </p>
    </main>
  );
}
