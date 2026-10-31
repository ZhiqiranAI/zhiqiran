import { SectionCard } from "@/shared/ui/section-card";
import { toolLinkOrigin } from "@/core/skill/tool-links";
const origin = toolLinkOrigin();
export function SkillsPage() {
  return (
    <div className="stack-layout">
      <SectionCard eyebrow="工具目录" title="选择独立工具入口">
        <p>
          主站只提供导航，不在这里执行工具。工具按当前账号独立核验权限，无需绑定课程或班级。
        </p>
      </SectionCard>
      <section className="skill-grid">
        <article>
          <h2>提示词工作坊</h2>
          <p>准备中。优化、迭代和资产功能尚未开放。</p>
          <a href={origin + "/prompt-optimizer"}>进入提示词工作坊</a>
        </article>
        <article>
          <h2>资料问答实验台</h2>
          <p>准备中。资料处理与问答执行尚未开放。</p>
          <a href={origin + "/document-qa"}>进入资料问答实验台</a>
        </article>
      </section>
    </div>
  );
}
