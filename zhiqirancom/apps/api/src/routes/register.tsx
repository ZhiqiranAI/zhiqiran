import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/register")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const search = Route.useSearch();
  const returnTo = search.returnTo;

  return (
    <main
      style={{
        fontFamily:
          "ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
        maxWidth: "560px",
        margin: "48px auto",
        padding: "24px",
        lineHeight: 1.6,
      }}
    >
      <h1>统一认证中心注册</h1>
      <p>第一阶段提供用户名 + 手机号 + 密码 + 短信验证码注册骨架。</p>

      <form method="post" action="/api/auth/register">
        <input type="hidden" name="returnTo" value={returnTo} />
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>用户名</span>
          <input
            name="username"
            type="text"
            required
            style={{
              display: "block",
              width: "100%",
              padding: "8px",
              marginTop: "4px",
            }}
          />
        </label>
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>手机号</span>
          <input
            name="phone"
            type="tel"
            required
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
            required
            style={{
              display: "block",
              width: "100%",
              padding: "8px",
              marginTop: "4px",
            }}
          />
        </label>
        <label style={{ display: "block", marginBottom: "12px" }}>
          <span>短信验证码</span>
          <input
            name="smsCode"
            type="text"
            required
            style={{
              display: "block",
              width: "100%",
              padding: "8px",
              marginTop: "4px",
            }}
          />
        </label>
        <button type="submit">注册并登录</button>
      </form>

      <p style={{ marginTop: "16px", color: "#666" }}>
        获取验证码请调用 `POST
        /api/auth/sms/send`，后续可扩展为短信按钮和微信扫码注册。
      </p>
    </main>
  );
}
