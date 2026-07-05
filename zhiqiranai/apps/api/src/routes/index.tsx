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
        <li>`/logout`：统一认证中心退出页</li>
        <li>`/api/health`：健康检查</li>
        <li>`/api/auth/login`：密码登录接口</li>
        <li>`/api/auth/session`：当前会话</li>
        <li>`/api/auth/refresh`：会话续期</li>
        <li>`/api/auth/logout`：统一登出接口</li>
        <li>`/api/users/me`：当前用户</li>
        <li>`/api/zhiqishu/sessions`：知其数会话列表</li>
        <li>`/api/zhiqishu/ask/stream`：知其数 SSE 示例</li>
        <li>`/api/zhiqiwen/sessions`：知其文会话列表</li>
        <li>`/api/zhiqiwen/ask/stream`：知其文 SSE 示例</li>
      </ul>
    </main>
  );
}
