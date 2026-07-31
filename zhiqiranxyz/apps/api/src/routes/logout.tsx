import { createFileRoute } from "@tanstack/react-router";

import {
  AuthPageShell,
  AuthSection,
  LinkRow,
  SubmitButton,
} from "@/features/auth/auth-page-shell";

export const Route = createFileRoute("/logout")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: LogoutPage,
});

function LogoutPage() {
  const search = Route.useSearch();

  return (
    <AuthPageShell
      title="退出统一认证会话"
      description="确认退出后，认证中心会吊销当前会话记录，并清除 `.zhiqiran.xyz` 根域共享 Cookie。"
    >
      <AuthSection title="确认退出" copy="退出后需要重新登录才能继续访问受保护能力。">
        <form method="post" action="/api/auth/logout" style={formStyle}>
          <input type="hidden" name="returnTo" value={search.returnTo} />
          <SubmitButton>确认退出登录</SubmitButton>
        </form>
      </AuthSection>
      <LinkRow>
        改变主意了？<a href="/login">返回登录页</a>
      </LinkRow>
    </AuthPageShell>
  );
}

const formStyle = {
  display: "grid",
  gap: "14px",
} as const;
