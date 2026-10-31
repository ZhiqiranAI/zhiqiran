import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/manage/tools")({
  component: () => (
    <main>
      <h1>工具管理</h1>
      <p>管理功能尚未开放；中央账号标记不授予工具管理权限。</p>
      <a href="/">返回工具目录</a>
    </main>
  ),
});
