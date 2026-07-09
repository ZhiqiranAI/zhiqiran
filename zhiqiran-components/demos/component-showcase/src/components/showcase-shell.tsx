import type { ReactNode } from "react";

import { Link, Outlet } from "@tanstack/react-router";

import {
  FEEDBACK_SHOWCASE_MODULES,
  type DocRow,
  type ShowcaseModule,
} from "../content/modules";

export function ShowcaseLayout() {
  return (
    <div className="showcase-root">
      <div className="showcase-shell">
        <aside className="showcase-sidebar">
          <div className="showcase-brand">
            <div className="showcase-kicker">ZHIQIRAN</div>
            <h1>用户反馈组件工作台</h1>
            <p>当前导航聚焦直接反馈给用户的组件，集中验证教学辅助与题目作答两类核心交互。</p>
          </div>

          <nav className="sidebar-nav" aria-label="反馈组件导航">
            {FEEDBACK_SHOWCASE_MODULES.map((module) => (
              <Link
                key={module.id}
                to={module.path}
              className="nav-link"
              activeProps={{ "data-active": "true" }}
              >
                <span>{module.title}</span>
                <small>{module.packages.length} 个包</small>
              </Link>
            ))}
          </nav>
        </aside>

        <main className="showcase-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function OverviewHero() {
  return (
    <section className="hero-banner">
      <div className="hero-copy">
        <div className="showcase-kicker">反馈组件工作台</div>
        <h2>聚焦用户反馈组件的精简工作台</h2>
        <p>
          当前演示聚焦所有直接面向用户的反馈组件，统一覆盖教学辅助与题目作答链路，避免非前台组件干扰验证过程。
        </p>
      </div>
      <div className="hero-metrics">
        <MetricCard label="重点模块" value={String(FEEDBACK_SHOWCASE_MODULES.length)} />
        <MetricCard label="当前目标" value="用户反馈" />
        <MetricCard label="调试方式" value="配置 + 指令" />
        <MetricCard label="布局模式" value="聚焦式" />
      </div>
    </section>
  );
}

export function ModulePageScaffold({
  module,
  interaction,
  footerNote,
}: {
  module: ShowcaseModule;
  interaction: ReactNode;
  footerNote?: ReactNode;
}) {
  return (
    <div className="page-stack">
      <section className="page-hero">
        <div className="page-hero-copy">
          <div className="showcase-kicker">模块</div>
          <h2>{module.title}</h2>
          <p>{module.summary}</p>
        </div>
        <div className="package-list">
          {module.packages.map((pkg) => (
            <span key={pkg} className="package-chip">
              {pkg}
            </span>
          ))}
        </div>
      </section>

      <section className="page-section">
        <div className="section-head">
          <div>
            <h3>交互调试区</h3>
            <p>在独立预览舞台中运行真实组件，保留原始渲染节奏与空间尺寸。</p>
          </div>
        </div>
        {interaction}
      </section>

      <div className="info-grid">
        <section className="page-section">
          <div className="section-head">
            <div>
              <h3>组件文档区</h3>
              <p>统一列出覆盖能力、关键参数与事件说明。</p>
            </div>
          </div>
          <div className="documentation-stack">
            <Panel title="覆盖范围" subtitle="该模块中的组件与能力清单">
              <ul className="coverage-list">
                {module.coverage.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Panel>
            <Panel title="参数配置表" subtitle="开发接入时最关键的参数">
              <DocTable rows={module.props} />
            </Panel>
            <Panel title="事件说明" subtitle="站点中同步观察到的回调或方法">
              <DocTable rows={module.events} />
            </Panel>
          </div>
        </section>

        <section className="page-section">
          <CodePanel code={module.code} />
          {footerNote ? <div className="page-note">{footerNote}</div> : null}
        </section>
      </div>
    </div>
  );
}

export function OverviewCards() {
  return (
    <section className="module-card-grid">
      {FEEDBACK_SHOWCASE_MODULES.map((module) => (
        <Link
          key={module.id}
          to={module.path}
          className="module-card"
          activeProps={{ "data-active": "true" }}
        >
          <div className="showcase-kicker">模块</div>
          <h3>{module.title}</h3>
          <p>{module.summary}</p>
          <div className="module-card-footer">
            <span>{module.packages.length} 个包</span>
            <span>进入页面</span>
          </div>
        </Link>
      ))}
    </section>
  );
}

export function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h4>{title}</h4>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

export function CodePanel({ code }: { code: string }) {
  return (
    <Panel title="代码示例区" subtitle="示例代码可直接复制复用">
      <CodeCopyBlock code={code} />
    </Panel>
  );
}

export function CodeCopyBlock({ code }: { code: string }) {
  async function handleCopy() {
    await navigator.clipboard.writeText(code);
  }

  return (
    <>
      <div className="code-toolbar">
        <span>TSX / 使用示例</span>
        <button type="button" className="showcase-button" onClick={() => void handleCopy()}>
          复制代码
        </button>
      </div>
      <pre className="code-block">
        <code>{code}</code>
      </pre>
    </>
  );
}

export function DocTable({ rows }: { rows: readonly DocRow[] }) {
  return (
    <div className="doc-table">
      {rows.map((row) => (
        <div key={row.name} className="doc-row">
          <div className="doc-name">{row.name}</div>
          <div className="doc-detail">{row.detail}</div>
        </div>
      ))}
    </div>
  );
}

export function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function JsonCard({ title, data }: { title: string; data: unknown }) {
  return (
    <div className="json-card">
      <div className="json-card-title">{title}</div>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}
