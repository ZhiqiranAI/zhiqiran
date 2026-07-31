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

export const Route = createFileRoute("/register")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: typeof search.returnTo === "string" ? search.returnTo : "",
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const search = Route.useSearch();

  return (
    <AuthPageShell
      title="手机号注册并立即建立登录态"
      description="完成短信验证码校验后，认证中心会创建账号、写入密码凭据，并直接签发共享会话。"
    >
      <AuthSection title="先发送验证码" copy="短信发送能力由阿里云短信服务承载。">
        <form method="post" action="/api/auth/sms/send-code" style={formStyle}>
          <Field label="手机号">
            <TextInput
              name="phone"
              type="tel"
              placeholder="请输入注册手机号"
              autoComplete="tel"
              required
            />
          </Field>
          <input type="hidden" name="scene" value="register" />
          <SubmitButton type="submit" style={secondaryButtonStyle}>
            发送注册验证码
          </SubmitButton>
        </form>
      </AuthSection>

      <div style={dividerStyle} />

      <AuthSection title="完成注册" copy="验证码校验通过后，会自动为当前账号创建统一登录会话。">
        <form method="post" action="/api/auth/register" style={formStyle}>
          <input type="hidden" name="returnTo" value={search.returnTo} />
          <Field label="手机号">
            <TextInput name="phone" type="tel" autoComplete="tel" required />
          </Field>
          <Field label="显示名称">
            <TextInput
              name="displayName"
              type="text"
              placeholder="可选，不填则自动生成"
              autoComplete="nickname"
            />
          </Field>
          <Field label="登录密码">
            <TextInput
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </Field>
          <Field label="短信验证码">
            <TextInput name="smsCode" type="text" inputMode="numeric" required />
          </Field>
          <SubmitButton>注册并登录</SubmitButton>
        </form>
      </AuthSection>

      <p style={mutedTextStyle}>
        发送验证码表单会直接调用 <code>POST /api/auth/sms/send-code</code>，注册表单则提交到{" "}
        <code>POST /api/auth/register</code>。
      </p>
      <LinkRow>
        已有账号？<a href={`/login?returnTo=${encodeURIComponent(search.returnTo)}`}>直接登录</a>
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
