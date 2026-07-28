import { canAccessLevel } from "@/core/auth/permissions";
import { skillCatalog } from "@/core/skill/catalog";
import { useAppStore } from "@/core/state/app-store";

import { AccessPanel } from "./access-panel";

export function WorkspaceOverviewPage() {
  const identity = useAppStore((state) => state.identity);

  if (!identity.isAuthenticated) {
    return (
      <AccessPanel
        description="工作台总览需要登录态才能继续访问。你可以在顶部切换演示身份，预览不同角色的访问结果。"
        title="当前为访客态，暂不可进入工作台总览。"
      />
    );
  }

  const availableSkills = skillCatalog.filter((item) =>
    canAccessLevel(identity, item.accessLevel),
  );

  return (
    <div className="stack-layout">
      <section className="section-card">
        <p className="section-eyebrow">权限总览</p>
        <h2 className="section-title">当前角色可访问 {availableSkills.length} 个 Skill 入口。</h2>
        <div className="permission-list">
          {availableSkills.map((item) => (
            <article className="permission-card" key={item.id}>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
