import { Menu, Orbit } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { isDemoSessionEnabled } from "@/core/auth/demo-session";
import { runtimeEnv } from "@/core/config/runtime-env";
import { publicLearnOrigin } from "@/core/courses/catalog";
import { useAppStore } from "@/core/state/app-store";
import { ActionButton } from "@/shared/ui/action-button";
import { DemoRoleSwitcher } from "@/shared/ui/demo-role-switcher";

export function SiteHeader() {
  const toggleSidebar = useAppStore((state) => state.toggleSidebar);
  const identity = useAppStore((state) => state.identity);
  const authStatus = useAppStore((state) => state.authStatus);
  const learnOrigin = publicLearnOrigin();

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
        <Link className="nav-link" to="/courses">
          课程目录
        </Link>
        {learnOrigin && (
          <a className="nav-link" href={learnOrigin + "/"}>
            学习平台
          </a>
        )}
        <Link
          activeProps={{ className: "nav-link nav-link-active" }}
          className="nav-link"
          to="/"
        >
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

      <div className="header-actions">
        {identity.isAuthenticated ? (
          <>
            <span className="identity-pill">
              {authStatus === "ready"
                ? `${identity.displayName} 已登录`
                : "正在同步登录态"}
            </span>
            <ActionButton href="/workspace/overview" tone="secondary">
              进入工作台
            </ActionButton>
          </>
        ) : (
          <>
            <ActionButton href={runtimeEnv.authLoginUrl}>登录</ActionButton>
            <ActionButton href={runtimeEnv.authRegisterUrl} tone="secondary">
              注册
            </ActionButton>
            <ActionButton
              href={runtimeEnv.authForgotPasswordUrl}
              tone="secondary"
            >
              找回密码
            </ActionButton>
          </>
        )}
        {isDemoSessionEnabled() ? <DemoRoleSwitcher /> : null}
      </div>
    </header>
  );
}
