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
        当前为统一认证中心第一阶段骨架，实现了账号/手机号密码登录、OAuth 2.0
        授权端点、注册入口与短信验证码发送接口。
      </p>

      <form method="post" action="/api/auth/login">
        <input type="hidden" name="returnTo" value={search.returnTo} />
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>登录方式</span>
          <select
            name="credentialType"
            defaultValue="username"
            style={{
              display: "block",
              width: "100%",
              padding: "8px",
              marginTop: "4px",
            }}
          >
            <option value="username">用户名</option>
            <option value="phone">手机号</option>
          </select>
        </label>
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>账号/手机号</span>
          <input
            name="credential"
            type="text"
            defaultValue=""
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
        注册入口请访问{" "}
        <a href={`/register?returnTo=${encodeURIComponent(search.returnTo)}`}>
          /register
        </a>
      </p>

      <p style={{ marginTop: "8px", color: "#666" }}>
        退出登录请访问 <a href="/logout">/logout</a>
      </p>
    </main>
  );
}
