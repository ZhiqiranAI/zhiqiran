import { createFileRoute } from "@tanstack/react-router";

import {
  AuthPageShell,
  LinkRow,
  mutedTextStyle,
} from "@/features/auth/auth-page-shell";

export const Route = createFileRoute("/")({
  component: AuthHomePage,
});

function AuthHomePage() {
  return (
    <AuthPageShell
      title="统一认证中心已接入第一阶段能力"
      description="当前工程负责 zhiqiran.xyz 单域名 SSO 的注册、手机号密码登录、找回密码、会话查询、会话续期与登出。"
      aside={
        <>
          <h2 style={{ margin: 0, fontSize: "18px" }}>当前可用入口</h2>
          <ul
            style={{ margin: "14px 0 0", paddingLeft: "20px", lineHeight: 1.8 }}
          >
            <li>
              <a href="/login">/login</a>
            </li>
            <li>
              <a href="/register">/register</a>
            </li>
            <li>
              <a href="/forgot-password">/forgot-password</a>
            </li>
            <li>
              <a href="/logout">/logout</a>
            </li>
            <li>
              <a href="/api/health">/api/health</a>
            </li>
            <li>
              <a href="/api/auth/session">/api/auth/session</a>
            </li>
          </ul>
        </>
      }
    >
      <p style={mutedTextStyle}>
        生产接入时，请先执行 `apps/api/scripts/auth/apply-auth-foundation.ts` 对
        阿里云 RDS PostgreSQL 建表，再配置短信与会话密钥。
      </p>
      <LinkRow>
        业务主站消费统一认证会话时，直接读取 <code>/api/auth/session</code>{" "}
        即可。
      </LinkRow>
    </AuthPageShell>
  );
}
