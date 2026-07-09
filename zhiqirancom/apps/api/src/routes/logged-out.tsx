import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/logged-out")({
  component: LoggedOutPage,
});

function LoggedOutPage() {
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
      <h1>已退出统一认证中心</h1>
      <p>当前会话已清理完成，你可以重新登录，或返回业务站点继续浏览。</p>
      <p>
        <a href="/login">重新登录</a>
      </p>
    </main>
  );
}
