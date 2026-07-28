import { Menu, Orbit } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { useAppStore } from "@/core/state/app-store";
import { DemoRoleSwitcher } from "@/shared/ui/demo-role-switcher";

export function SiteHeader() {
  const toggleSidebar = useAppStore((state) => state.toggleSidebar);

  return (
    <header className="site-header">
      <div className="site-brand">
        <button
          aria-label="切换侧边栏"
          className="icon-button mobile-only"
          onClick={toggleSidebar}
          type="button"
        >
          <Menu size={18} />
        </button>
        <Link className="brand-mark" to="/">
          <Orbit size={18} />
          <span>zhiqiran.xyz</span>
        </Link>
      </div>

      <nav className="site-nav" aria-label="主导航">
        <Link activeProps={{ className: "nav-link nav-link-active" }} className="nav-link" to="/">
          主站首页
        </Link>
        <Link
          activeProps={{ className: "nav-link nav-link-active" }}
          className="nav-link"
          to="/skills"
        >
          Skill 工作台
        </Link>
        <Link
          activeProps={{ className: "nav-link nav-link-active" }}
          className="nav-link"
          to="/workspace"
        >
          工作台
        </Link>
      </nav>

      <DemoRoleSwitcher />
    </header>
  );
}
