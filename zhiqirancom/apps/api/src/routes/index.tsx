import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: ApiHomePage,
});

function ApiHomePage() {
  return (
    <main
      style={{
        fontFamily:
          "ui-sans-serif, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
        padding: "32px",
        lineHeight: 1.6,
      }}
    >
      <h1>@zhiqiran/api</h1>
      <p>知其然统一后端 API 与统一认证中心骨架已初始化。</p>
      <ul>
        <li>`/login`：统一认证中心登录页</li>
        <li>`/register`：统一认证中心注册页</li>
        <li>`/logout`：统一认证中心退出页</li>
        <li>`/api/health`：健康检查</li>
        <li>`/api/auth/login`：密码登录接口</li>
        <li>`/api/auth/register`：手动注册接口</li>
        <li>`/api/auth/sms/send`：短信验证码发送接口</li>
        <li>`/api/auth/$`：TanStack Auth catch-all</li>
        <li>`/api/auth/session`：当前会话</li>
        <li>`/api/auth/refresh`：会话续期</li>
        <li>`/api/auth/logout`：统一登出接口</li>
        <li>`/oauth2/authorize`：OAuth 授权端点</li>
        <li>`/oauth2/token`：OAuth 令牌端点</li>
        <li>`/oauth2/jwks`：JWKS 公钥端点</li>
        <li>`/oauth2/userinfo`：OIDC 用户信息端点</li>
        <li>`/api/users/me`：当前用户</li>
        <li>`/api/uploads/image`：图片上传接口</li>
      </ul>
    </main>
  );
}
