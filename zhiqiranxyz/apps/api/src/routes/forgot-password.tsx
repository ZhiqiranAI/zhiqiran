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

export const Route = createFileRoute("/forgot-password")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const search = Route.useSearch();

  return (
    <AuthPageShell
      title="手机号验证码找回密码"
      description="重置成功后，认证中心会撤销该账号已有会话，避免旧会话继续生效。"
    >
      <AuthSection title="先发送验证码" copy="仅已注册手机号可发送找回密码验证码。">
        <form method="post" action="/api/auth/sms/send-code" style={formStyle}>
          <Field label="手机号">
            <TextInput
              name="phone"
              type="tel"
              placeholder="请输入已注册手机号"
              autoComplete="tel"
              required
            />
          </Field>
          <input type="hidden" name="scene" value="reset_password" />
          <SubmitButton type="submit" style={secondaryButtonStyle}>
            发送找回密码验证码
          </SubmitButton>
        </form>
      </AuthSection>

      <div style={dividerStyle} />

      <AuthSection title="重置密码" copy="密码修改成功后，请重新回到登录页完成身份验证。">
        <form method="post" action="/api/auth/password/reset" style={formStyle}>
          <input type="hidden" name="returnTo" value={search.returnTo} />
          <Field label="手机号">
            <TextInput name="phone" type="tel" autoComplete="tel" required />
          </Field>
          <Field label="短信验证码">
            <TextInput name="smsCode" type="text" inputMode="numeric" required />
          </Field>
          <Field label="新密码">
            <TextInput
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
            />
          </Field>
          <SubmitButton>验证并更新密码</SubmitButton>
        </form>
      </AuthSection>

      <p style={mutedTextStyle}>
        重置密码接口为 <code>POST /api/auth/password/reset</code>，完成后会跳回登录页。
      </p>
      <LinkRow>
        想直接登录？<a href={`/login?returnTo=${encodeURIComponent(search.returnTo)}`}>返回登录页</a>
      </LinkRow>
    </AuthPageShell>
  );
}

const formStyle = {
  display: "grid",
  gap: "14px",
} as const;

const dividerStyle = {
  height: "1px",
  margin: "22px 0",
  background: "rgba(148, 163, 184, 0.16)",
} as const;

const secondaryButtonStyle = {
  background: "#e2e8f0",
  color: "#0f172a",
} as const;
