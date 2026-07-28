import { Link } from "@tanstack/react-router";

import { useAppStore } from "@/core/state/app-store";
import { StatusBadge } from "@/shared/ui/status-badge";

export function WorkspaceHomePage() {
  const identity = useAppStore((state) => state.identity);

  return (
    <div className="stack-layout">
      <section className="section-card">
        <p className="section-eyebrow">工作台入口</p>
        <h2 className="section-title">当前身份：{identity.displayName ?? "访客用户"}</h2>
        <div className="workspace-summary-row">
          <StatusBadge tone={identity.isAuthenticated ? "success" : "warning"}>
            {identity.isAuthenticated ? "已登录" : "访客态"}
          </StatusBadge>
          <StatusBadge tone={identity.isAdmin ? "info" : "neutral"}>
            {identity.isAdmin ? "管理员" : identity.role ?? "未授权"}
          </StatusBadge>
        </div>
      </section>

      <div className="workspace-grid">
        <Link className="workspace-link-card" to="/workspace/overview">
          <h3>权限总览</h3>
          <p>查看当前身份可访问的页面、Skill 层级与受限能力。</p>
        </Link>
        <Link className="workspace-link-card" to="/workspace/admin">
          <h3>管理员入口</h3>
          <p>查看管理型 Skill、治理能力与更高权限的访问反馈。</p>
        </Link>
      </div>
    </div>
  );
}
