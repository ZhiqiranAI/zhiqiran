import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/callback")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: CallbackPage,
});

function CallbackPage() {
  const search = Route.useSearch();
  const target = search.returnTo || "/";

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
      <h1>认证回调处理中</h1>
      <p>如果页面没有自动跳转，请点击下面的链接继续。</p>
      <p>
        <a href={`/api/auth/callback?returnTo=${encodeURIComponent(target)}`}>
          继续完成登录
        </a>
      </p>
    </main>
  );
}
