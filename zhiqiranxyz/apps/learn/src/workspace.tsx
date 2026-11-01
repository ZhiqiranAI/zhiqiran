import { clearAllRecovery } from "./continuation-recovery";
import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
export type WorkspaceData = {
  user: { userId: string; displayName: string };
  csrfToken: string;
  entries: { title: string; state: string; href?: string }[];
  summary?: { selfPaced: number; cohort: number; personalGoals: number };
};
export function Workspace({ data }: { data: WorkspaceData }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    let active = true;
    const recheck = () => {
      setChecking(true);
      void router.invalidate().finally(() => {
        if (active) setChecking(false);
      });
    };
    const visible = () => {
      if (document.visibilityState === "visible") recheck();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) recheck();
    };
    const storage = (e: StorageEvent) => {
      if (e.key === "zhiqiranxyz.auth.frontchannel-logout") recheck();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", restored);
    window.addEventListener("storage", storage);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("storage", storage);
    };
  }, [router]);
  if (checking) return <main role="status">正在重新确认登录状态…</main>;
  return (
    <main>
      <p className="eyebrow">我的工作台</p>
      <h1>你好，{data.user.displayName}</h1>
      <p className="intro">选择接下来要做的事。</p>
      {data.summary && (
        <section aria-label="我的学习概况">
          <h2>我的学习概况</h2>
          <p>
            自学授权 {data.summary.selfPaced} · 班级授权 {data.summary.cohort} ·
            个人目标 {data.summary.personalGoals}
          </p>
        </section>
      )}
      <div className="cards">
        {data.entries.map((e) => (
          <section key={e.title}>
            <h2>{e.href ? <a href={e.href}>{e.title}</a> : e.title}</h2>
            <p>{e.state}</p>
          </section>
        ))}
      </div>
      <p>登录只确认身份。课程授权与各岗位权限将由对应功能分别校验。</p>
      <form
        method="post"
        action="/api/auth/logout"
        onSubmit={() => clearAllRecovery(sessionStorage)}
      >
        <input type="hidden" name="csrfToken" value={data.csrfToken} />
        <button>退出登录</button>
      </form>
    </main>
  );
}
