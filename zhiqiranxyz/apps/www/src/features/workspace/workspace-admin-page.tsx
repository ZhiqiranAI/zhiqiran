import { useAppStore } from "@/core/state/app-store";

import { AccessPanel } from "./access-panel";

const adminModules = [
  {
    title: "治理型 Skill 入口",
    description: "面向管理员的调度、审计与策略校验能力。",
  },
  {
    title: "权限策略检查",
    description: "统一查看当前角色是否满足高权限服务的访问条件。",
  },
  {
    title: "运行状态反馈",
    description: "为后续接入真实治理接口预留状态反馈与异常处理位。",
  },
];

export function WorkspaceAdminPage() {
  const identity = useAppStore((state) => state.identity);

  if (!identity.isAdmin) {
    return (
      <AccessPanel
        description="管理员入口只对具备 admin 权限的身份开放。你可以把顶部演示身份切换为管理员，查看高权限页面骨架。"
        title="当前身份不是管理员。"
      />
    );
  }

  return (
    <div className="stack-layout">
      <section className="section-card">
        <p className="section-eyebrow">管理员入口</p>
        <h2 className="section-title">这里承接治理型 Skill 与平台控制能力。</h2>
        <div className="permission-list">
          {adminModules.map((item) => (
            <article className="permission-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
