import { canAccessLevel } from "@/core/auth/permissions";
import { useAppStore } from "@/core/state/app-store";

import { AccessPanel } from "./access-panel";

export function WorkspaceOverviewPage() {
  const identity = useAppStore((state) => state.identity);
  const availableSkillCatalog = useAppStore((state) => state.availableSkills);

  if (!canAccessLevel(identity, "authenticated")) {
    return (
      <AccessPanel
        description="工作台总览需要登录态才能继续访问。请先前往统一认证中心完成登录，或先注册账号后再返回主站。"
        title="当前为访客态，暂不可进入工作台总览。"
      />
    );
  }

  const availableSkills = availableSkillCatalog.filter((item) =>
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
