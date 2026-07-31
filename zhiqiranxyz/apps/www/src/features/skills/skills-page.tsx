import { useMemo } from "react";

import { useAppStore } from "@/core/state/app-store";
import { SectionCard } from "@/shared/ui/section-card";

import { SkillCard } from "./skill-card";
import { SkillDetailPanel } from "./skill-detail-panel";

const filters = [
  { value: "all", label: "全部" },
  { value: "writing", label: "写作" },
  { value: "reading", label: "阅读" },
  { value: "planning", label: "规划" },
  { value: "operations", label: "治理" },
] as const;

export function SkillsPage() {
  const availableSkills = useAppStore((state) => state.availableSkills);
  const selectedSkillId = useAppStore((state) => state.selectedSkillId);
  const skillFilter = useAppStore((state) => state.skillFilter);
  const latestLaunchResult = useAppStore((state) => state.latestLaunchResult);
  const setSkillFilter = useAppStore((state) => state.setSkillFilter);
  const selectSkill = useAppStore((state) => state.selectSkill);

  const visibleSkills = useMemo(() => {
    if (skillFilter === "all") {
      return availableSkills;
    }

    return availableSkills.filter((item) => item.category === skillFilter);
  }, [availableSkills, skillFilter]);

  const selectedSkill =
    visibleSkills.find((item) => item.id === selectedSkillId) ??
    availableSkills.find((item) => item.id === selectedSkillId) ??
    null;

  return (
    <div className="stack-layout">
      <SectionCard eyebrow="Skill 工作台" title="在统一的服务矩阵里启动、查看并管理各类 Skill。">
        <p>
          这里承接了 Skill 列表、访问权限提示、统一调用入口和最近一次运行结果，后续新增
          Skill 时只需要按标准目录补充 bundle 或服务接入即可。
        </p>
      </SectionCard>

      <section className="skill-hub">
        <div className="skill-list-panel">
          <div className="filter-row" role="tablist" aria-label="Skill 分类">
            {filters.map((filter) => (
              <button
                aria-selected={skillFilter === filter.value}
                className={`filter-chip ${skillFilter === filter.value ? "filter-chip-active" : ""}`}
                key={filter.value}
                onClick={() => setSkillFilter(filter.value)}
                role="tab"
                type="button"
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="skill-grid">
            {visibleSkills.map((manifest) => (
              <SkillCard
                active={manifest.id === selectedSkill?.id}
                key={manifest.id}
                manifest={manifest}
                onSelect={() => selectSkill(manifest.id)}
              />
            ))}
          </div>
        </div>

        <SkillDetailPanel launchResult={latestLaunchResult} manifest={selectedSkill} />
      </section>
    </div>
  );
}
