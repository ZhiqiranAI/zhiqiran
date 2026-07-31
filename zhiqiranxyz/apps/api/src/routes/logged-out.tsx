import { createFileRoute } from "@tanstack/react-router";

import { AuthPageShell, LinkRow } from "@/features/auth/auth-page-shell";

export const Route = createFileRoute("/logged-out")({
  component: LoggedOutPage,
});

function LoggedOutPage() {
  return (
    <AuthPageShell
      title="统一认证会话已清理"
      description="当前登录态和共享 Cookie 已撤销完成，你可以重新登录，或者返回业务站点继续浏览公开内容。"
    >
      <LinkRow>
        <a href="/login">重新登录</a>
      </LinkRow>
      <LinkRow>
        <a href="https://www.zhiqiran.xyz/">返回 www.zhiqiran.xyz</a>
      </LinkRow>
    </AuthPageShell>
  );
}
