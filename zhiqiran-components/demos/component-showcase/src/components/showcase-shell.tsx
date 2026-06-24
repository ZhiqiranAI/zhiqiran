import type { ReactNode } from "react";

import { Link, Outlet } from "@tanstack/react-router";

import { SHOWCASE_MODULES, type DocRow, type ShowcaseModule } from "../content/modules";

export function ShowcaseLayout() {
  return (
    <div className="showcase-root">
      <div className="showcase-shell">
        <aside className="showcase-sidebar">
          <div className="showcase-brand">
            <div className="showcase-kicker">ZHIQIRAN</div>
            <h1>组件集成展示平台</h1>
            <p>多页面路由化演示站点，按模块独立承载真实组件、文档与调试能力。</p>
          </div>

          <nav className="sidebar-nav" aria-label="组件分类导航">
          <Link to="/" className="nav-link" activeProps={{ "data-active": "true" }}>
              <span>总览首页</span>
              <small>{SHOWCASE_MODULES.length} 个模块</small>
            </Link>
            {SHOWCASE_MODULES.map((module) => (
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
        <div className="showcase-kicker">Demos / Routed Showcase</div>
        <h2>路由拆分后的标准化组件展示站</h2>
        <p>
          每个模块独立成页，展示区域与文档区域完全分离，避免多组件并排堆叠导致的尺寸污染、主题继承冲突与交互错位。
        </p>
      </div>
      <div className="hero-metrics">
        <MetricCard label="模块路由" value={String(SHOWCASE_MODULES.length)} />
        <MetricCard label="全局导航" value="常驻" />
        <MetricCard label="加载策略" value="懒加载" />
        <MetricCard label="布局模式" value="响应式" />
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
          <div className="showcase-kicker">Module</div>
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
      {SHOWCASE_MODULES.map((module) => (
        <Link
          key={module.id}
          to={module.path}
          className="module-card"
          activeProps={{ "data-active": "true" }}
        >
          <div className="showcase-kicker">Module</div>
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
        <span>TSX / Usage Sample</span>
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
