import { QUESTION_PLAYGROUND_PRESETS } from "@zhiqiran/question-playground";
import { playgroundSceneCatalog } from "@zhiqiran/demo-playground";

import { SHOWCASE_MODULES } from "../content/modules";
import { OverviewCards, OverviewHero, Panel } from "../components/showcase-shell";

export function HomePage() {
  return (
    <div className="page-stack">
      <OverviewHero />
      <OverviewCards />
      <div className="info-grid">
        <section className="page-section">
          <Panel title="重构说明" subtitle="本轮优化围绕路由、布局隔离和样式作用域展开">
            <ul className="coverage-list">
              <li>引入 TanStack Router，导航切换改为真实路由跳转。</li>
              <li>每个模块独立页面懒加载，避免单页聚合造成的初始渲染拥堵。</li>
              <li>预览舞台与文档区分离，修复第三方组件受全局主题污染的问题。</li>
              <li>统一响应式栅格系统，保证宽屏与窄屏下组件容器尺寸稳定。</li>
            </ul>
          </Panel>
        </section>

        <section className="page-section">
          <Panel title="覆盖统计" subtitle="当前演示站点承载的真实模块与预设能力">
            <div className="doc-table">
              <div className="doc-row">
                <div className="doc-name">模块页面</div>
                <div className="doc-detail">{SHOWCASE_MODULES.length} 个模块专属路由页面。</div>
              </div>
              <div className="doc-row">
                <div className="doc-name">题型预设</div>
                <div className="doc-detail">{QUESTION_PLAYGROUND_PRESETS.length} 个题型体验预设。</div>
              </div>
              <div className="doc-row">
                <div className="doc-name">联调场景</div>
                <div className="doc-detail">{Object.values(playgroundSceneCatalog).length} 个 playground 场景。</div>
              </div>
              <div className="doc-row">
                <div className="doc-name">加载策略</div>
                <div className="doc-detail">导航链接按页面懒加载，降低首页首屏包体。</div>
              </div>
            </div>
          </Panel>
        </section>
      </div>
    </div>
  );
}
