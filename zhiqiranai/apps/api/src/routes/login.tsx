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
        当前登录入口会跳转到 `auth.zhiqiranai.com` 统一认证中心完成 OAuth 2.0
        登录，再回到当前网关建立 `.zhiqiran.ai` 本地主域会话。
      </p>

      <form method="post" action="/api/auth/login">
        <input type="hidden" name="returnTo" value={search.returnTo} />
        <button type="submit">前往统一登录</button>
      </form>

      <p style={{ marginTop: "16px", color: "#666" }}>
        退出登录请访问 <a href="/logout">/logout</a>
      </p>
    </main>
  );
}
