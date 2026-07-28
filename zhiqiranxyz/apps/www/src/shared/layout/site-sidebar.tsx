import { ShieldCheck, Sparkles, SquareKanban } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { useAppStore } from "@/core/state/app-store";

const items = [
  { to: "/skills", label: "Skill 工作台", icon: Sparkles },
  { to: "/workspace/overview", label: "权限总览", icon: SquareKanban },
  { to: "/workspace/admin", label: "管理员入口", icon: ShieldCheck },
] as const;

export function SiteSidebar() {
  const sidebarOpen = useAppStore((state) => state.sidebarOpen);
  const closeSidebar = useAppStore((state) => state.closeSidebar);

  return (
    <aside className={`site-sidebar ${sidebarOpen ? "site-sidebar-open" : ""}`}>
      <div className="sidebar-panel">
        <p className="sidebar-title">服务导航</p>
        <nav className="sidebar-nav" aria-label="工作台导航">
          {items.map(({ to, label, icon: Icon }) => (
            <Link
              activeProps={{ className: "sidebar-link sidebar-link-active" }}
              className="sidebar-link"
              key={to}
              onClick={closeSidebar}
              to={to}
            >
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </aside>
  );
}
