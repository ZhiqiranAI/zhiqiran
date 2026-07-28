import { ShieldAlert } from "lucide-react";

import { ActionButton } from "@/shared/ui/action-button";

export function AccessPanel({
  title,
  description,
}: {
  readonly title: string;
  readonly description: string;
}) {
  return (
    <section className="access-panel">
      <ShieldAlert size={20} />
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <ActionButton href="/" tone="secondary">
        返回主站首页
      </ActionButton>
    </section>
  );
}
