import { ArrowRight, Layers3, Shield, Workflow } from "lucide-react";

import { runtimeEnv } from "@/core/config/runtime-env";
import { useAppStore } from "@/core/state/app-store";
import { ActionButton } from "@/shared/ui/action-button";
import { SectionCard } from "@/shared/ui/section-card";
import { StatusBadge } from "@/shared/ui/status-badge";

export function HomePage() {
  const availableSkills = useAppStore((state) => state.availableSkills);

  return (
    <div className="stack-layout">
      <section className="hero-grid">
        <div className="hero-card hero-copy">
          <p className="hero-kicker">Skill 服务主站</p>
          <h1>把 Skill 的部署、访问与使用路径，统一收拢到 zhiqiran.xyz。</h1>
          <p className="hero-text">
            主站基于 `zhiqiran-shared` 已完成的运行时能力构建，负责承接前端交互层、权限路由、状态管理与终端用户的统一访问入口。
          </p>
          <div className="hero-actions">
            <ActionButton href="/skills">
              进入 Skill 工作台
              <ArrowRight size={18} />
            </ActionButton>
            <ActionButton href="/workspace/overview" tone="secondary">
              查看权限总览
            </ActionButton>
            <ActionButton href={runtimeEnv.authLoginUrl} tone="secondary">
              去认证中心登录
            </ActionButton>
            <ActionButton href={runtimeEnv.authRegisterUrl} tone="secondary">
              手机号注册
            </ActionButton>
            <ActionButton href={runtimeEnv.authForgotPasswordUrl} tone="secondary">
              找回密码
            </ActionButton>
          </div>
        </div>

        <div className="hero-card hero-status">
          <div className="metric-block">
            <span>当前可编排 Skill</span>
            <strong>{availableSkills.length}</strong>
          </div>
          <div className="metric-block">
            <span>权限层级</span>
            <strong>公开 / 登录 / 管理员</strong>
          </div>
          <div className="badge-row">
            <StatusBadge tone="success">shared runtime</StatusBadge>
            <StatusBadge tone="info">router ready</StatusBadge>
            <StatusBadge tone="warning">state managed</StatusBadge>
          </div>
        </div>
      </section>

      <section className="feature-grid">
        <SectionCard eyebrow="统一入口" title="让 Skill 服务不再散落在多个工程和页面里。">
          <p>
            主站将服务入口、权限控制与运行状态聚合成同一套界面语言，终端用户不需要理解底层工程结构，也能清楚知道去哪里访问什么能力。
          </p>
        </SectionCard>
        <SectionCard eyebrow="运行时适配" title="与 zhiqiran-shared 的能力契约保持一致。">
          <p>
            前端统一围绕 Skill Runtime 类型约定、AI 指令治理语义与平台鉴权能力来组织调用层，不在 UI 层重复发明底层协议。
          </p>
        </SectionCard>
        <SectionCard eyebrow="权限路由" title="把访问资格、受限状态和下一步动作讲清楚。">
          <p>
            无论是访客、已登录用户还是管理员，都能在进入某个页面时立刻理解自己可以做什么、缺什么、下一步该如何继续。
          </p>
        </SectionCard>
      </section>

      <section className="capability-panel">
        <div className="panel-heading">
          <p className="section-eyebrow">基座能力</p>
          <h2 className="section-title">主站现在已经具备后续接 Skill 的基础框架。</h2>
        </div>
        <div className="pillars-grid">
          {[
            {
              icon: Layers3,
              title: "模块化目录",
              content: "按 core / features / shared 拆分结构，让工程扩展时仍然保持清晰边界。",
            },
            {
              icon: Workflow,
              title: "统一调用层",
              content: "Skill 客户端负责校验访问权限、发出跨模块事件并统一处理成功/失败状态。",
            },
            {
              icon: Shield,
              title: "受控访问",
              content: "基于 shared 鉴权语义和主站状态管理，稳定承接访客、登录态与管理员态。",
            },
          ].map(({ icon: Icon, title, content }) => (
            <article className="pillar-card" key={title}>
              <Icon className="pillar-icon" size={20} />
              <h3>{title}</h3>
              <p>{content}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
