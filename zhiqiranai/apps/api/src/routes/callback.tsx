import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/callback")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
    code: typeof search.code === "string" ? search.code : "",
    state: typeof search.state === "string" ? search.state : "",
  }),
  component: CallbackPage,
});

function CallbackPage() {
  const search = Route.useSearch();
  const params = new URLSearchParams();
  if (search.returnTo) {
    params.set("returnTo", search.returnTo);
  }
  if (search.code) {
    params.set("code", search.code);
  }
  if (search.state) {
    params.set("state", search.state);
  }
  const callbackHref = `/api/auth/callback?${params.toString()}`;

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
      <p>如果页面没有自动跳转，请点击下面的链接继续完成授权回调。</p>
      <p>
        <a href={callbackHref}>继续完成登录</a>
      </p>
    </main>
  );
}
