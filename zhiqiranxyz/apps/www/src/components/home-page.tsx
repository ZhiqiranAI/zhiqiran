import {
  ArrowRight,
  Layers3,
  Package2,
  Route,
  Sparkles,
  Workflow,
} from "lucide-react";

import { createZhiqiranxyzBlueprint } from "@zhiqiranxyz/core";

const blueprint = createZhiqiranxyzBlueprint("zhiqiranxyz");

const highlights = [
  {
    title: "Workspace 接入完成",
    description: "www 已作为 zhiqiranxyz 的正式应用入口，替代旧 sandbox 验证工程。",
    icon: Layers3,
  },
  {
    title: "共享包已联通",
    description: "首页直接消费 @zhiqiranxyz/core，确保应用层与共享层不是孤立关系。",
    icon: Package2,
  },
  {
    title: "TanStack 路由已就位",
    description: "当前首页使用 TanStack Router 文件路由，可以在此基础上继续扩展真实页面。",
    icon: Route,
  },
];

const nextSteps = [
  "继续新增业务路由，并复用统一页面壳层。",
  "在 packages 下沉共享类型、配置与业务工具。",
  "把 www 纳入后续产品页面与演示入口的持续开发。",
];

export function HomePage() {
  return (
    <main className="workspace-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow">
            <Sparkles size={16} aria-hidden="true" />
            TanStack Start Ready
          </span>
          <h1>zhiqiranxyz 的前端入口，现在是 `www` 了。</h1>
          <p>
            这个应用承担 `zhiqiranxyz` 在当前 Workspace 中的正式 Web
            入口角色，保留了 Monorepo 的共享包结构，同时切换到了更适合持续扩展的
            TanStack Start 基座。
          </p>
          <div className="hero-actions">
            <a className="primary-action" href="#structure">
              查看工程结构
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <a className="secondary-action" href="#next-steps">
              查看下一步
            </a>
          </div>
        </div>
        <aside className="status-board" aria-label="工程状态概览">
          <div className="status-chip">apps/www</div>
          <div className="status-chip">packages/core</div>
          <div className="status-chip">React 19</div>
          <div className="status-chip">@tanstack/react-start</div>
          <div className="status-metric">
            <span>当前主应用</span>
            <strong>{blueprint.appDirs[0]}</strong>
          </div>
          <div className="status-metric">
            <span>共享包目录</span>
            <strong>{blueprint.packageDirs[0]}</strong>
          </div>
        </aside>
      </section>

      <section className="content-section" id="structure">
        <div className="section-heading">
          <span>工程结构</span>
          <h2>Monorepo 结构保持不变，应用入口升级为 TanStack。</h2>
        </div>
        <div className="highlight-grid">
          {highlights.map(({ title, description, icon: Icon }) => (
            <article className="info-card" key={title}>
              <div className="card-icon">
                <Icon size={20} aria-hidden="true" />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="content-section info-layout">
        <article className="path-card">
          <div className="section-heading">
            <span>接入快照</span>
            <h2>应用层与共享层已经形成真实依赖。</h2>
          </div>
          <dl className="path-list">
            <div>
              <dt>应用目录</dt>
              <dd>{blueprint.appDirs.join(", ")}</dd>
            </div>
            <div>
              <dt>共享目录</dt>
              <dd>{blueprint.packageDirs.join(", ")}</dd>
            </div>
            <div>
              <dt>工程名称</dt>
              <dd>{blueprint.name}</dd>
            </div>
          </dl>
        </article>

        <article className="timeline-card" id="next-steps">
          <div className="section-heading">
            <span>开发下一步</span>
            <h2>可以在这个入口上继续长出真实页面和产品流转。</h2>
          </div>
          <ol className="timeline-list">
            {nextSteps.map((step) => (
              <li key={step}>
                <Workflow size={18} aria-hidden="true" />
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </article>
      </section>
    </main>
  );
}
