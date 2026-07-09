import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/logout")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: LogoutPage,
});

function LogoutPage() {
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
      <h1>退出登录</h1>
      <p>确认要清除统一认证会话吗？</p>

      <form method="post" action="/api/auth/logout">
        <input type="hidden" name="returnTo" value={search.returnTo} />
        <button type="submit">确认退出</button>
      </form>

      <p style={{ marginTop: "16px" }}>
        <a href="/login">返回登录页</a>
      </p>
    </main>
  );
}
