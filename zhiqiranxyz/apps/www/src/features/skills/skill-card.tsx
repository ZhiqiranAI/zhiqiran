import { LockKeyhole, Sparkles } from "lucide-react";

import { describeAccessLevel } from "@/core/auth/permissions";
import type { SkillManifest } from "@/core/skill/types";
import { StatusBadge } from "@/shared/ui/status-badge";

export function SkillCard({
  manifest,
  active,
  onSelect,
}: {
  readonly manifest: SkillManifest;
  readonly active: boolean;
  readonly onSelect: () => void;
}) {
  return (
    <button
      className={`skill-card ${active ? "skill-card-active" : ""}`}
      onClick={onSelect}
      type="button"
    >
      <div className="skill-card-head">
        <StatusBadge tone={manifest.status === "ready" ? "success" : manifest.status === "preview" ? "info" : "warning"}>
          {manifest.status}
        </StatusBadge>
        <span className="skill-access">
          {manifest.accessLevel === "public" ? <Sparkles size={14} /> : <LockKeyhole size={14} />}
          {describeAccessLevel(manifest.accessLevel)}
        </span>
      </div>
      <h3>{manifest.title}</h3>
      <p>{manifest.summary}</p>
      <div className="skill-highlights">
        {manifest.highlights.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    </button>
  );
}
