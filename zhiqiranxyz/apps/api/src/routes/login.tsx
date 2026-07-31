import { createFileRoute } from "@tanstack/react-router";

import {
  AuthPageShell,
  AuthSection,
  Field,
  LinkRow,
  SubmitButton,
  TextInput,
  mutedTextStyle,
} from "@/features/auth/auth-page-shell";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: LoginPage,
});

function LoginPage() {
  const search = Route.useSearch();

  return (
    <AuthPageShell
      title="手机号密码登录"
      description="登录成功后会在 `.zhiqiran.xyz` 根域下签发共享 Cookie，供各个二级站点统一读取。"
    >
      <AuthSection title="登录账号" copy="当前第一阶段仅开放手机号 + 密码登录。">
        <form method="post" action="/api/auth/login/password" style={formStyle}>
          <input type="hidden" name="returnTo" value={search.returnTo} />
          <Field label="手机号">
            <TextInput
              name="phone"
              type="tel"
              placeholder="请输入中国大陆手机号"
              autoComplete="tel"
              required
            />
          </Field>
          <Field label="密码">
            <TextInput
              name="password"
              type="password"
              placeholder="请输入登录密码"
              autoComplete="current-password"
              required
            />
          </Field>
          <SubmitButton>登录并返回业务站点</SubmitButton>
        </form>
      </AuthSection>

      <p style={mutedTextStyle}>
        表单将提交到 <code>POST /api/auth/login/password</code>，并在服务端完成
        Cookie 签发。
      </p>
      <LinkRow>
        还没有账号？<a href={`/register?returnTo=${encodeURIComponent(search.returnTo)}`}>去注册</a>
      </LinkRow>
      <LinkRow>
        忘记密码？<a href={`/forgot-password?returnTo=${encodeURIComponent(search.returnTo)}`}>找回密码</a>
      </LinkRow>
    </AuthPageShell>
  );
}

const formStyle = {
  display: "grid",
  gap: "14px",
} as const;
