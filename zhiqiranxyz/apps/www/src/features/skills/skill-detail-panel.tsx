import { LoaderCircle, Play, ShieldAlert } from "lucide-react";

import { canAccessLevel, describeAccessLevel } from "@/core/auth/permissions";
import { skillClient } from "@/core/skill/client";
import type { SkillLaunchResult, SkillManifest } from "@/core/skill/types";
import { useAppStore } from "@/core/state/app-store";
import { ActionButton } from "@/shared/ui/action-button";

export function SkillDetailPanel({
  manifest,
  launchResult,
}: {
  readonly manifest: SkillManifest | null;
  readonly launchResult: SkillLaunchResult;
}) {
  const identity = useAppStore((state) => state.identity);
  const setLatestLaunchResult = useAppStore((state) => state.setLatestLaunchResult);

  if (!manifest) {
    return (
      <aside className="detail-panel detail-panel-empty">
        <p className="section-eyebrow">Skill 详情</p>
        <h2 className="section-title">先从左侧选择一个 Skill。</h2>
        <p className="detail-copy">选择后会在这里展示运行时支持、访问权限和统一调用入口。</p>
      </aside>
    );
  }

  const canLaunch = canAccessLevel(identity, manifest.accessLevel);

  return (
    <aside className="detail-panel">
      <p className="section-eyebrow">Skill 详情</p>
      <h2 className="section-title">{manifest.title}</h2>
      <p className="detail-copy">{manifest.summary}</p>

      <dl className="detail-list">
        <div>
          <dt>访问权限</dt>
          <dd>{describeAccessLevel(manifest.accessLevel)}</dd>
        </div>
        <div>
          <dt>运行状态</dt>
          <dd>{manifest.status}</dd>
        </div>
        <div>
          <dt>Skill 名称</dt>
          <dd>{manifest.skillName}</dd>
        </div>
        <div>
          <dt>目录格式</dt>
          <dd>{manifest.sourceFormat === "agent-skill" ? "SKILL.md bundle" : "builtin"}</dd>
        </div>
        {manifest.compatibility?.length ? (
          <div>
            <dt>兼容格式</dt>
            <dd>{manifest.compatibility.join(" / ")}</dd>
          </div>
        ) : null}
      </dl>

      <div className="detail-actions">
        <ActionButton
          disabled={!canLaunch}
          onClick={() => {
            void (async () => {
              setLatestLaunchResult({
                status: "running",
                message: "正在启动 Skill...",
              });

              const result = await skillClient.launch(
                {
                  skillId: manifest.id,
                  skillName: manifest.skillName,
                  input: {
                    source: "www",
                    category: manifest.category,
                  },
                  accessLevel: manifest.accessLevel,
                },
                {
                  identity,
                },
              );
              setLatestLaunchResult(result);
            })();
          }}
          type="button"
        >
          {launchResult.status === "running" ? <LoaderCircle className="spin" size={16} /> : <Play size={16} />}
          启动 Skill
        </ActionButton>
      </div>

      {!canLaunch ? (
        <div className="detail-warning">
          <ShieldAlert size={16} />
          <span>当前身份无权直接启动该 Skill，请切换演示身份或完成登录。</span>
        </div>
      ) : null}

      <div className="detail-result">
        <p className="section-eyebrow">最近一次调用</p>
        <p className="detail-copy">
          {launchResult.status === "success"
            ? launchResult.data?.result.content
            : launchResult.message ?? "还没有发起调用。"}
        </p>
      </div>
    </aside>
  );
}
